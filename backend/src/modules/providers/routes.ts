import type { Express, Response } from "express";
import type pg from "pg";
import { z } from "zod";

import { inTransaction } from "../../infrastructure/db.js";
import { canTransitionApplication, type ApplicationStatus } from "./model.js";
import { organizationSitterDraftSchema, organizationSitterSchema, providerProfileComplete, providerSubmittedInformation } from "./profile.js";

type ProviderRole = "pet_sitter" | "pet_business_owner";
type ApplicationRow = { id: string; application_status: ApplicationStatus; submitted_information: Record<string, unknown>;
  submitted_at: Date | null; updated_at: Date };

function providerRole(response: Response): ProviderRole | null {
  const role = response.locals.accountRole;
  return role === "pet_sitter" || role === "pet_business_owner" ? role : null;
}

export function registerProviderApplicationRoutes(app: Express, pool: pg.Pool) {
  app.get("/v1/me/provider-application", async (_request, response) => {
    const role = providerRole(response);
    if (!role) { response.status(403).json({ error: "A provider account is required." }); return; }
    const accountId = response.locals.userId as string;
    const [application, sitter] = await Promise.all([
      pool.query<ApplicationRow>(`select id, application_status, submitted_information, submitted_at, updated_at
        from public.petsy_provider_applications where applicant_id = $1 and intended_role = $2
        order by created_at desc limit 1`, [accountId, role]),
      role === "pet_sitter" ? pool.query<{ profile: unknown; provider_classification: string | null }>(
        "select profile, provider_classification from public.petsy_sitter_profiles where account_id = $1", [accountId],
      ) : Promise.resolve({ rows: [] }),
    ]);
    const review = application.rows[0] ? await pool.query<{ decision: string; reason: string | null; reviewed_at: Date }>(
      `select decision, reason, reviewed_at from public.petsy_provider_application_reviews
       where application_id = $1 order by reviewed_at desc limit 1`, [application.rows[0].id],
    ) : null;
    response.json({ application: application.rows[0] ?? null,
      latestReview: review?.rows[0] ?? null,
      providerClassification: sitter.rows[0]?.provider_classification ?? null,
      organizationProfile: sitter.rows[0]?.provider_classification === "organization" ? sitter.rows[0].profile : null });
  });

  app.post("/v1/me/provider-application", async (_request, response) => {
    const role = providerRole(response);
    if (!role) { response.status(403).json({ error: "A provider account is required." }); return; }
    const accountId = response.locals.userId as string;
    const result = await inTransaction(pool, async (client) => {
      await client.query("select id from public.petsy_accounts where id = $1 for update", [accountId]);
      const existing = await client.query<ApplicationRow>(
        "select id, application_status, submitted_information, submitted_at, updated_at from public.petsy_provider_applications where applicant_id = $1 order by created_at desc limit 1", [accountId],
      );
      if (existing.rows[0]) return { status: 200, application: existing.rows[0] };
      const created = await client.query<ApplicationRow>(`insert into public.petsy_provider_applications
        (applicant_id, intended_role) values ($1, $2)
        returning id, application_status, submitted_information, submitted_at, updated_at`, [accountId, role]);
      return { status: 201, application: created.rows[0] };
    });
    response.status(result.status).json({ application: result.application });
  });

  app.put("/v1/me/provider-organization", async (request, response) => {
    if (providerRole(response) !== "pet_sitter") {
      response.status(403).json({ error: "A Pet Sitter account is required." }); return;
    }
    const draft = organizationSitterDraftSchema.safeParse(request.body);
    if (!draft.success) { response.status(422).json({ error: "Review the organization details and try again." }); return; }
    const accountId = response.locals.userId as string;
    if (draft.data.photoPath && !draft.data.photoPath.startsWith(`sitter/${accountId}/`)) {
      response.status(422).json({ error: "The organization image must belong to this account." }); return;
    }
    const result = await inTransaction(pool, async (client) => {
      const application = await client.query<{ application_status: ApplicationStatus }>(
        "select application_status from public.petsy_provider_applications where applicant_id = $1 order by created_at desc limit 1 for update", [accountId],
      );
      const status = application.rows[0]?.application_status;
      if (!status || !["draft", "changes_requested", "approved"].includes(status)) return 409;
      const parsed = status === "approved" ? organizationSitterSchema.safeParse(request.body) : draft;
      if (!parsed.success) return 422;
      if (status === "approved") {
        const eligibility = await client.query<{ eligible: boolean }>(
          "select public.petsy_provider_workspace_eligible($1) as eligible", [accountId]);
        if (!eligibility.rows[0]?.eligible) return 403;
      }
      const saved = await client.query(`update public.petsy_sitter_profiles
        set profile = profile || $2::jsonb, updated_at = now()
        where account_id = $1 and provider_classification = 'organization' returning account_id`,
      [accountId, JSON.stringify(parsed.data)]);
      return saved.rows[0] ? 200 : 403;
    });
    response.status(result).json(result === 200 ? { organizationProfile: draft.data } : {
      error: result === 409 ? "This application cannot be edited now." :
        result === 422 ? "Complete the organization details before saving." :
        "An active organization Pet Sitter account is required to edit this profile.",
    });
  });

  app.put("/v1/me/provider-application/submit", async (_request, response) => {
    const role = providerRole(response);
    if (!role) { response.status(403).json({ error: "A provider account is required." }); return; }
    const accountId = response.locals.userId as string;
    const result = await inTransaction(pool, async (client) => {
      const found = await client.query<ApplicationRow>(`select id, application_status, submitted_information, submitted_at, updated_at
        from public.petsy_provider_applications where applicant_id = $1 and intended_role = $2
        order by created_at desc limit 1 for update`, [accountId, role]);
      const application = found.rows[0];
      if (!application) return { status: 404, error: "Start an application first." };
      if (!canTransitionApplication(application.application_status, "submitted", "applicant"))
        return { status: 409, error: "This application cannot be submitted now." };
      if (!await providerProfileComplete(client, accountId, role))
        return { status: 422, error: "Complete your provider profile before submitting." };
      const submittedInformation = await providerSubmittedInformation(client, accountId, role);
      const saved = await client.query<ApplicationRow>(`update public.petsy_provider_applications
        set application_status = 'submitted', submitted_information = $2::jsonb,
          submitted_at = now(), updated_at = now()
        where id = $1 returning id, application_status, submitted_information, submitted_at, updated_at`,
      [application.id, JSON.stringify(submittedInformation)]);
      return { status: 200, application: saved.rows[0] };
    });
    response.status(result.status).json(result);
  });
}
