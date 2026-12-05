# V2 acceptance criteria

These criteria are verification targets. Only Phase 00 may be marked complete by this documentation work; later criteria require implementation and executed tests.

## Phase 00 — documentation

- [x] All files linked from the [V2 index](../README.md) exist and local links resolve.
- [x] Approved decisions D-01 through D-17 are represented without treating open decisions O-01 through O-09 as approved.
- [x] Pet Nanny is one organization-classified Pet Sitter account and one public profile; no employee account, public worker profile, roster, or assignment system is required.
- [x] Root README distinguishes current app behavior from V2 target and retains usable setup/check instructions.
- [x] Agent guidance points to the V2 index, preserves current implementation context, and requires phase-scoped work.
- [x] Only documentation files changed; lint and typecheck were actually run and their results recorded in [progress](progress.md).

## Phase 01 — foundations

- [ ] Each authenticated V2 account has one server-enforced role; visitors browse authorized public profiles without a role.
- [ ] Self-service role acquisition and ordinary switching are unavailable in UI and API; existing accounts are reconciled without silent data loss.
- [ ] Incomplete or unauthorized providers cannot enter operational dashboards, mutate operational data, or appear publicly.

## Phase 02 — Admin

- [ ] Admin role is dedicated and controlled; non-Admins cannot perform Admin operations.
- [ ] Provider decisions record actor, target, outcome, and time; authorization revocation closes dashboard and publication access.

## Phase 03 — onboarding

- [ ] Pet Sitter and Pet Business Owner complete distinct onboarding paths and pass authorization before operation/publication.
- [ ] Sitter classification, verification, partnership, and authorization can vary independently without changing account role.

## Phase 04 — Pet Nanny

- [ ] One Pet Nanny Pet Sitter account has one public organization profile and receives owner requests directly.
- [ ] No Pet Nanny worker account, public worker profile, roster, or automatic assignment exists in Petsy.
- [ ] Pricing, aggregate availability, capacity, cancellation, and partner response are approved, documented, and tested before release.

## Later — hybrid expansion

- [ ] Independent sitter onboarding is launched only after O-05 is decided and its own acceptance criteria are added.
