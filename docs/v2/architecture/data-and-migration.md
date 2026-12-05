# Data model and migration plan

**Planning only:** no schema or data changes occur in Phase 00. Existing SQL migrations are implementation evidence, not the V2 schema.

The [Phase 01 source audit](existing-system-audit.md) traces current record ownership, booking identity, authorization gaps, and live-data questions. It does not change this migration plan or supply the unresolved O-07/O-09 policy.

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

Exact table layout, status enums, evidence fields, and retention rules are implementation design tasks. Avoid coupling the four provider dimensions into one status or using `active_role` as a role-switch flag.

## Existing data to reconcile

Migration `0001` created nullable `petsy_accounts.active_role` limited to `owner`, `sitter`, and `pet-business`. Separate owner, sitter, and business profiles can currently belong to the same account. Sitter bookings refer to sitter account IDs; `0013` added appointment schedule records and `0014` changed occupancy to allow nonconflicting intervals. These structures require a deliberate migration; a new role constraint alone cannot resolve multi-profile accounts.

## Migration sequence for a later phase

1. Inventory existing account roles and saved profile combinations, including null roles and bookings. Preserve a recoverable snapshot and verify current migrations and live data before writing a migration.
2. Approve a mapping policy for accounts with multiple workspaces, null roles, and existing bookings. Do not silently pick a role, delete profiles, or create employee accounts. Require owner/operator resolution where the policy cannot preserve ownership.
3. Introduce the single-role constraint and Admin provisioning path with server enforcement. Migrate access paths and remove ordinary role switching only after existing accounts have a safe disposition.
4. Add separate provider dimensions, onboarding states, authorization decisions, and audit records. Gate provider APIs and public reads using server-owned state; test denial as well as approval.
5. Create or identify the single Pet Nanny Pet Sitter account and one organization profile through a controlled process. Record partner status independently; do not synthesize worker records.
6. Migrate booking behavior only after pricing, aggregate availability, capacity, and cancellation policy are approved. Test live, concurrent requests and rollback/recovery before release.

All changes require ordered migrations, backfill verification, idempotent deployment planning, and a rollback/recovery plan. No migration is authorized by this document alone.
