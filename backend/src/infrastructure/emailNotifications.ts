import nodemailer, { type Transporter } from "nodemailer";
import type pg from "pg";

import type { BackendConfig } from "./config.js";
import { inTransaction } from "./db.js";

export type EmailNotification = {
  eventKey: string;
  recipient: string;
  subject: string;
  heading: string;
  message: string;
  buttonLabel: string;
  path: string;
};

type OutboxRow = {
  event_key: string;
  recipient_email: string | null;
  template: Omit<EmailNotification, "eventKey" | "recipient"> | null;
  attempts: number;
};

const escapeHtml = (value: string) =>
  value.replace(
    /[&<>"']/g,
    (character) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[character]!,
  );

export function createNotificationEmail(
  notification: Pick<
    EmailNotification,
    "subject" | "heading" | "message" | "buttonLabel" | "path"
  >,
  appBaseUrl: string,
) {
  const url = new URL(notification.path, appBaseUrl).toString();
  const heading = escapeHtml(notification.heading);
  const message = escapeHtml(notification.message);
  const buttonLabel = escapeHtml(notification.buttonLabel);
  const escapedUrl = escapeHtml(url);
  return {
    subject: notification.subject,
    text: `${notification.heading}\n\n${notification.message}\n\n${notification.buttonLabel}: ${url}`,
    html: `<div style="font-family: Arial, sans-serif; color: #233238; line-height: 1.5;"><h2>${heading}</h2><p>${message}</p><p><a href="${escapedUrl}" style="display: inline-block; padding: 12px 24px; background-color: #00788A; color: #ffffff; text-decoration: none; border-radius: 6px; font-weight: bold;">${buttonLabel}</a></p><p style="font-size: 12px; color: #66757a;">If the button does not work, copy and paste this link into your browser:<br><a href="${escapedUrl}">${escapedUrl}</a></p></div>`,
  };
}

export class EmailNotifications {
  private readonly transporter: Transporter | null;
  private readonly smtpFrom: string | null;
  private readonly appBaseUrl: string;
  private warnedDisabled = false;

  constructor(
    private readonly pool: pg.Pool,
    private readonly config: BackendConfig,
  ) {
    const { smtpHost, smtpPort, smtpUser, smtpPassword, smtpFrom } = config;
    this.transporter =
      smtpHost && smtpPort && smtpUser && smtpPassword && smtpFrom
        ? nodemailer.createTransport({
            host: smtpHost,
            port: smtpPort,
            secure: smtpPort === 465,
            auth: { user: smtpUser, pass: smtpPassword },
            connectionTimeout: 10000,
            greetingTimeout: 10000,
            socketTimeout: 15000,
          })
        : null;
    this.smtpFrom =
      smtpHost && smtpPort && smtpUser && smtpPassword && smtpFrom
        ? smtpFrom
        : null;
    this.appBaseUrl = config.appBaseUrl ?? "https://petsy-ph.vercel.app/";
  }

  async enqueue(client: pg.PoolClient, notification: EmailNotification) {
    if (!notification.recipient) return;
    if (
      !notification.path.startsWith("/") ||
      notification.path.startsWith("//")
    )
      throw new Error("Email notification paths must be app-relative.");
    const { eventKey, recipient, ...template } = notification;
    await client.query(
      `insert into public.petsy_email_outbox (event_key, recipient_email, template)
       values ($1, $2, $3::jsonb)
       on conflict (event_key) do nothing`,
      [eventKey, recipient, JSON.stringify(template)],
    );
  }

  async flush() {
    if (!this.transporter || !this.smtpFrom) {
      if (!this.warnedDisabled) {
        console.warn(
          "Email notifications are queued but disabled; configure SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD, and SMTP_FROM.",
        );
        this.warnedDisabled = true;
      }
      return;
    }

    for (let count = 0; count < 10; count++) {
      let found = false;
      try {
        found = await inTransaction(this.pool, async (client) => {
          const result = await client.query<OutboxRow>(
            `select event_key, recipient_email, template, attempts
             from public.petsy_email_outbox
             where sent_at is null and next_attempt_at <= now()
             order by created_at, id
             limit 1
             for update skip locked`,
          );
          const row = result.rows[0];
          if (!row) return false;
          try {
            if (!row.recipient_email || !row.template)
              throw new Error("Queued email content is missing.");
            const content = createNotificationEmail(
              row.template,
              this.appBaseUrl,
            );
            await this.transporter!.sendMail({
              from: this.smtpFrom!,
              to: row.recipient_email,
              ...content,
            });
            await client.query(
              `update public.petsy_email_outbox set sent_at = now(), last_error = null,
                 recipient_email = null, template = null
               where event_key = $1`,
              [row.event_key],
            );
          } catch (error) {
            const attempts = row.attempts + 1;
            const retrySeconds = Math.min(
              60 * 2 ** Math.min(attempts - 1, 8),
              21600,
            );
            const reason =
              error instanceof Error
                ? error.message.slice(0, 1000)
                : "Unknown email delivery error";
            await client.query(
              `update public.petsy_email_outbox
               set attempts = $2, next_attempt_at = now() + ($3 * interval '1 second'), last_error = $4
               where event_key = $1`,
              [row.event_key, attempts, retrySeconds, reason],
            );
            console.error("Email delivery failed; queued for retry.", {
              eventKey: row.event_key,
              reason,
            });
          }
          return true;
        });
      } catch (error) {
        console.error("Could not process the email outbox.", error);
        return;
      }
      if (!found) return;
    }
  }
}

export async function enqueueForAccount(
  client: pg.PoolClient,
  notifications: EmailNotifications,
  accountId: string,
  message: Omit<EmailNotification, "recipient">,
) {
  const result = await client.query<{ email: string | null }>(
    "select email from auth.users where id = $1",
    [accountId],
  );
  const email = result.rows[0]?.email;
  if (!email) return;
  await notifications.enqueue(client, { ...message, recipient: email });
}
