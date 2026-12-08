import type { Express } from "express";
import type pg from "pg";
import { z } from "zod";

import { inTransaction } from "../../infrastructure/db.js";
import { providerOperationalProfileComplete, providerProfileComplete } from "../providers/profile.js";
import { parseSitterProfile } from "../sitters/schema.js";
import { sitterActivationReadiness, sitterVisibilityReadiness } from "./sitterVisibility.js";
import {
  applicationStatusSchema, canTransitionApplication, canTransitionOperational,
  canTransitionPartnership, canTransitionVerification, operationalStatusSchema,
  partnershipStatusSchema, verificationStatusSchema,
} from "../providers/model.js";
import { businessSchema, type BusinessInput } from "../businesses/schema.js";

const reviewInput = z.object({
  status: applicationStatusSchema.extract(["under_review", "changes_requested", "approved", "rejected"]),
  reason: z.string().trim().max(1000).optional(),
});
const statusInput = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("verification"), value: verificationStatusSchema, reason: z.string().trim().max(1000).optional() }),
  z.object({ kind: z.literal("partnership"), value: partnershipStatusSchema, reason: z.string().trim().min(8).max(1000) }),
  z.object({ kind: z.literal("operational"), value: operationalStatusSchema, reason: z.string().trim().max(1000).optional() }),
  z.object({ kind: z.literal("launch"), value: z.boolean(), reason: z.string().trim().max(1000).optional() }),
]);
type ApplicationRow = {
  id: string; applicant_id: string; intended_role: "pet_sitter" | "pet_business_owner";
  application_status: z.infer<typeof applicationStatusSchema>;
  submitted_information: Record<string, unknown>;
};
type StatusRow = {
  verification_status: z.infer<typeof verificationStatusSchema>;
  partnership_status: z.infer<typeof partnershipStatusSchema>;
  operational_status: z.infer<typeof operationalStatusSchema>;
  launch_eligible: boolean;
  onboarding_completed_at: Date | null;
  authorized_approval_at: Date | null;
  approved_application_id: string | null;
};
class AdminActionError extends Error {
  constructor(public status: number, message: string) { super(message); }
}
type AdminBusinessRow = {
  id: string;
  name: string;
  description: string;
  address: string;
  image_paths: string[] | null;
  logo_path: string | null;
  services: BusinessInput["services"];
  image_owner_id: string;
  is_public: boolean;
};

const adminBusinessColumns =
  "id, name, description, address, image_paths, logo_path, services, image_owner_id, is_public";
const toAdminBusiness = (row: AdminBusinessRow) => ({
  id: `business-${row.id}`,
  ownerAccountId: row.id,
  name: row.name,
  description: row.description,
  address: row.address,
  logoUri: null,
  logoPath: row.logo_path,
  imageUris: [],
  imagePaths: row.image_paths ?? [],
  services: row.services.map((service) => ({
    ...service,
    imageUris: [],
    imagePaths: service.imagePaths ?? [],
  })),
  isPublic: row.is_public,
});

function actionError(response: import("express").Response, error: unknown) {
  if (error instanceof AdminActionError) {
    response.status(error.status).json({ error: error.message });
    return;
  }
  throw error;
}

export function registerAdminRoutes(app: Express, pool: pg.Pool) {
  app.get("/v1/admin/dashboard", async (_request, response) => {
    const [summary, applications, providers, accounts, activity] = await Promise.all([
      pool.query(`select
        (select count(*)::int from public.petsy_provider_applications where application_status in ('submitted', 'under_review')) as pending_applications,
        (select count(*)::int from public.petsy_provider_statuses status
          where status.authorized_approval_at is not null or exists
            (select 1 from public.petsy_provider_applications application
             where application.id = status.approved_application_id and application.application_status = 'approved')) as approved_providers,
        (select count(*)::int from public.petsy_accounts where active_role = 'pet_sitter' and public.petsy_provider_listing_eligible(id)) as active_sitters,
        (select count(*)::int from public.petsy_admin_businesses where is_public) as active_businesses,
        (select count(*)::int from public.petsy_accounts where migration_resolution_required) as restricted_accounts,
        (select count(*)::int from public.petsy_provider_statuses where operational_status = 'suspended') as suspended_providers`),
      pool.query(`select application.id, application.applicant_id, application.intended_role,
        application.application_status, application.submitted_information, application.submitted_at,
        application.created_at, application.updated_at, auth.email,
        sitter.profile as sitter_profile, sitter.provider_classification,
        business.name as business_name, business.description as business_description,
        business.address as business_address, business.services as business_services
        from public.petsy_provider_applications application
        join public.petsy_accounts account on account.id = application.applicant_id
        left join auth.users auth on auth.id = application.applicant_id
        left join public.petsy_sitter_profiles sitter on sitter.account_id = application.applicant_id
        left join public.petsy_businesses business on business.account_id = application.applicant_id
        order by application.created_at desc limit 200`),
      pool.query(`select account.id, account.active_role, auth.email,
        sitter.profile->>'name' as sitter_name, sitter.provider_classification,
        business.name as business_name, business.description as business_description,
        business.address as business_address, business.services as business_services,
        status.verification_status, status.partnership_status, status.operational_status,
        status.launch_eligible, status.onboarding_completed_at,
        status.approved_application_id, status.authorized_approval_at,
        application.application_status,
        public.petsy_provider_listing_eligible(account.id) as publicly_eligible,
        public.petsy_provider_workspace_eligible(account.id) as workspace_eligible,
        sitter.profile as sitter_profile,
        (select count(*)::int from public.petsy_bookings booking where booking.sitter_id = account.id) as booking_count,
        (select count(*)::int from public.petsy_bookings booking where booking.sitter_id = account.id and booking.status in ('pending', 'accepted')) as open_booking_count
        from public.petsy_accounts account
        left join auth.users auth on auth.id = account.id
        left join public.petsy_sitter_profiles sitter on sitter.account_id = account.id
        left join public.petsy_businesses business on business.account_id = account.id
        left join public.petsy_provider_statuses status on status.account_id = account.id
        left join lateral (select application_status from public.petsy_provider_applications
          where applicant_id = account.id order by created_at desc limit 1) application on true
        where account.active_role in ('pet_sitter', 'pet_business_owner')
        order by coalesce(sitter.profile->>'name', business.name, auth.email) limit 200`),
      pool.query(`select account.id, account.active_role, account.migration_resolution_required,
        auth.email, status.operational_status
        from public.petsy_accounts account left join auth.users auth on auth.id = account.id
        left join public.petsy_provider_statuses status on status.account_id = account.id
        order by account.id limit 200`),
      pool.query(`select * from (
        select 'application' as category, review.admin_id, application.applicant_id::text as target_id,
          review.decision as action, review.reason, review.reviewed_at as occurred_at
          from public.petsy_provider_application_reviews review
          join public.petsy_provider_applications application on application.id = review.application_id
        union all
        select 'provider_status' as category, audit.admin_id, audit.account_id::text as target_id,
          audit.status_kind || ': ' || audit.next_value as action, audit.reason,
          audit.created_at as occurred_at from public.petsy_provider_status_audit audit
        union all
        select 'business_listing' as category, audit.admin_id, audit.business_id::text as target_id,
          audit.action as action, null::text as reason, audit.created_at as occurred_at
          from public.petsy_admin_business_audit audit
      ) events order by occurred_at desc limit 50`),
    ]);
    const providerRows = providers.rows.map((row) => {
      if (row.active_role !== "pet_sitter") return row;
      const { sitter_profile, workspace_eligible, ...provider } = row;
      const profileComplete = parseSitterProfile(sitter_profile, row.provider_classification).success;
      const activation = sitterActivationReadiness({
        applicationApproved: row.application_status === "approved" ||
          Boolean(row.authorized_approval_at || row.approved_application_id),
        onboardingComplete: Boolean(row.onboarding_completed_at),
        verificationStatus: row.verification_status,
        profileComplete,
      });
      const readiness = sitterVisibilityReadiness({
        classification: row.provider_classification,
        workspaceEligible: Boolean(workspace_eligible),
        profileComplete,
        verificationStatus: row.verification_status,
        operationalStatus: row.operational_status,
      });
      return {
        ...provider,
        operation_activation_can_enable: activation.canActivate,
        operation_activation_blockers: activation.blockers,
        visibility_can_enable: readiness.canEnableVisibility,
        visibility_blockers: readiness.blockers,
      };
    });
    response.json({ summary: summary.rows[0], applications: applications.rows,
      providers: providerRows, accounts: accounts.rows, activity: activity.rows });
  });

  app.get("/v1/admin/notifications", async (_request, response) => {
    const result = await pool.query(`select id, applicant_id, intended_role, application_status, submitted_at
      from public.petsy_provider_applications
      where application_status in ('submitted', 'under_review')
      order by submitted_at asc nulls last limit 100`);
    response.json({ applications: result.rows });
  });

  app.get("/v1/admin/businesses", async (_request, response) => {
    const result = await pool.query<AdminBusinessRow>(
      `select ${adminBusinessColumns} from public.petsy_admin_businesses
       order by created_at desc, id`,
    );
    response.json({ businesses: result.rows.map(toAdminBusiness) });
  });

  app.post("/v1/admin/businesses", async (request, response) => {
    const parsed = businessSchema.safeParse(request.body);
    if (!parsed.success) {
      response.status(422).json({ error: "Complete the business profile before creating it." });
      return;
    }
    const adminId = response.locals.userId as string;
    const business = parsed.data;
    const imagePaths = [
      ...business.imagePaths,
      ...business.services.flatMap((service) => service.imagePaths),
    ];
    if (imagePaths.some((path) => !path.startsWith(`${adminId}/`)) ||
      (business.logoPath && !business.logoPath.startsWith(`business/${adminId}/`))) {
      response.status(422).json({ error: "Business images must belong to this Admin account." });
      return;
    }
    const created = await inTransaction(pool, async (client) => {
      const result = await client.query<AdminBusinessRow>(
        `insert into public.petsy_admin_businesses
          (name, description, address, image_paths, logo_path, services, image_owner_id, created_by, is_public)
         values ($1, $2, $3, $4::jsonb, $5, $6, $7, $7, true)
         returning ${adminBusinessColumns}`,
        [business.name, business.description, business.address,
          JSON.stringify(business.imagePaths), business.logoPath ?? null, JSON.stringify(business.services), adminId],
      );
      const row = result.rows[0];
      await client.query(
        `insert into public.petsy_admin_business_audit
          (business_id, admin_id, action, previous_visibility, next_visibility)
         values ($1, $2, 'created', null, true)`,
        [row.id, adminId],
      );
      return row;
    });
    response.status(201).json({ business: toAdminBusiness(created) });
  });

  app.put("/v1/admin/businesses/:id/visibility", async (request, response) => {
    const rawId = request.params.id;
    const id = z.uuid().safeParse(
      typeof rawId === "string" && rawId.startsWith("business-")
        ? rawId.slice("business-".length)
        : rawId,
    );
    const parsed = z.object({ isPublic: z.boolean() }).safeParse(request.body);
    if (!id.success || !parsed.success) {
      response.status(422).json({ error: "Choose a valid business and visibility." });
      return;
    }
    const adminId = response.locals.userId as string;
    try {
      const visibility = await inTransaction(pool, async (client) => {
        const found = await client.query<{ is_public: boolean }>(
          "select is_public from public.petsy_admin_businesses where id = $1 for update",
          [id.data],
        );
        const current = found.rows[0];
        if (!current) throw new AdminActionError(404, "Business listing unavailable.");
        if (current.is_public === parsed.data.isPublic)
          throw new AdminActionError(409, "Business already has that visibility.");
        await client.query(
          "update public.petsy_admin_businesses set is_public = $2, updated_at = now() where id = $1",
          [id.data, parsed.data.isPublic],
        );
        await client.query(
          `insert into public.petsy_admin_business_audit
            (business_id, admin_id, action, previous_visibility, next_visibility)
           values ($1, $2, 'visibility_changed', $3, $4)`,
          [id.data, adminId, current.is_public, parsed.data.isPublic],
        );
        return parsed.data.isPublic;
      });
      response.json({ id: id.data, isPublic: visibility });
    } catch (error) { actionError(response, error); }
  });

  app.put("/v1/admin/applications/:id/review", async (request, response) => {
    const id = request.params.id;
    const parsed = reviewInput.safeParse(request.body);
    if (typeof id !== "string" || !z.uuid().safeParse(id).success || !parsed.success ||
      (["changes_requested", "rejected"].includes(parsed.data?.status ?? "") &&
        (!parsed.data?.reason || parsed.data.reason.length < 8))) {
      response.status(422).json({ error: "Choose a valid decision and give a meaningful reason when required." });
      return;
    }
    const adminId = response.locals.userId as string;
    try {
      const result = await inTransaction(pool, async (client) => {
        const found = await client.query<ApplicationRow>(
          `select id, applicant_id, intended_role, application_status, submitted_information
           from public.petsy_provider_applications where id = $1 for update`, [id],
        );
        const application = found.rows[0];
        if (!application) throw new AdminActionError(404, "Application unavailable.");
        const directSitterDecision = application.intended_role === "pet_sitter" &&
          application.application_status === "submitted" &&
          ["approved", "rejected"].includes(parsed.data.status);
        if (!directSitterDecision && !canTransitionApplication(application.application_status, parsed.data.status, "admin"))
          throw new AdminActionError(409, "That application transition is not allowed.");
        if (parsed.data.status === "approved" &&
          !await providerProfileComplete(client, application.applicant_id, application.intended_role))
          throw new AdminActionError(409, "Complete and classify the provider profile before approval.");
        await client.query(`update public.petsy_provider_applications
          set application_status = $2, updated_at = now() where id = $1`, [id, parsed.data.status]);
        await client.query(`insert into public.petsy_provider_application_reviews
          (application_id, admin_id, decision, reason) values ($1, $2, $3, $4)`,
        [id, adminId, parsed.data.status, parsed.data.reason ?? null]);
        if (parsed.data.status === "approved") await client.query(
          `insert into public.petsy_provider_statuses
            (account_id, onboarding_completed_at, approved_application_id)
           values ($1, now(), $2)
           on conflict (account_id) do update set
             onboarding_completed_at = coalesce(public.petsy_provider_statuses.onboarding_completed_at, now()),
             approved_application_id = excluded.approved_application_id, updated_at = now()`,
          [application.applicant_id, id],
        );
        if (parsed.data.status !== "under_review") await client.query(
          `insert into public.petsy_notifications (recipient_id, recipient_role, kind, reference_id)
           values ($1, $2, 'provider_application_update', $3)`,
          [application.applicant_id, application.intended_role, id],
        );
        return { id, status: parsed.data.status };
      });
      response.json({ application: result });
    } catch (error) { actionError(response, error); }
  });

  app.put("/v1/admin/providers/:id/status", async (request, response) => {
    const id = request.params.id;
    const parsed = statusInput.safeParse(request.body);
    if (typeof id !== "string" || !z.uuid().safeParse(id).success || !parsed.success) {
      response.status(422).json({ error: "Choose a valid status and explain the action." });
      return;
    }
    const adminId = response.locals.userId as string;
    try {
      const result = await inTransaction(pool, async (client) => {
        const account = await client.query<{ active_role: string; migration_resolution_required: boolean; provider_classification: string | null }>(
          `select account.active_role, account.migration_resolution_required,
             sitter.provider_classification
           from public.petsy_accounts account
           left join public.petsy_sitter_profiles sitter on sitter.account_id = account.id
           where account.id = $1 for update of account`, [id],
        );
        const role = account.rows[0]?.active_role;
        if (!role || !["pet_sitter", "pet_business_owner"].includes(role) ||
          account.rows[0].migration_resolution_required)
          throw new AdminActionError(404, "Resolved provider account unavailable.");
        await client.query(`insert into public.petsy_provider_statuses (account_id)
          values ($1) on conflict (account_id) do nothing`, [id]);
        const found = await client.query<StatusRow>(
          `select verification_status, partnership_status, operational_status, launch_eligible,
            onboarding_completed_at, authorized_approval_at, approved_application_id
           from public.petsy_provider_statuses where account_id = $1 for update`, [id],
        );
        const current = found.rows[0];
        const input = parsed.data;
        if (role !== "pet_sitter" && input.kind !== "launch" && (!input.reason || input.reason.length < 8))
          throw new AdminActionError(422, "Explain the status change with at least 8 characters.");
        if (role === "pet_sitter" && input.kind !== "launch" && input.kind !== "verification" && input.kind !== "operational")
          throw new AdminActionError(403, "Pet Sitter review, operations, and public visibility are managed separately.");
        if (role === "pet_sitter" && input.kind === "verification") {
          const application = await client.query<{ application_status: string }>(
            `select application_status from public.petsy_provider_applications
             where applicant_id = $1 and intended_role = 'pet_sitter'
             order by created_at desc limit 1 for update`, [id],
          );
          if (!application.rows[0] || !["submitted", "under_review", "approved"].includes(application.rows[0].application_status))
            throw new AdminActionError(409, "The Pet Sitter must submit an application before verification review.");
        }
        if (role !== "pet_sitter" && input.kind === "launch" && (!input.reason || input.reason.length < 8))
          throw new AdminActionError(422, "Explain the launch designation.");
        const sitterWorkspace = role === "pet_sitter" && input.kind === "launch" && input.value
          ? await client.query<{ eligible: boolean }>(
              "select public.petsy_provider_workspace_eligible($1) as eligible", [id]) : null;
        const column = input.kind === "verification" ? "verification_status"
          : input.kind === "partnership" ? "partnership_status"
          : input.kind === "operational" ? "operational_status" : "launch_eligible";
        const previous = current[column];
        const approved = Boolean(current.authorized_approval_at || current.approved_application_id);
        const ready = approved && Boolean(current.onboarding_completed_at) &&
          current.verification_status === "verified" &&
          await providerOperationalProfileComplete(client, id, role as "pet_sitter" | "pet_business_owner");
        const activation = role === "pet_sitter" && input.kind === "operational" && input.value === "active"
          ? sitterActivationReadiness({
              applicationApproved: approved,
              onboardingComplete: Boolean(current.onboarding_completed_at),
              verificationStatus: current.verification_status,
              profileComplete: await providerOperationalProfileComplete(client, id, "pet_sitter"),
            })
          : null;
        const sitterVisibility = role === "pet_sitter" && input.kind === "launch" && input.value
          ? sitterVisibilityReadiness({
              classification: account.rows[0].provider_classification,
              workspaceEligible: Boolean(sitterWorkspace?.rows[0]?.eligible),
              profileComplete: await providerOperationalProfileComplete(client, id, "pet_sitter"),
              verificationStatus: current.verification_status,
              operationalStatus: current.operational_status,
            })
          : null;
        const allowed = role === "pet_sitter" && input.kind === "launch"
          ? previous !== input.value && (input.value === false || sitterVisibility?.canEnableVisibility)
          : input.kind === "verification"
          ? canTransitionVerification(current.verification_status, input.value, true)
          : input.kind === "partnership"
            ? canTransitionPartnership(current.partnership_status, input.value, true)
            : input.kind === "operational"
              ? canTransitionOperational(current.operational_status, input.value, true,
                role === "pet_sitter" ? Boolean(activation?.canActivate) : ready)
              : previous !== input.value && (input.value === false || approved &&
                Boolean(current.onboarding_completed_at) && await providerOperationalProfileComplete(client, id, role as "pet_sitter" | "pet_business_owner"));
        if (!allowed) {
          if (role === "pet_sitter" && input.kind === "operational" && input.value === "active" && activation?.blockers.length)
            throw new AdminActionError(409, activation.blockers.join(" "));
          if (role === "pet_sitter" && input.kind === "launch" && input.value && sitterVisibility?.blockers.length) {
            throw new AdminActionError(409, sitterVisibility.blockers.join(" "));
          }
          throw new AdminActionError(409, "That status transition or activation is not allowed.");
        }
        await client.query(`update public.petsy_provider_statuses
          set ${column} = $2, updated_at = now() where account_id = $1`, [id, input.value]);
        const auditReason = input.reason || (input.kind === "verification"
          ? `Admin changed verification status to ${input.value}`
          : input.kind === "operational" ? `Admin changed operations status to ${input.value}`
            : input.value ? "Enabled public visibility" : "Disabled public visibility");
        await client.query(`insert into public.petsy_provider_status_audit
          (account_id, admin_id, status_kind, previous_value, next_value, reason)
          values ($1, $2, $3, $4, $5, $6)`,
        [id, adminId, input.kind, String(previous), String(input.value),
          auditReason]);
        return { accountId: id, kind: input.kind, value: input.value };
      });
      response.json({ status: result });
    } catch (error) { actionError(response, error); }
  });
}
