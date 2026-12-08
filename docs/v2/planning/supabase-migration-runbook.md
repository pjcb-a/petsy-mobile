# Supabase migration runbook

**Status:** Instructions for a controlled rollout; no V2 SQL was executed during Phase 09. Use a staging copy first. The backend and mobile app must be released together with these schema changes because migration `0015` changes account role values and `0018` replaces Auth and access behavior. Keep writes paused or use a coordinated maintenance window during the change.

## Before opening SQL Editor

1. Confirm the target Supabase project and environment. Obtain a recoverable database backup or export and record the recovery point. Database backups do not restore deleted Storage objects; preserve those separately if needed. See [Supabase backups](https://supabase.com/docs/guides/platform/backups).
2. Inventory actual account/profile/booking records and identify accounts with multiple profiles or null/invalid roles. Preserve all identities and records. The approved policy holds ambiguous accounts in restricted resolution; it does not select a role, split accounts, or delete secondary profiles. See [data and migration](../architecture/data-and-migration.md).
3. Confirm whether the baseline migrations `0001`–`0014` are already applied. On the existing connected project they form the pre-V2 baseline; on a new empty project, apply them in numeric order first. Do not replay baseline files blindly on an existing project. A read-only baseline check in SQL Editor is:

   ```sql
   select to_regclass('public.petsy_accounts') as accounts,
          to_regclass('public.petsy_sitter_profiles') as sitter_profiles,
          to_regclass('public.petsy_bookings') as bookings,
          to_regclass('public.petsy_notifications') as notifications;
   ```

4. Review the matching V2 backend/mobile release and environment configuration. In particular, the old `PUT /v1/me/role` behavior must no longer grant self-service role changes before `0015` is applied. Keep the service role key and database URL outside `EXPO_PUBLIC_` variables.

## Apply in numeric order

In the Supabase Dashboard **SQL Editor**, open each repository file below, copy its **entire** contents (including `begin;` and `commit;`) into a new query, and run it against the intended project. Wait for success before moving to the next file. Each file has its own transaction. Record which file succeeded; if one fails, stop and investigate the database state before retrying. Do not paste only selected statements or rerun completed files without review.

| Order | SQL file | Main effect |
| --- | --- | --- |
| 0015 | [Account roles and classification](../../../backend/migrations/0015_v2_account_roles_and_sitter_classification.sql) | Canonical single roles; restrict unresolved legacy accounts; nullable unreviewed sitter classification. |
| 0016 | [Provider applications](../../../backend/migrations/0016_v2_provider_applications.sql) | Application states, ownership guard, and decision history. |
| 0017 | [Provider statuses](../../../backend/migrations/0017_v2_provider_statuses.sql) | Independent verification, partnership, operation, and audit tables. |
| 0018 | [Auth and access](../../../backend/migrations/0018_v2_auth_and_access.sql) | Trusted role assignment, launch/public gates, notification role conversion, and Storage policies. |
| 0019 | [Admin review](../../../backend/migrations/0019_v2_admin_review.sql) | Reviewed application transitions, launch designation audit, and notifications. |
| 0020 | [Provider onboarding](../../../backend/migrations/0020_v2_provider_onboarding.sql) | Dedicated business signup role and review-time profile lock. |
| 0021 | [Catalog versions](../../../backend/migrations/0021_v2_provider_catalog_versions.sql) | Immutable provider-owned catalog versions. |
| 0022 | [Workspace eligibility](../../../backend/migrations/0022_v2_provider_workspace_eligibility.sql) | Separate provider workspace and public eligibility checks. |
| 0023 | [Public catalog images](../../../backend/migrations/0023_v2_public_catalog_images.sql) | Eligible service-image read policy. |
| 0024 | [Price estimate snapshots](../../../backend/migrations/0024_v2_price_estimate_snapshots.sql) | Append-only owner-scoped estimates. |
| 0025 | [Catalog change metadata](../../../backend/migrations/0025_v2_catalog_change_metadata.sql) | Affected service IDs on new catalog versions. |
| 0026 | [Public sitter registration](../../../backend/migrations/0026_v2_public_sitter_registration.sql) | New public sitter accounts retain the selected independent or organization classification; existing accounts are unchanged. |
| 0027 | [Sitter listing eligibility](../../../backend/migrations/0027_v2_sitter_listing_eligibility.sql) | Activated, launch-eligible organizations can appear in discovery with public profile/catalog images; organization booking remains gated. |
| 0028 | [Sitter approval visibility](../../../backend/migrations/0028_v2_sitter_approval_visibility.sql) | Separates sitter workspace approval from Admin-controlled public visibility. |
| 0029 | [Admin-managed business listings](../../../backend/migrations/0029_admin_managed_business_listings.sql) | Imports existing business profiles and reviews, adds account-independent Admin listings and visibility audit, and disables public business signup. |
| 0030 | [Authenticated business image access](../../../backend/migrations/0030_authenticated_business_image_access.sql) | Allows public reads of images used by public Admin-managed business listings. |
| 0031 | [Classified booking quotes](../../../backend/migrations/0031_classified_booking_quotes.sql) | Adds append-only provider quote versions and owner/provider decisions. |
| 0031 | [Provider application account cascade](../../../backend/migrations/0031_provider_application_account_cascade.sql) | Deletes provider applications when their applicant account is deleted. |
| 0032 | [Direct sitter application decisions](../../../backend/migrations/0032_direct_sitter_application_decisions.sql) | Allows Admin direct approval/rejection of submitted Pet Sitter applications, matching the API route. |
| 0033 | [Sitter verification workspace access](../../../backend/migrations/0033_sitter_verification_workspace_access.sql) | Adds verified workspace access for submitted or in-review Pet Sitter applications while preserving application-approved access and public eligibility gates. |
| 0034 | [Booking schedule pet rate unit](../../../backend/migrations/0034_booking_schedule_pet_rate_unit.sql) | Allows confirmed schedule entries to keep an existing per-pet rate unit after both parties approve the booking. |
| 0035 | [Booking revision schedule](../../../backend/migrations/0035_booking_revision_schedule.sql) | Adds optional proposed dates and times to owner revisions. Apply before deploying the matching quote API. |
| 0036 | [Booking quotation notifications](../../../backend/migrations/0036_booking_quotation_notifications.sql) | Enables in-app quote alerts and notifies owners of their existing pending quotes that await a decision. Apply before deploying the matching quote API. |

The two distinct `0031` files are both required; apply them in the order listed above. Manual SQL Editor execution changes the remote schema outside Supabase CLI migration history. If this project later adopts CLI `db push`, reconcile migration history first; do not assume these manually run files are tracked. See [Supabase migration guidance](https://supabase.com/docs/guides/deployment/database-migrations).

## Verify before admitting users

1. Run the matching backend against the migrated project and require `GET /health` to return `{"status":"ok"}`. This checks core schema readiness, not Auth, Storage, or workflow correctness.
2. In SQL Editor, check the migration hold and key additive objects:

   ```sql
   select active_role, migration_resolution_required, count(*)
   from public.petsy_accounts
   group by active_role, migration_resolution_required
   order by active_role nulls first, migration_resolution_required;

   select to_regclass('public.petsy_provider_applications') as applications,
          to_regclass('public.petsy_provider_statuses') as statuses,
          to_regclass('public.petsy_provider_catalog_versions') as catalogs,
          to_regclass('public.petsy_provider_price_estimates') as estimates,
          to_regprocedure('public.petsy_provider_listing_eligible(uuid)') as listing_gate;
   ```

3. Review all restricted accounts through the still-open O-07 authorized process. Do not clear `migration_resolution_required` or assign roles with an ad hoc bulk update. Check that existing profiles, pets, bookings, reviews, and notifications retain their prior counts and relationships against the preflight inventory.
4. Using distinct staging Auth identities, verify owner, independent sitter, and organization sitter signup; duplicate-email rejection; trusted Admin provisioning; Admin business creation and visibility; imported business review history; application review; provider activation; role denial; catalog ownership; immutable estimates; Storage access; public listing gates; and booking snapshots. Public Pet Business Owner signup and business inquiries must remain unavailable. The [demonstration guide](demo-guide.md) explains account setup without storing credentials.
5. Keep Pet Nanny organization requests disabled until O-01–O-04/O-08 are approved, implemented, and tested. Do not invent pricing, availability, capacity, cancellation, or response rules from individual-sitter behavior.

Passing SQL scripts is not production approval. The outstanding release checks are tracked in [acceptance](acceptance.md) and [progress](progress.md).
