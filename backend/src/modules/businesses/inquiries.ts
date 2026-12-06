import type { Express } from "express";
import type pg from "pg";
import { z } from "zod";

import { inTransaction } from "../../infrastructure/db.js";
import { enqueueForAccount, type EmailNotifications } from "../../infrastructure/emailNotifications.js";

const inquirySchema = z.object({
  serviceId: z.string().min(1).max(100),
  message: z.string().trim().min(10).max(1000),
});

type BusinessRow = { name: string; services: { id: string; name: string }[] };
type InquiryRow = {
  id: string;
  business_owner_id: string;
  sender_id: string;
  service_id: string;
  service_name: string;
  message: string;
  created_at: Date | string;
  handled_at?: Date | string | null;
  business_name?: string;
  sender_name?: string;
  sender_email?: string;
};

async function hasRole(pool: pg.Pool, accountId: string, role: string) {
  const result = await pool.query<{ active_role: string | null }>(
    "select active_role from public.petsy_accounts where id = $1", [accountId],
  );
  return result.rows[0]?.active_role === role;
}

function toInquiry(row: InquiryRow) {
  return {
    id: row.id,
    businessId: `business-${row.business_owner_id}`,
    serviceId: row.service_id,
    serviceName: row.service_name,
    message: row.message,
    createdAt: new Date(row.created_at).toISOString(),
    ...(row.handled_at !== undefined ? { handledAt: row.handled_at ? new Date(row.handled_at).toISOString() : null } : {}),
    ...(row.business_name ? { businessName: row.business_name } : {}),
    ...(row.sender_name ? { senderName: row.sender_name } : {}),
    ...(row.sender_email ? { senderEmail: row.sender_email } : {}),
  };
}

export function registerBusinessInquiryRoutes(app: Express, pool: pg.Pool, notifications: EmailNotifications) {
  app.post("/v1/businesses/:id/inquiries", async (request, response) => {
    const parsed = inquirySchema.safeParse(request.body);
    if (!parsed.success) {
      response.status(422).json({ error: "Choose a service and write a message of 10–1000 characters." });
      return;
    }
    const rawId = request.params.id;
    const businessOwnerId = typeof rawId === "string" && rawId.startsWith("business-") ? rawId.slice(9) : "";
    if (!z.uuid().safeParse(businessOwnerId).success) {
      response.status(404).json({ error: "Business unavailable." });
      return;
    }
    const senderId = response.locals.userId as string;
    if (senderId === businessOwnerId) {
      response.status(403).json({ error: "You cannot inquire with your own business." });
      return;
    }
    if (!await hasRole(pool, senderId, "pet_owner")) {
      response.status(403).json({ error: "Open your pet owner workspace to send an inquiry." });
      return;
    }
    const sender = await pool.query<{ name: string; email: string }>(
      "select name, email from public.petsy_owner_profiles where account_id = $1", [senderId],
    );
    if (!sender.rows[0]) {
      response.status(403).json({ error: "Complete your pet owner profile before sending an inquiry." });
      return;
    }
    const business = await pool.query<BusinessRow>(
      `select name, services from public.petsy_businesses
       where account_id = $1 and public.petsy_provider_public_eligible(account_id)`, [businessOwnerId],
    );
    const service = business.rows[0]?.services.find((item) => item.id === parsed.data.serviceId);
    if (!service) {
      response.status(404).json({ error: "That business service is unavailable." });
      return;
    }
    const savedRow = await inTransaction(pool, async (client) => {
      const saved = await client.query<InquiryRow>(
        `insert into public.petsy_business_inquiries
           (business_owner_id, sender_id, service_id, service_name, message)
         select business.account_id, owner.account_id, $3, $4, $5
         from public.petsy_accounts account
         join public.petsy_owner_profiles owner on owner.account_id = account.id
         join public.petsy_businesses business on business.account_id = $1
         where account.id = $2 and account.active_role = 'pet_owner'
           and public.petsy_provider_public_eligible(business.account_id)
         returning id, business_owner_id, sender_id, service_id, service_name, message, created_at`,
        [businessOwnerId, senderId, service.id, service.name, parsed.data.message],
      );
      const row = saved.rows[0];
      if (row) {
        await enqueueForAccount(client, notifications, businessOwnerId, {
          eventKey: `inquiry:${row.id}:business`,
          subject: "New Petsy business inquiry",
          heading: "You received a service inquiry",
          message: `${sender.rows[0].name} asked about ${service.name} at ${business.rows[0].name}.`,
          buttonLabel: "View inquiry",
          path: "/business/inquiries",
        });
        await enqueueForAccount(client, notifications, senderId, {
          eventKey: `inquiry:${row.id}:owner`,
          subject: "Your Petsy inquiry was sent",
          heading: "Your inquiry was sent",
          message: `Your question about ${service.name} was sent to ${business.rows[0].name}.`,
          buttonLabel: "View sent inquiries",
          path: "/inquiries",
        });
      }
      return row;
    });
    if (!savedRow) {
      response.status(403).json({ error: "Open your pet owner workspace and complete your profile before sending." });
      return;
    }
    await notifications.flush();
    response.status(201).json({ inquiry: toInquiry({ ...savedRow, business_name: business.rows[0].name }) });
  });

  app.get("/v1/me/business/inquiries", async (_request, response) => {
    const accountId = response.locals.userId as string;
    if (!await hasRole(pool, accountId, "pet_business_owner")) {
      response.status(403).json({ error: "Open your business workspace to view inquiries." });
      return;
    }
    const result = await pool.query<InquiryRow>(
      `select inquiry.id, inquiry.business_owner_id, inquiry.sender_id, inquiry.service_id,
              inquiry.service_name, inquiry.message, inquiry.created_at, inquiry.handled_at,
              sender.name as sender_name, sender.email as sender_email
       from public.petsy_business_inquiries inquiry
       join public.petsy_owner_profiles sender on sender.account_id = inquiry.sender_id
       where inquiry.business_owner_id = $1
       order by inquiry.created_at desc, inquiry.id desc`,
      [accountId],
    );
    response.json({ inquiries: result.rows.map(toInquiry) });
  });

  app.get("/v1/me/owner/inquiries", async (_request, response) => {
    const accountId = response.locals.userId as string;
    if (!await hasRole(pool, accountId, "pet_owner")) {
      response.status(403).json({ error: "Open your pet owner workspace to view inquiries." });
      return;
    }
    const result = await pool.query<InquiryRow>(
      `select inquiry.id, inquiry.business_owner_id, inquiry.sender_id, inquiry.service_id,
              inquiry.service_name, inquiry.message, inquiry.created_at, inquiry.handled_at,
              business.name as business_name
       from public.petsy_business_inquiries inquiry
       join public.petsy_businesses business on business.account_id = inquiry.business_owner_id
       where inquiry.sender_id = $1
       order by inquiry.created_at desc, inquiry.id desc`,
      [accountId],
    );
    response.json({ inquiries: result.rows.map(toInquiry) });
  });

  app.put("/v1/me/business/inquiries/:id/handled", async (request, response) => {
    const id = request.params.id;
    if (typeof id !== "string" || !z.uuid().safeParse(id).success) {
      response.status(422).json({ error: "Choose a valid inquiry." });
      return;
    }
    const accountId = response.locals.userId as string;
    const result = await pool.query<{ id: string; handled_at: Date | string }>(
      `update public.petsy_business_inquiries inquiry
       set handled_at = coalesce(inquiry.handled_at, now())
       where inquiry.id = $1 and inquiry.business_owner_id = $2
         and exists (select 1 from public.petsy_accounts account
                     where account.id = $2 and account.active_role = 'pet_business_owner')
       returning inquiry.id, inquiry.handled_at`,
      [id, accountId],
    );
    if (!result.rows[0]) {
      response.status(404).json({ error: "Inquiry unavailable." });
      return;
    }
    const pending = await pool.query<{ count: string }>(
      `select count(*)::text as count from public.petsy_business_inquiries
       where business_owner_id = $1 and handled_at is null`, [accountId],
    );
    response.json({ id, handledAt: new Date(result.rows[0].handled_at).toISOString(), pendingCount: Number(pending.rows[0]?.count ?? 0) });
  });
}
