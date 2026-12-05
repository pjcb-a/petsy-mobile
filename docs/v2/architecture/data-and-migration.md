# Data model and migration plan

Phase 00 changed documentation only. Phases 02–05 have staged SQL migrations and application code; none of the V2 migrations has been executed.

The [Phase 01 source audit](existing-system-audit.md) traces current record ownership, booking identity, and authorization gaps. The [provider status specification](../requirements/provider-statuses.md) now settles the migration hold and initial role policy; O-07 and O-09 retain only the implementation details listed in the decision log.

## Target concepts

| Concept | Required relationship or invariant |
| --- | --- |
| Account | One authenticated identity, exactly one account role; visitor has none. |
| Provider profile | Owned by one Pet Sitter or Pet Business Owner account; Pet Nanny has exactly one public Pet Sitter profile. |
| Pet Sitter classification | `independent` or `organization`, independent of the account role. |
| Verification status | Separate review fact; does not grant authorization or partnership. |
| Partnership status | Separate relationship fact; does not grant authorization or verification. |
| Onboarding and authorization | Separate completion and approval gates; both required for dashboard and publication. |
| Booking request | Pet Owner and provider account are counterparties. No Pet Nanny worker foreign key or assignment table. |
| Admin decision audit | Stores responsible Admin, target, decision, and time for consequential provider actions. |

The approved status values and transitions are in the [provider status specification](../requirements/provider-statuses.md). Evidence fields and retention details remain implementation design tasks. Avoid coupling the provider dimensions into one status or using `active_role` as a role-switch flag.

## Existing data to reconcile

Migration `0001` created nullable `petsy_accounts.active_role` limited to `owner`, `sitter`, and `pet-business`. Separate owner, sitter, and business profiles can currently belong to the same account. Sitter bookings refer to sitter account IDs; `0013` added appointment schedule records and `0014` changed occupancy to allow nonconflicting intervals. These structures require a deliberate migration; a new role constraint alone cannot resolve multi-profile accounts.

### Phase 02 read-only inventory and staged migrations

On 2026-12-05, a read-only transaction against the configured database found 5 authenticated users, all with app account rows and non-null `active_role`. One account has owner, sitter, and business profiles while its active role is owner. It has 1 owner booking and 1 notification; no sitter booking, business review, or business inquiry was found for that account. The other account/profile combinations are 2 owner-only accounts, 1 sitter-only account, and 1 owner-role account without a saved profile. This is a point-in-time count, not a migration approval or guarantee that rows remain unchanged.

Migration [`0015_v2_account_roles_and_sitter_classification.sql`](../../../backend/migrations/0015_v2_account_roles_and_sitter_classification.sql) is **staged, not executed**. It preserves legacy role values in `legacy_active_role`, maps unambiguous accounts to `pet_owner | pet_sitter | pet_business_owner`, restricts ambiguous accounts with a null canonical role, permits `admin`, and adds nullable, constrained sitter classification. Existing sitter rows remain unclassified pending review. Deploy it only with the Phase 03 API and image-policy migration; the prior role-switch API and legacy image checks are incompatible.

The approved policy preserves and restricts multi-profile accounts; O-07 still governs their final authorized resolution. Public owner signup and dedicated provider registration assign roles at creation; O-09 now concerns the exact trusted provider/Admin provisioning mechanism. No secondary profile, booking, review, notification, or image reference is deleted or reassigned by migration 0015.

Migration [`0016_v2_provider_applications.sql`](../../../backend/migrations/0016_v2_provider_applications.sql) stages separate application and append-only review-history tables using the approved states. It ties applicant identity and intended role to a resolved provider account, validates application transitions and edit windows, and records submission time plus Admin review events and reasons. Migration [`0017_v2_provider_statuses.sql`](../../../backend/migrations/0017_v2_provider_statuses.sql) stages independent verification, partnership, and operational properties with approved defaults plus an Admin status audit. Neither migration has been executed. The later API must verify the authenticated actor, enforce the remaining status transitions and centralized eligibility in [provider statuses](../requirements/provider-statuses.md), and write decisions and audit events atomically. Existing provider rows receive no fabricated verification or partnership designation.

Phase 03 migration [`0018_v2_auth_and_access.sql`](../../../backend/migrations/0018_v2_auth_and_access.sql) is **staged, not executed**. Its Auth-user trigger assigns `pet_owner` to ordinary public signups and accepts a canonical role from server-controlled Auth `app_metadata` for trusted provisioning. It adds an explicit `launch_eligible` flag (false by default), migrates notification role values, gates public provider reads and provider operations through `petsy_provider_public_eligible`, and updates pet, business, and provider image Storage policies for canonical roles and restricted accounts. The [server-only Admin script](../../../backend/src/scripts/provision-admin.ts) creates an Admin through the Supabase service key; it has not been run. Provider/Admin onboarding UI and review actions are future phases. Existing provider status rows are not backfilled with approval, verification, activation, or launch eligibility; legacy providers remain unavailable for new marketplace requests until an authorized review. Existing bookings and other records are retained.

Phase 04 migration [`0019_v2_admin_review.sql`](../../../backend/migrations/0019_v2_admin_review.sql) is **staged, not executed**. It permits the recorded `under_review` decision, adds audited launch designation changes, and allows applicant application-update notifications. Admin APIs update application status, append review records, and notify the applicant transactionally. Provider status changes append separate audit records. Approval records the onboarding/approval link but does not automatically verify, activate, or publish a provider. The Admin workspace reads current database summaries and exposes accounts read only. Evidence standards and restricted legacy-account resolution remain open.

Phase 05 migration [`0020_v2_provider_onboarding.sql`](../../../backend/migrations/0020_v2_provider_onboarding.sql) is **staged, not executed**. Its Auth insertion trigger assigns `pet_business_owner` only for dedicated public business signup metadata; ordinary public signup remains `pet_owner`, while server-controlled Auth `app_metadata` provisions Pet Sitters and Admins. An account role does not change when a client later changes user metadata. Database triggers freeze sitter and business profile writes while an application is submitted or under review. The API records submitted provider information in the application snapshot. Public sitter eligibility additionally requires listing and schedule objects, keeping the basic organization application profile unpublished. Existing account, profile, booking, and review rows are not rewritten. The [trusted sitter provisioning script](../../../backend/src/scripts/provision-sitter.ts) creates one unpublished classified profile and draft application; a trusted operator must finish email confirmation and an authorized Admin must separately review and activate it. No Pet Nanny production identity or verification record was created in this phase.

Phase 06P.1 adds **documentation only**. The [service and pricing specification](../requirements/service-and-pricing.md) records advertised figures and proposed reusable pricing concepts. A later approved design should keep a provider-owned catalog, service billing details, optional species/weight rules, and booking price history distinct from account role, provider classification, and operational eligibility. Review how current booking price fields can retain accepted historical amounts before adding a new price representation. No schema, backfill, rate formula, or migration is approved by this milestone.

Deploy 0015 through 0020 in order during one coordinated API/mobile rollout. Review the then-current database inventory and retain a recovery snapshot first. A partial rollout can break old clients or expose old role assumptions. Verify owner and business signup trigger behavior, duplicate-email conflicts, restricted legacy accounts, Storage access, notification roles, Admin review/status actions, public discovery, profile review locks, and existing booking history on a staging project before production. No migration was executed as part of Phase 05.

The [V2 account test fixtures](../../../backend/src/testing/v2-account-fixtures.ts) provide distinct model-only owner, sitter, business, Admin, and Pet Nanny identities plus pending and suspended provider scenarios. They contain no credentials or Supabase Auth users, do not seed a database, and must never be used as a production authorization source. The current app is connected to the backend; its remaining device-local branches do not supply a secure V2 demo account system. Existing actual accounts, including any used during development, follow the non-destructive live-account policy until explicitly identified and resolved through an authorized process.

## Migration sequence for a later phase

1. Recheck account/profile/booking inventory at deployment and preserve a recoverable snapshot. Review the staged migrations against then-current data.
2. Keep ambiguous accounts restricted and preserve their records. Resolve final roles only through the still-to-be-defined authorized O-07 process; do not silently pick a role, split identities, or delete profiles.
3. Coordinate the single-role constraint with new account provisioning, API authorization, image storage policies, and removal of ordinary role switching.
4. Add separate provider dimensions, onboarding states, authorization decisions, and audit records. Gate provider APIs and public reads using server-owned state; test denial as well as approval.
5. Create or identify the single Pet Nanny Pet Sitter account and one organization profile through a controlled process. Record partner status independently; do not synthesize worker records.
6. Migrate booking behavior only after pricing, aggregate availability, capacity, and cancellation policy are approved. Test live, concurrent requests and rollback/recovery before release.

All changes require ordered migrations, backfill verification, idempotent deployment planning, and a rollback/recovery plan. No migration is authorized by this document alone.
