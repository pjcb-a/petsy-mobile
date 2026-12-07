import type pg from "pg";
import { z } from "zod";

import { businessSchema } from "../businesses/schema.js";
import { independentSitterApplicationSchema, sitterSchema } from "../sitters/schema.js";

// Organization applicants supply provider identity without individual sitter
// capacity, schedule, or prices. Those policies are not approved for launch.
export const organizationSitterSchema = z.object({
  name: z.string().trim().min(2).max(80),
  address: z.string().trim().min(5).max(200),
  description: z.string().trim().min(20).max(1000),
  representativeName: z.string().trim().min(2).max(80).optional(),
  contactEmail: z.email().optional(),
  contactPhone: z.string().trim().min(7).max(30).optional(),
  coverage: z.string().trim().max(200).optional(),
  petTypes: z.array(z.enum(["Dogs", "Cats", "Other animals"])).max(3).optional(),
  photoPath: z.string().trim().min(1).nullable().optional(),
  websiteUrl: z.string().trim().url().startsWith("https://").optional(),
  facebookUrl: z.string().trim().url().startsWith("https://").optional(),
  services: z.array(z.object({
    name: z.string().trim().min(2).max(80),
    description: z.string().trim().min(10).max(500),
  })).max(12).refine((services) => new Set(services.map((service) => service.name.toLowerCase())).size === services.length,
    "Service names must be distinct").optional(),
});
export type OrganizationSitterInput = z.infer<typeof organizationSitterSchema>;
export const organizationSitterDraftSchema = organizationSitterSchema.partial();

export async function providerProfileLocked(pool: pg.Pool, accountId: string) {
  const result = await pool.query<{ locked: boolean }>(
    `select exists (select 1 from public.petsy_provider_applications
      where applicant_id = $1 and application_status in ('submitted', 'under_review')) as locked`, [accountId],
  );
  return Boolean(result.rows[0]?.locked);
}

export async function providerProfileComplete(client: pg.PoolClient, accountId: string,
  role: "pet_sitter" | "pet_business_owner") {
  if (role === "pet_sitter") {
    const result = await client.query<{ profile: unknown; provider_classification: string | null }>(
      "select profile, provider_classification from public.petsy_sitter_profiles where account_id = $1", [accountId],
    );
    const row = result.rows[0];
    return row?.provider_classification === "organization"
      ? organizationSitterSchema.safeParse(row.profile).success
      : row?.provider_classification === "independent" && independentSitterApplicationSchema.safeParse(row.profile).success;
  }
  const result = await client.query<{
    name: string; description: string; address: string; image_paths: string[] | null;
    logo_path: string | null; services: unknown[];
  }>("select name, description, address, image_paths, logo_path, services from public.petsy_businesses where account_id = $1", [accountId]);
  const business = result.rows[0];
  return Boolean(business && businessSchema.safeParse({
    name: business.name, description: business.description, address: business.address,
    imageUris: [], imagePaths: business.image_paths ?? [], logoPath: business.logo_path,
    services: (Array.isArray(business.services) ? business.services : []).map((service) => ({ ...service as object,
      imageUris: [], imagePaths: (service as { imagePaths?: string[] }).imagePaths ?? [] })),
  }).success);
}

export async function providerOperationalProfileComplete(client: pg.PoolClient, accountId: string,
  role: "pet_sitter" | "pet_business_owner") {
  if (role !== "pet_sitter") return providerProfileComplete(client, accountId, role);
  const result = await client.query<{ profile: unknown; provider_classification: string | null }>(
    "select profile, provider_classification from public.petsy_sitter_profiles where account_id = $1", [accountId]);
  const row = result.rows[0];
  return row?.provider_classification === "organization"
    ? organizationSitterSchema.safeParse(row.profile).success
    : row?.provider_classification === "independent" && sitterSchema.safeParse(row.profile).success;
}

export async function providerSubmittedInformation(client: pg.PoolClient, accountId: string,
  role: "pet_sitter" | "pet_business_owner"): Promise<Record<string, unknown>> {
  const result = role === "pet_sitter"
    ? await client.query<{ information: Record<string, unknown> }>(
      "select profile as information from public.petsy_sitter_profiles where account_id = $1", [accountId])
    : await client.query<{ information: Record<string, unknown> }>(
      `select jsonb_build_object('name', name, 'description', description,
        'address', address, 'imagePaths', image_paths, 'logoPath', logo_path,
        'services', services) as information
       from public.petsy_businesses where account_id = $1`, [accountId]);
  return result.rows[0]?.information ?? {};
}
