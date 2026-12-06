# V2 target system design

**Target and staged implementation.** Expo Router, Supabase Auth and Storage, Express API, and PostgreSQL are the technical baseline. This design describes V2 boundaries; the migrations are staged but have not been executed against the connected project.

The [approved provider status specification](../requirements/provider-statuses.md) governs role provisioning, legacy restriction, state transitions, and public eligibility.

## Identity and access boundary

`auth.users` identifies an account. Petsy's account record carries exactly one role: Pet Owner, Pet Sitter, Pet Business Owner, or Admin. An unauthenticated visitor may read public listings. Role checks happen in the API; the app may mirror them for navigation but cannot grant access. Role correction is a controlled administrative/migration path, never a client workspace toggle.

The Pet Sitter and Pet Business Owner roles share the concept of provider review but have separate onboarding requirements. A provider draft can exist privately. Operational dashboard and public directory exposure require completed onboarding **and** authorization. Admin oversight is its own role and API boundary, with auditable decisions. Admin features follow the account and authorization foundations in [roadmap](../planning/roadmap.md).

## Provider model

A Pet Sitter account owns one provider profile. Its classification is `independent` or `organization`. Verification status records evidence review; partnership status records Petsy's commercial relationship; authorization records whether the provider may operate. These dimensions cannot be inferred from one another. Pet Nanny is an organization-classified Pet Sitter with one account and one public profile. No employee identity or roster is introduced for its workers.

Pet Business Owner uses a distinct onboarding path and its own business profile. “Organization” as a sitter classification does not turn a sitter into a Pet Business Owner role. Future hybrid participation can reuse the role and classification model after a separate rollout decision.

Phase 06 stages a shared sitter directory/profile presentation for both classifications. Classification, verified badge, and official partner indicator read separate provider fields from the API; active partners sort first without checking a provider name. An organization profile can hold its own image, coverage, service descriptions, and provider-level ratings. These fields do not imply a price, bookable schedule, capacity, or completed production Pet Nanny record. The current SQL public eligibility predicate still requires an individual sitter listing and schedule, so organization publication and direct requests await the approved booking policy and a coordinated schema/API change.

Phase 06P.4 separates authorized provider workspace access from public listing eligibility. An approved, verified, active organization can edit its own private service catalog without becoming bookable; the public predicate still blocks an organization lacking the approved booking model. Each catalog save creates an immutable version, while legacy sitter booking price snapshots remain unchanged. The Admin role can read provider catalog data through an authorized API; provider edits cannot touch role, verification, partnership, or suspension fields.

Phase 07R.1 confirms that the provider-owned validated catalog version is effective on persistence, with no Admin pricing proposal or approval state. The same path serves independent and organization Pet Sitters. Public presentation and new estimates must read the effective valid version under the separate provider/service eligibility gates; in-progress bookings require customer review of material price changes, while submitted/confirmed snapshots stay fixed. Phase 07R.2 reviews gaps in additional-pet and species-specific rules and the current public omission of configured size-fee amounts before source changes. Admin pricing access remains read only; application review is unchanged. The authoritative policy is [service and pricing](../requirements/service-and-pricing.md).

The [Phase 07R.2 source audit](pricing-architecture-audit.md) found direct saves and latest-version reads. Migration `0025` adds affected-service IDs to immutable versions; ownership and time remain in the existing provider ID and database timestamp. No pricing proposal state or Admin pricing transition exists. Phase 07R.3 stores additional-pet policy without charging it; Phase 07R.4 and 08C stage public configured fee presentation and customer review of material in-progress price changes. Booking-specific quotation acceptance remains unresolved.

Phase 07R.3 adds a review-and-confirm step to the existing shared Pet Sitter Services editor. The existing owner-scoped API remains authoritative and inserts a validated version; no Admin pricing action is involved. A tri-state additional-pet policy is stored in service JSONB but is not charged until its calculation rule is approved. Exact multi-pet estimates are withheld when that policy is unknown or configured. Existing size-fee, add-on, duration, and fixed-rate estimator paths remain separate and retain their validation.

Phase 07R.4 reads the latest valid catalog for eligible public cards and service profiles. The owner estimate API remains the single calculator. A catalog-backed request uses a fresh preview and persisted estimate comparison for customer review, followed by server version and pet revalidation at booking submission. Compatible fixed whole-peso catalog rates replace stale legacy base rates in new booking details and schedule entries; older bookings and their snapshots are unchanged. Services not represented in the active catalog retain the legacy booking path. Organization requests and booking-specific quotation acceptance remain gated.

## Request boundary

Pet Owner → Petsy request → Pet Nanny provider account. Pet Nanny handles the staff choice outside Petsy. Petsy may track the request and provider response once release policy is approved, but it must not assign or display an internal worker as a Petsy provider. Current individual-sitter availability and occupancy logic cannot be assumed to express organization-wide availability or capacity. See [booking](../workflows/booking.md) and [open decisions](../planning/decision-log.md).

## Current-to-target gap

The deployed system still has pre-V2 account and provider data. Staged migrations and app/API changes introduce fixed roles, Admin oversight, and separate provider applications, but have not been deployed. Current migration `0014` supports interval-based booking occupancy for individual-sitter rules; it is not a Pet Nanny capacity design. Phase PS.2 adds public independent and organization sitter registration to the Phase 05 business path; both remain subject to Admin review and activation. See [data and migration](data-and-migration.md).
