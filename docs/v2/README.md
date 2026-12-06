# Petsy V2 specification

**Status:** approved business direction; Phase 01 audit complete, Phases 02–06 and the limited Phase 07 shared booking integration are staged but not deployed. Phases 06P.1–06P.6 record Pet Nanny's advertised catalog and stage pet weights, provider catalog management, public presentation, and an explicit fixed-rate estimator. The shared Phase 07 path previews and freezes estimates for compatible independent-sitter requests; Pet Nanny organization requests remain unavailable. Pet Nanny's specific pricing and booking decisions remain open. Migrations 0015–0025 have not been applied. Public business registration is staged; public sitter registration remains closed under the approved launch policy.

Phase 07R.1 approves direct, validated Pet Sitter pricing changes without Admin pricing approval. [Service and pricing](requirements/service-and-pricing.md) is the authoritative policy; Phase 07R.2 audited the existing direct-save path and staged affected-service version metadata. Phase 07R.3 stages the shared review-and-confirm editor and stores additional-pet policy without charging it. Phase 07R.4 stages latest-version public pricing, in-progress customer review, and booking regression checks. Provider onboarding approval and Pet Nanny booking gates remain in force. All V2 migrations and live rollout verification remain outstanding.

Phase 08 applies that policy across UI subphases. Landing (08A), discovery/profile (08B), booking review (08C), the Pet Sitter (08D.1), Admin (08D.2), Pet Owner (08D.3), and Pet Business Owner (08D.4) workspaces, and shared UI consistency work (08E) are staged. The amendment and unresolved limits are recorded in the [roadmap](planning/roadmap.md) and [pricing specification](requirements/service-and-pricing.md).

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
| Verified current architecture and impact | [Existing system audit](architecture/existing-system-audit.md) |
| Verified Phase 07 booking dependencies | [Booking integration audit](architecture/booking-integration-audit.md) |
| Verified direct-pricing implementation and gaps | [Pricing architecture audit](architecture/pricing-architecture-audit.md) |
| Current-to-target data plan | [Data and migration](architecture/data-and-migration.md) |
| Provider and Admin flow | [Onboarding and Admin](workflows/onboarding-admin.md) |
| Pet Nanny request flow | [Booking](workflows/booking.md) |
| Approved decisions and open questions | [Decision log](planning/decision-log.md) |
| Phase order | [Roadmap](planning/roadmap.md) |
| Verification gates | [Acceptance](planning/acceptance.md) |
| Compact handoff | [Progress](planning/progress.md) |
| Next implementation brief | [First prompt](planning/first-prompt.md) |

## Interpretation

The approved decisions in [business rules](requirements/business-rules.md) govern the V2 target. [Decision log](planning/decision-log.md) separates those decisions from unresolved operating policy. The current behavior is described in [MVP direction](../mvp-direction.md), [project guidance](../../SKILLS.md), and [backend setup](../../backend/README.md); these are implementation references, not authorization to retain conflicting behavior in V2.

## Phase 00 audit

- `docs/v2/` and the requested business requirements, decision log, V2 architecture, V2 booking workflow, roadmap, acceptance, and progress documents did not exist before this phase.
- Root `README.md`, `SKILLS.md`, `docs/mvp-direction.md`, and `.claude/skills/building-petsy-mobile/` describe the current three-workspace account, provider self-entry, and ordinary role switching. Those are **current implementation facts** that conflict with the V2 target.
- Current `petsy_accounts.active_role` allows `owner | sitter | pet-business` and is nullable. It has no Admin role or permanent single-role guarantee. Current sitter profiles and publication are not gated by a separate Admin authorization decision.
- No existing document specified a Pet Nanny employee-account or assignment feature. This specification explicitly excludes it so later implementation cannot infer one.
- Root and backend setup text had stale migration counts. Older domain and architecture notes described one booking per sitter day; migration `0014_interval_booking_occupancy.sql` and current booking rules allow nonconflicting appointment intervals. Neither current rule settles Pet Nanny's future aggregate capacity policy.

Do not use this audit as a mandate to change source code in Phase 00.
