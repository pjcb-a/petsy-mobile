import type { Express } from "express";
import type pg from "pg";
import { z } from "zod";

type NotificationRow = {
  id: string;
  kind: string;
  reference_id: string;
  created_at: Date | string;
  read_at: Date | string | null;
};

function toNotification(row: NotificationRow) {
  return {
    id: row.id,
    kind: row.kind,
    referenceId: row.reference_id,
    createdAt: new Date(row.created_at).toISOString(),
    readAt: row.read_at ? new Date(row.read_at).toISOString() : null,
  };
}

export function registerNotificationRoutes(app: Express, pool: pg.Pool) {
  app.get("/v1/me/notifications", async (_request, response) => {
    const accountId = response.locals.userId as string;
    const account = await pool.query<{ active_role: string | null }>(
      "select active_role from public.petsy_accounts where id = $1", [accountId],
    );
    const role = account.rows[0]?.active_role;
    if (role !== "pet_owner" && role !== "pet_sitter" && role !== "pet_business_owner") {
      response.status(403).json({ error: "This account has no notification workspace." });
      return;
    }
    const [list, unread, pendingBusiness] = await Promise.all([
      pool.query<NotificationRow>(
        `select id, kind, reference_id, created_at, read_at
         from public.petsy_notifications
         where recipient_id = $1 and recipient_role = $2
         order by created_at desc, id desc limit 50`, [accountId, role],
      ),
      pool.query<{ count: string }>(
        `select count(*)::text as count from public.petsy_notifications
         where recipient_id = $1 and recipient_role = $2 and read_at is null`, [accountId, role],
      ),
      role === "pet_business_owner" ? pool.query<{ count: string }>(
        `select count(*)::text as count from public.petsy_business_inquiries
         where business_owner_id = $1 and handled_at is null`, [accountId],
      ) : Promise.resolve({ rows: [{ count: "0" }] }),
    ]);
    response.json({
      accountId,
      role,
      notifications: list.rows.map(toNotification),
      unreadCount: Number(unread.rows[0]?.count ?? 0),
      pendingBusinessCount: Number(pendingBusiness.rows[0]?.count ?? 0),
    });
  });

  app.put("/v1/me/notifications/read-all", async (_request, response) => {
    const accountId = response.locals.userId as string;
    const account = await pool.query<{ active_role: string | null }>(
      "select active_role from public.petsy_accounts where id = $1", [accountId],
    );
    if (!account.rows[0]?.active_role) {
      response.status(403).json({ error: "This account has no notification workspace." });
      return;
    }
    await pool.query(
      `update public.petsy_notifications notification set read_at = now()
       where notification.recipient_id = $1 and notification.read_at is null
         and exists (select 1 from public.petsy_accounts account
                     where account.id = $1 and account.active_role = notification.recipient_role)`,
      [accountId],
    );
    response.json({ unreadCount: 0 });
  });

  app.put("/v1/me/notifications/business-inquiries/read", async (request, response) => {
    const parsed = z.object({ inquiryIds: z.array(z.uuid()).max(5000) }).safeParse(request.body);
    if (!parsed.success) {
      response.status(422).json({ error: "Choose valid inquiries to mark read." });
      return;
    }
    const accountId = response.locals.userId as string;
    const account = await pool.query<{ active_role: string | null }>(
      "select active_role from public.petsy_accounts where id = $1", [accountId],
    );
    if (account.rows[0]?.active_role !== "pet_business_owner") {
      response.status(403).json({ error: "Open your business workspace to read inquiry notifications." });
      return;
    }
    await pool.query(
      `update public.petsy_notifications notification set read_at = now()
       where notification.recipient_id = $1 and notification.recipient_role = 'pet_business_owner'
         and notification.kind = 'business_inquiry' and notification.read_at is null
         and notification.reference_id = any($2::uuid[])
         and exists (select 1 from public.petsy_accounts account
                     where account.id = $1 and account.active_role = 'pet_business_owner')`,
      [accountId, parsed.data.inquiryIds],
    );
    const unread = await pool.query<{ count: string }>(
      `select count(*)::text as count from public.petsy_notifications
       where recipient_id = $1 and recipient_role = 'pet_business_owner' and read_at is null`,
      [accountId],
    );
    response.json({ unreadCount: Number(unread.rows[0]?.count ?? 0) });
  });

  app.put("/v1/me/notifications/:id/read", async (request, response) => {
    const id = request.params.id;
    if (typeof id !== "string" || !z.uuid().safeParse(id).success) {
      response.status(422).json({ error: "Choose a valid notification." });
      return;
    }
    const accountId = response.locals.userId as string;
    const result = await pool.query<NotificationRow>(
      `update public.petsy_notifications notification
       set read_at = coalesce(notification.read_at, now())
       where notification.id = $1 and notification.recipient_id = $2
         and exists (select 1 from public.petsy_accounts account
                     where account.id = $2 and account.active_role = notification.recipient_role)
       returning notification.id, notification.kind, notification.reference_id,
                 notification.created_at, notification.read_at`,
      [id, accountId],
    );
    if (!result.rows[0]) {
      response.status(404).json({ error: "Notification unavailable." });
      return;
    }
    response.json({ notification: toNotification(result.rows[0]) });
  });
}
