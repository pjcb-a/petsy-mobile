# Data model and migration plan

Phase 00 changed documentation only. Phase 02 has staged SQL migrations and model code; none of the V2 migrations has been executed.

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

Migration [`0015_v2_account_roles_and_sitter_classification.sql`](../../../backend/migrations/0015_v2_account_roles_and_sitter_classification.sql) is **staged, not executed**. It preserves legacy role values in `legacy_active_role`, maps unambiguous accounts to `pet_owner | pet_sitter | pet_business_owner`, restricts ambiguous accounts with a null canonical role, permits `admin`, and adds nullable, constrained sitter classification. Existing sitter rows remain unclassified pending review. Deployment requires coordinated API and storage-policy changes: the current self-service role endpoint, old role strings, and the profile-image upload check in migration `0012` are incompatible with this role change. The existing public image read policy also needs the V2 publication gate.

The approved policy preserves and restricts multi-profile accounts; O-07 still governs their final authorized resolution. Public owner signup and dedicated provider registration assign roles at creation; O-09 now concerns the exact trusted provider/Admin provisioning mechanism. No secondary profile, booking, review, notification, or image reference is deleted or reassigned by migration 0015.

Migration [`0016_v2_provider_applications.sql`](../../../backend/migrations/0016_v2_provider_applications.sql) stages separate application and append-only review-history tables using the approved states. It ties applicant identity and intended role to a resolved provider account, validates application transitions and edit windows, and records submission time plus Admin review events and reasons. Migration [`0017_v2_provider_statuses.sql`](../../../backend/migrations/0017_v2_provider_statuses.sql) stages independent verification, partnership, and operational properties with approved defaults plus an Admin status audit. Neither migration has been executed. The later API must verify the authenticated actor, enforce the remaining status transitions and centralized eligibility in [provider statuses](../requirements/provider-statuses.md), and write decisions and audit events atomically. Existing provider rows receive no fabricated verification or partnership designation.

The [V2 account test fixtures](../../../backend/src/testing/v2-account-fixtures.ts) provide distinct model-only owner, sitter, business, Admin, and Pet Nanny identities plus pending and suspended provider scenarios. They contain no credentials or Supabase Auth users, do not seed a database, and must never be used as a production authorization source. The current app is connected to the backend; its remaining device-local branches do not supply a secure V2 demo account system. Existing actual accounts, including any used during development, follow the non-destructive live-account policy until explicitly identified and resolved through an authorized process.

## Migration sequence for a later phase

1. Recheck account/profile/booking inventory at deployment and preserve a recoverable snapshot. Review the staged migrations against then-current data.
2. Keep ambiguous accounts restricted and preserve their records. Resolve final roles only through the still-to-be-defined authorized O-07 process; do not silently pick a role, split identities, or delete profiles.
3. Coordinate the single-role constraint with new account provisioning, API authorization, image storage policies, and removal of ordinary role switching.
4. Add separate provider dimensions, onboarding states, authorization decisions, and audit records. Gate provider APIs and public reads using server-owned state; test denial as well as approval.
5. Create or identify the single Pet Nanny Pet Sitter account and one organization profile through a controlled process. Record partner status independently; do not synthesize worker records.
6. Migrate booking behavior only after pricing, aggregate availability, capacity, and cancellation policy are approved. Test live, concurrent requests and rollback/recovery before release.

All changes require ordered migrations, backfill verification, idempotent deployment planning, and a rollback/recovery plan. No migration is authorized by this document alone.
