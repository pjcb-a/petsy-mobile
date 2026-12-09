# V2 acceptance criteria

These criteria are verification targets. A staged migration is not a deployed feature; mark behavior complete only after implementation and executed tests.

## Phase 00 — documentation

- [x] All files linked from the [V2 index](../README.md) exist and local links resolve.
- [x] Approved decisions D-01 through D-17 are represented without treating open decisions O-01 through O-09 as approved.
- [x] Pet Nanny is one organization-classified Pet Sitter account and one public profile; no employee account, public worker profile, roster, or assignment system is required.
- [x] Root README distinguishes current app behavior from V2 target and retains usable setup/check instructions.
- [x] Agent guidance points to the V2 index, preserves current implementation context, and requires phase-scoped work.
- [x] Only documentation files changed; lint and typecheck were actually run and their results recorded in [progress](progress.md).

## Phase 01 — architecture audit

- [x] Current role lifecycle, provider assumptions, booking references, and persistence boundaries are recorded with source references in the [audit](../architecture/existing-system-audit.md).

## Phase 02 — data model foundations

- [x] Canonical account roles, sitter classification, and independent application/verification/partnership/operational values are defined in the [status specification](../requirements/provider-statuses.md).
- [x] Read-only live inventory identifies multi-profile accounts and associated records without changing them.
- [x] Reviewable migrations preserve legacy relationships, hold ambiguous accounts for resolution, and add provider application, review, status, and audit structures.
- [x] Model tests check approved state values, transition predicates, and provider eligibility inputs.
- [ ] Apply migrations only with coordinated V2 account APIs, authorization, and image storage policy updates; verify actual records after application.
- [x] Define separate model-only development fixtures for owner, sitter, business, Admin, and Pet Nanny, plus provider status scenarios; do not seed credentials or real accounts.
- [ ] Verify new-account role assignment and restricted provisioning through trusted endpoints in the foundation phase.

## Phase 03 — authentication and access

- [x] API workspace routes use the persisted canonical role; visitor reads remain public and unresolved accounts are denied protected access in mocked route tests.
- [x] The role mutation API rejects ordinary writes; app role/navigation state loads from `/v1/me`, and self-service workspace controls are removed.
- [x] Provider operation routes and public reads consult the centralized eligibility predicate; pending providers may read their own setup/profile only.
- [x] Admin access uses a dedicated role guard and a server-only provisioning script; no public Admin registration route exists.
- [ ] Apply migrations 0015–0018 and verify live sign-up, session restoration, Storage policies, direct URL access, cross-account denial, and provider gating against Supabase/PostgreSQL.

## Phase 04 — Admin

- [x] Staged Admin API actions use the dedicated role guard; mocked tests deny non-Admin review actions.
- [x] Application review and provider status changes write append-only actor, target, action, reason, and time records in one transaction.
- [x] The Admin workspace shows query-derived summary counts, application details, separate sitter/business management, read-only account oversight, activity, and a review queue.
- [x] The Admin action service checks approved transitions; approval leaves verification, operation, and launch designation separate.
- [ ] Apply migrations 0015–0019 with the matching API/mobile release, then verify real Admin authorization, SQL constraints/audit, responsive navigation, applicant notifications, public eligibility, and existing bookings against Supabase/PostgreSQL.

## Phase 05 — onboarding

- [x] Historically, customer and business registration assigned one role; public sitter signup was closed. PS.1 supersedes that launch restriction.
- [x] A trusted Pet Sitter provisioning script creates an unpublished classified profile and draft application; provider identity, review, verification, partnership, and activation remain separate.
- [x] Staged applicant routes support draft creation, organization or business profile setup, submission, correction edits, and status/feedback reads. API role gates deny owner access and lock profiles during review.
- [x] Existing-email signup conflict is handled without adding a second role; pending providers are routed to the application rather than operational screens.
- [ ] Apply migrations 0015–0020 with the matching API/mobile release and verify real signup, confirmation, duplicate-email behavior, Admin review, notification delivery, cross-role access, public listing eligibility, and session restoration against Supabase and devices.
- [ ] Verify Pet Nanny organization listing and direct booking after O-01–O-04 and O-08 are approved and implemented.

## Phase 06 — provider classification and presentation

- [x] Staged sitter API returns classification, verification, and partnership as separate fields; active partner presentation uses status data rather than a provider name.
- [x] Staged shared directory cards and profile distinguish organization and independent fields, show verified/partner indicators only from their respective statuses, and retain provider-level rating lookup.
- [x] Staged organization applicant profile supports coverage, image, and service descriptions without employee records or fabricated prices and schedules.
- [x] The existing individual-sitter booking form and availability editor do not accept an organization profile as an individual sitter.
- [ ] Approve O-01–O-04 and O-08, then implement and test one publicly eligible Pet Nanny listing and direct owner requests under that policy.
- [ ] Provision the real Pet Nanny account and approved image/details through trusted review; verify one account/profile, Admin oversight, public discovery, and bookings against the deployed backend.

## Phase 06P.1 — service and pricing requirements

- [x] One [service and pricing specification](../requirements/service-and-pricing.md) records the supplied advertised catalog, add-ons, geographic taxi limit, and source-stated dog size chart without supplying missing rates.
- [x] Continuous kilogram boundaries are approved. Provider pricing ownership is approved in Phase 07R.1; ambiguous Pet Nanny per-pet/per-visit/hour wording and exact range, surcharge, quote, and add-on rules remain open.
- [x] The index, business/system requirements, data plan, booking workflow, decision log, roadmap, and progress tracker reference the authoritative specification without duplicating its tables.
- [x] Verify the transcription against the three user-attached Pet Nanny images. This documentation milestone makes no source, schema, migration, or production catalog changes.

## Phase 06P.2 — pet profile weight integration

- [x] Existing pet creation/editing accepts optional positive finite integer or decimal kilograms and records weight changes without inventing a default for older pets.
- [x] The reusable classifier uses only a supplied provider-specific species/band policy; approved dog boundaries are tested, and missing policy, unknown weight, and cats do not yield a dog size.
- [x] Owner API validation rejects invalid weight values, keeps resource ownership checks, and preserves existing booking details and unchanged pet row IDs during normal profile edits.
- [ ] Exercise create/edit and legacy pet display on Android, iOS, and web with the coordinated backend release. Phase 07 must provide the missing-weight edit path for bookings whose approved price depends on weight.

## Phase 06P.3 — service and pricing data models

- [x] Validate provider-owned, versioned catalog data with integer centavos, fixed/starting/range/quotation advertisements, distinct duration/billing dimensions, service-specific add-ons, and non-overlapping weight bands.
- [x] Preserve mock Pet Nanny catalog figures without activating services, inventing fees or service/add-on applicability, or rewriting existing booking snapshots.
- [ ] Apply and integration-test migration 0021 with the coordinated deployment; validate future privileged catalog writes against the backend schema.
- [ ] Resolve O-01 before Pet Nanny-specific charge rules, accepted-price persistence, or historical price migration. The separately approved Phase 06P.6 generic estimator is limited to explicit unambiguous fixed rates and quantities.

## Phase 06P.4 — provider service and pricing management

- [x] Operational Pet Sitters can manage only their own versioned catalog through the existing workspace; pending, other-role, and unrelated accounts cannot use the API.
- [x] Services support names, descriptions, private service images, pet types, durations, advertised price methods, billing bases, service status, dog size fees, and add-on applicability with server validation.
- [x] Approved dog bands are fixed for provider editing; invalid price ranges, image ownership, unsupported service links, and incomplete active offerings are rejected.
- [x] Provider workspace access is separate from public listing and booking eligibility; catalog changes do not alter existing bookings or publish final charges.
- [ ] Apply migrations 0021–0022 with the coordinated API/mobile rollout and verify storage, provider saves, Admin reads, and cross-account denial on staging devices and PostgreSQL.

## Phase 06P.5 — public provider catalog presentation

- [x] Public catalog API reads the latest version only for providers passing server-side public eligibility; inactive services and unlinked or inactive extras are withheld.
- [x] Shared provider profile labels advertised fixed, starting, range, and quotation prices; shows applicable pet types, duration options, restrictions, active add-ons, and provider-specific dog kilogram bands.
- [x] The staged public API withholds internal charge bases; Phase 07R.4 also exposes configured surcharge amounts and their billing bases. Private service images gain read access only for active eligible catalog services.
- [x] Independent-sitter card entry preserves the selected service through authentication and rechecks its catalog ID, compatible legacy unit, current estimate, and effective catalog rate on submission. Organization requests remain unavailable pending O-01–O-04/O-08.
- [ ] Apply migrations 0015–0023 with matching API/mobile releases and verify real public image access, eligible/ineligible visibility, signup return intent, booking selection, and cross-account authorization on staging devices and PostgreSQL.

## Phase 06P.6 — narrow pricing estimator

- [x] Backend estimates use only active, authorized catalogs with explicit fixed rates, matching billing units, supported pets and durations, and explicit date/visit/hour quantities; quote, incomplete, and invalid cases have no total.
- [x] Provider-specific dog bands classify each pet separately; missing weights and unconfigured fees are not treated as zero, while explicitly configured zero remains valid.
- [x] Service, size, and selected add-on quantities are calculated independently in integer centavos; fractional centavos are rejected and overtime is never included without explicit selection.
- [x] Authenticated owner API reads only owned pets, rejects client totals, and stores calculable snapshots under the owner without changing existing bookings or historical prices.
- [ ] Apply migration 0024 with the matching backend and verify PostgreSQL append-only enforcement, owner isolation, provider eligibility, and real estimates on staging. No booking acceptance or payment integration is approved.

## Phase 07 — Pet Nanny release flow

- [x] Shared compatible independent-sitter catalog path previews server-calculated fixed rates from owned pets, selected dates, supported durations, and eligible fixed add-ons; incomplete or quotation results show no definitive total.
- [x] Submission rechecks the catalog, pet IDs and weights, dates, and quantities; a fresh estimate snapshot is preserved with the existing parent booking while schedule entries retain their legacy semantics.
- [x] Owner and provider can review the submitted breakdown; organization request actions remain unavailable under the approved interim direction.
- [ ] Verify the shared request and snapshot flow on staging after migrations 0015–0024 are applied with the matching backend/mobile release.
- [ ] One Pet Nanny Pet Sitter account has one public organization profile and receives owner requests directly.
- [ ] No Pet Nanny worker account, public worker profile, roster, or automatic assignment exists in Petsy.
- [ ] Pricing, aggregate availability, capacity, cancellation, and partner response are approved, documented, and tested before release.

### Pet Nanny manual payment information amendment (2026-12-08)

- [x] The existing Pet Nanny - Bicol organization profile stores the supplied BDO, GCash, deposit, and first Meet & Greet day balance instructions; migration 0037 targets that profile and preserves operational/public status.
- [x] The owner booking status and receipt surfaces request payment information only after the latest quote is approved; the status page opens a pop-up immediately after explicit owner approval and retains the inline details. Copy actions copy the account and phone numbers.
- [x] Public sitter responses omit payment details; the booking endpoint scopes disclosure to the booking owner and approved latest quote. Payments and proof review remain outside Petsy.
- [ ] Apply migration 0037 after migrations 0001–0036 and verify the exact profile match, API authorization, latest-quote gating, and device copy behavior on staging. Pet Nanny booking requests remain gated by other open O-01–O-04/O-08 decisions.

## Phase 07R — direct provider pricing

- [x] 07R.1: The [pricing specification](../requirements/service-and-pricing.md) records direct, own-service pricing control for both Pet Sitter classifications, valid-on-persistence effect, no Admin pricing approval, separate provider onboarding approval, and frozen booking prices. Conflicting V2 wording is reconciled; source code remains unchanged.
- [x] 07R.2: [Audit](../architecture/pricing-architecture-audit.md) catalog, public API, estimator, and booking handoff. No pricing-approval implementation exists; direct provider saves retain validation and immutable versions. Stage affected-service metadata without changing booking snapshots or provider application review. Record additional-pet/species, fee visibility, and customer-review gaps for 07R.3–07R.4.
- [ ] Apply migration 0025 with the matching backend after earlier V2 migrations and verify affected-service metadata, existing versions, direct provider writes, and denial on a staging database.
- [x] 07R.3: Staged shared independent/organization Services editing with provider review and confirmation before direct save; server ownership and catalog validation, Admin read-only oversight, and immutable version history remain. Additional-pet policy distinguishes unknown, explicit non-applicability, and configured values without automatic charging.
- [ ] Verify the 07R.3 review UI and direct saves on Android, iOS, and web against a migrated staging backend; check suspended and cross-account denial with real sessions.
- [x] 07R.4: Eligible public cards and profiles use the latest valid catalog; catalog-backed new estimates use that version and material in-progress changes require customer review. The backend rejects stale or bypassed catalog submissions, preserves recorded snapshots, and retains provider authorization and Admin onboarding review. Organization requests remain gated by O-01–O-04/O-08.
- [ ] Verify the 07R.4 customer review UI, public pricing, current booking amounts, Admin oversight, and historical snapshots on devices against a migrated staging backend.

## Phase 08 — direct pricing UI amendment

- [x] 08A: `/about` presents pet sitting and business discovery, Pet Owner registration, an official-logo Pet Nanny introduction, four customer steps, provider onboarding, and a footer. Partner badges and live service prices depend on an eligible provider profile and effective catalog; otherwise the supplied service list is explicitly a preview without rates or booking actions. The former public sitter restriction is superseded by PS.1; organization booking requests remain unavailable.
- [ ] 08A: Verify the landing rate on Android, iOS, and web against a migrated backend after a provider pricing change.
- [x] 08B: Shared discovery reads the eligible public directory, uses data-driven service search/filtering, features the configured eligible Pet Nanny partner, and shows authorized indicators, actual aggregate ratings, service names, and latest advertised rate.
- [x] 08B: Shared profiles show optional validated external links, provider details, a single selectable service list with pricing conditions and linked extras, provider dog size guide, one booking action after the guide, and actual completed-booking reviews without customer identity. Unapproved organization requests remain unavailable.
- [ ] 08B: Verify responsive Android, iOS, and web layouts, external link behavior, and live provider prices/reviews against a migrated staging backend.
- [x] 08C: The existing form presents provider/service, pets, schedule/duration, add-ons, and final pricing review in order. Selected pets show saved kilograms and only applicable provider size bands; missing required weight links to pet editing. Server estimate lines itemize base, size, duration, and add-on charges; a configured additional-pet policy is displayed without charging it. The pre-submit fresh-price review and immutable submitted snapshot path remain in place.
- [ ] 08C: Verify the revised form, changed-price acknowledgement, completed requests, historical receipts, and responsive layouts on Android, iOS, and web against a migrated staging backend.
- [x] 08D.1: The Pet Sitter dashboard derives request/upcoming/history summaries from owned bookings; the inbox separates those records while retaining existing decisions. Active approved organizations can update their own profile, image, website, and Facebook links without changing the terminal application snapshot. The existing direct own-catalog pricing editor and independent availability editor remain.
- [x] 08D.2: Admin overview derives sitter booking totals from returned provider rows; applications and providers have search/status filters, decisions and provider status actions require confirmation, and the existing Admin catalog API is exposed read only. Provider application approval, verification, partnership, launch designation, account oversight, and audit history remain separate.
- [x] 08D.3: Pet Owner Home retains Sitters and Stores entry points and summarizes owned requests; Bookings shows selected pets, requested times, and recorded estimate or quotation labels. The existing pet form keeps optional positive kilogram weight, care details, image, and owner-scoped persistence.
- [x] 08D.4: Pet Business Home derives service and review counts from saved records, shows the notification-backed inquiry count only when ready, and links to existing inquiry, profile/service, and eligible public profile views. Profile copy does not promise publication before approval.
- [ ] 08D: Verify responsive Pet Sitter and Admin flows, image/profile persistence, booking history, direct pricing saves, availability, and status actions against a migrated staging backend and actual provider/Admin sessions.
- [ ] 08D.3–08D.4 (historical): Verify owner profile edits, booking details, and responsive layouts on Android, iOS, and web against a migrated staging backend. Business profile editing and inquiries are superseded by the Admin-managed listing decision below.
- [x] 08E: Existing role navigation remains data-driven on public pages; owner business inquiries retain the owner tab bar. Admin filters reset on section change without a render effect. Shared primary buttons, tabs, chips, and pricing basis options expose keyboard focus; the sign-in modal respects safe areas; pricing snapshot rows wrap into readable label, amount, and quantity lines. No obsolete pricing approval or role-switch action was found in the targeted UI search.
- [ ] 08E: Verify narrow and desktop layouts, modal keyboard behavior, focus visibility, and all role workspaces on Android, iOS, and web with a migrated backend and representative accounts.

## Phase 09 — regression, integrity, and demonstration

- [x] 09A: Existing mocked backend regression suite passes for roles, applications, provider/catalog pricing, pet weights, booking schedules and statuses, reviews, and notifications (53/53); frontend navigation/weight tests pass (4/4). No reproducible functional defect was found in these suites.
- [ ] 09A: Exercise registration, login/logout, session restoration, full booking and pricing review, external links, and responsive role layouts with real accounts on Android, iOS, and web after V2 migration.
- [x] 09B: Focused mocked API checks pass for role isolation, Admin review, provider-owned catalog versions, owner-scoped pet estimates, booking access, and recorded pricing integrity (5/5).
- [ ] 09B: Verify PostgreSQL/RLS and Storage policies, migration preservation, production Auth behavior, suspension, and immutable pricing snapshots against a migrated staging project. Mocked tests alone do not prove production security.
- [x] 09C: Backend build/typecheck, frontend typecheck and Expo lint, and Expo static web export complete locally. Export includes 43 routes and the supplied Pet Nanny logo asset. Model-only fixtures include distinct approved independent sitter and business states. The [demonstration guide](demo-guide.md) documents controlled account setup and known gates.
- [ ] 09C: Apply migrations 0015–0026 in order with a matching API/mobile release; verify live `/health`, Auth email flows, Storage, role accounts, Pet Nanny profile/catalog, routes, links, and device layouts. No V2 account or production provider record has been provisioned.
- [x] 09D: Reconcile staged versus target wording, preserve historical audit context, document the ordered SQL Editor procedure, and review the account-resolution route and debug search before cleanup. No unused route or debugging statement was confirmed for removal.
- [x] 09D: Final local validation passed: backend suite 53/53, frontend focused tests 4/4, backend/frontend typechecks, Expo lint, backend build, and 43-route static web export. No end-to-end harness was found in the repository.
- [ ] 09D release gate: Complete the [migration runbook](supabase-migration-runbook.md), live Auth/RLS/Storage and device checks, controlled demo identities, and O-01–O-04/O-08 Pet Nanny policy before claiming production readiness.

## PS.1–PS.2 — Public Pet Sitter registration

- [x] PS.1: approve public independent and organization Pet Sitter signup while preserving single-role identities, Admin review, and activation gates.
- [x] PS.2 staged code: the shared signup form requires classification, the Auth insertion migration assigns one `pet_sitter` role and creates an unpublished classified profile, and the existing application flow handles onboarding. No Pet Nanny-specific registration or public Admin signup is added.
- [ ] PS.2 live gate: apply `0026` after `0025` with the matching frontend, then verify new and duplicate-email signup, email confirmation, both classifications, application/status redirects, Admin review, blocked operations, and mobile/web layout against migrated Supabase.

## PS.3–PS.4 — Pilot sitter setup and shared review

- [x] Independent and organization applicants retain one Pet Sitter role and can save basic profile drafts without document uploads.
- [x] Independent application approval does not permit operational activation without a complete service listing and availability.
- [x] Both classifications use the existing Admin review queue, correction process, status actions, audit, and notifications.
- [x] Admin verification of a submitted independent or organization Pet Sitter grants workspace access as an additional path; application approval and public visibility remain separate.
- [ ] Apply migration `0033` after `0032`; verify verified-submitted access, approved-application access, draft/changes-requested/rejected denial, both classifications, and status audit against migrated Supabase.
- [ ] Verify drafts, submission, review, activation, and access gates with real migrated Supabase accounts on mobile and web.

## PS.5–PS.6 — Workspace, public listing, and regression

- [x] Activated sitters of both classifications use the existing workspace authorization; organization profile and catalog management remain provider-owned.
- [x] Migration `0027` separates organization public listing and image visibility from booking eligibility. Public discovery, catalog, and reviews use listing eligibility; new requests remain independent-only until organization policy is approved.
- [x] Provider entry and recruitment offer public sitter registration and existing-account sign-in without invitation-only messaging.
- [ ] Apply migration `0027` after `0026`; verify live signup, email confirmation, both setup forms, Admin review, activation, public images/catalog, independent booking, and denied organization booking with real accounts on web and devices.

## Admin-managed business listings — decision 2026-12-07

- [x] Admin's business section creates account-independent public listings using the existing business profile form; each creation is attributed to Admin.
- [x] Migration `0029` imports existing business profiles and preserves their IDs and review history. Admin can only switch listing visibility between public and hidden; changes are audited.
- [x] Public Pet Business Owner registration, legacy business profile writes, and customer inquiry/inbox actions are disabled. Public business profiles and existing customer reviews remain available; legacy account records are retained.
- [ ] Apply migration `0029` after `0028`; verify profile import, image access, Admin creation/visibility, public discovery/reviews, and inquiry denial against a migrated staging backend.
- [ ] Verify Admin creation and visibility states, public read-only business details, and retained review flow on Android, iOS, and web with real accounts.

## Shared quotation charges and discounts — RULE-19

- [x] Sitter quotation editing supports charges and a discount in the same quote, lists charges before the discount, and supports flat or percentage discounts.
- [x] Percentage discounts use the pre-discount charge subtotal, are rounded to the nearest centavo, and are validated by the server; owners see the rate and final discount amount on quote review and accepted receipts.
- [ ] Verify revised quotations, discount review, approval, and accepted receipts on Android, iOS, and web against a migrated staging backend.
