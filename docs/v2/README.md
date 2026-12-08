# Petsy V2 specification

**Status:** Approved V2 rules and Phases 02–08E are staged in code. PS.1–PS.6 add public sitter signup, pilot setup, shared Admin review, and listing integration. The 2026-12-07 business decision adds Admin-managed, account-independent business listings, imports existing profiles, disables business signup and inquiries, and retains reviews. Migration `0029`, the newly staged `0037` Pet Nanny payment profile data update, and live workflow verification remain outstanding. Local tests do not establish production readiness. The shared booking flow now supports organization date/time requests and versioned provider quotations; organization requests do not claim employee availability or reserve schedules before acceptance. Pet Nanny-specific rates, capacity, cancellation, and response timing remain open.

[Service and pricing](requirements/service-and-pricing.md) is the authoritative direct provider-pricing policy. [Acceptance](planning/acceptance.md) records verified versus blocked behavior; [progress](planning/progress.md) is the compact handoff.

## Read by task

| Need | Document |
| --- | --- |
| Approved scope and outcomes | [Business requirements](requirements/business-requirements.md) |
| Invariants and Pet Nanny boundary | [Business rules](requirements/business-rules.md) |
| Approved roles, statuses, transitions, and eligibility | [Provider statuses](requirements/provider-statuses.md) |
| Pet Nanny advertised catalog and open pricing rules | [Service and pricing](requirements/service-and-pricing.md) |
| Phase 08A–08B public design | [Public redesign brief](design/redesign-brief.md) |
| Functional and access requirements | [System requirements](requirements/system-requirements.md) |
| Target architecture | [System design](architecture/system-design.md) |
| Historical Phase 01 architecture baseline | [Existing system audit](architecture/existing-system-audit.md) |
| Verified Phase 07 booking dependencies | [Booking integration audit](architecture/booking-integration-audit.md) |
| Verified direct-pricing implementation and gaps | [Pricing architecture audit](architecture/pricing-architecture-audit.md) |
| Current-to-target data plan | [Data and migration](architecture/data-and-migration.md) |
| Provider and Admin flow | [Onboarding and Admin](workflows/onboarding-admin.md) |
| Pet Nanny request flow | [Booking](workflows/booking.md) |
| Approved decisions and open questions | [Decision log](planning/decision-log.md) |
| Phase order | [Roadmap](planning/roadmap.md) |
| Verification gates | [Acceptance](planning/acceptance.md) |
| Demonstration access and release gates | [Demonstration guide](planning/demo-guide.md) |
| Local Docker, Supabase, API, and Expo testing | [Local development guide](planning/local-development.md) |
| Ordered Supabase SQL Editor procedure | [Migration runbook](planning/supabase-migration-runbook.md) |
| Compact handoff | [Progress](planning/progress.md) |
| Next implementation brief | [First prompt](planning/first-prompt.md) |

## Interpretation

The approved decisions in [business rules](requirements/business-rules.md) govern the V2 target. [Decision log](planning/decision-log.md) separates those decisions from unresolved operating policy. The current behavior is described in [MVP direction](../mvp-direction.md), [project guidance](../../SKILLS.md), and [backend setup](../../backend/README.md); these are implementation references, not authorization to retain conflicting behavior in V2.

## Phase 00 audit

- `docs/v2/` and the requested business requirements, decision log, V2 architecture, V2 booking workflow, roadmap, acceptance, and progress documents did not exist before this phase.
- At Phase 00, root `README.md`, `SKILLS.md`, `docs/mvp-direction.md`, and `.claude/skills/building-petsy-mobile/` described the old three-workspace account, provider self-entry, and ordinary role switching. This is historical audit context, not current V2 authorization.
- Current `petsy_accounts.active_role` allows `owner | sitter | pet-business` and is nullable. It has no Admin role or permanent single-role guarantee. Current sitter profiles and publication are not gated by a separate Admin authorization decision.
- No existing document specified a Pet Nanny employee-account or assignment feature. This specification explicitly excludes it so later implementation cannot infer one.
- Root and backend setup text had stale migration counts. Older domain and architecture notes described one booking per sitter day; migration `0014_interval_booking_occupancy.sql` and current booking rules allow nonconflicting appointment intervals. Neither current rule settles Pet Nanny's future aggregate capacity policy.

Do not use this audit as a mandate to change source code in Phase 00.
