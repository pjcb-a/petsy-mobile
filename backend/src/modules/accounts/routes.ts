import type { Express } from "express";
import type pg from "pg";
import { accountRoleSchema } from "../providers/model.js";

export function registerAccountRoutes(app: Express, pool: pg.Pool) {
  app.get("/v1/me", async (_request, response) => {
    const accountId = response.locals.userId as string;
    const result = await pool.query<{ active_role: unknown; migration_resolution_required: boolean }>(
      "select active_role, migration_resolution_required from public.petsy_accounts where id = $1",
      [accountId],
    );
    const account = result.rows[0];
    const parsed = accountRoleSchema.safeParse(account?.active_role);
    const restricted = !parsed.success || Boolean(account?.migration_resolution_required);
    const role = !restricted && parsed.success ? parsed.data : null;
    const provider = role === "pet_sitter" || role === "pet_business_owner";
    const eligible = provider ? await pool.query<{ eligible: boolean }>(
      role === "pet_sitter"
        ? "select public.petsy_provider_workspace_eligible($1) as eligible"
        : "select public.petsy_provider_public_eligible($1) as eligible", [accountId],
    ) : null;
    const publicEligible = role === "pet_sitter" ? await pool.query<{ eligible: boolean }>(
      "select public.petsy_provider_listing_eligible($1) as eligible", [accountId],
    ) : eligible;
    const sitter = role === "pet_sitter" ? await pool.query<{ provider_classification: string | null }>(
      "select provider_classification from public.petsy_sitter_profiles where account_id = $1", [accountId],
    ) : null;
    response.json({ accountId, role, restricted, providerOperational: Boolean(eligible?.rows[0]?.eligible),
      providerPublicEligible: Boolean(publicEligible?.rows[0]?.eligible),
      providerClassification: sitter?.rows[0]?.provider_classification ?? null });
  });

  app.put("/v1/me/role", (_request, response) => {
    response.status(403).json({ error: "Account roles cannot be changed here" });
  });

  app.get("/v1/admin/status", (_request, response) => {
    response.json({ role: "admin" });
  });
}
