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

## Next — Admin

- [ ] Admin role is dedicated and controlled; non-Admins cannot perform Admin operations.
- [ ] Provider decisions record actor, target, outcome, and time; authorization revocation closes dashboard and publication access.

## Later — onboarding

- [ ] Pet Sitter and Pet Business Owner complete distinct onboarding paths and pass authorization before operation/publication.
- [ ] Sitter classification, verification, partnership, and authorization can vary independently without changing account role.

## Later — Pet Nanny

- [ ] One Pet Nanny Pet Sitter account has one public organization profile and receives owner requests directly.
- [ ] No Pet Nanny worker account, public worker profile, roster, or automatic assignment exists in Petsy.
- [ ] Pricing, aggregate availability, capacity, cancellation, and partner response are approved, documented, and tested before release.

## Later — hybrid expansion

- [ ] Independent sitter onboarding is launched only after O-05 is decided and its own acceptance criteria are added.
