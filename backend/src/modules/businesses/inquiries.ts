import type { Express } from "express";
import type pg from "pg";

import type { EmailNotifications } from "../../infrastructure/emailNotifications.js";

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

export function registerBusinessInquiryRoutes(app: Express, pool: pg.Pool, _notifications: EmailNotifications) {
  app.post("/v1/businesses/:id/inquiries", (_request, response) => {
    response.status(410).json({ error: "Customer inquiries are not available for business listings." });
  });

  app.get("/v1/me/business/inquiries", (_request, response) => {
    response.status(410).json({ error: "Business inquiries are not available." });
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

  app.put("/v1/me/business/inquiries/:id/handled", (_request, response) => {
    response.status(410).json({ error: "Business inquiries are not available." });
  });
}
