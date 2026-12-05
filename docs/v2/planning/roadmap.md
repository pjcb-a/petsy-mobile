# V2 implementation roadmap

This is dependency order, not a claim that a phase is implemented. [Acceptance](acceptance.md) defines phase gates; [progress](progress.md) records current status.

| Phase | Scope and exit |
| --- | --- |
| 00 — Specification | Audit current documentation; record approved rules, Pet Nanny boundary, open decisions, and migration risks. Documentation only. |
| 01 — Architecture audit | Trace current identity, provider, booking, and persistence dependencies without changing behavior. |
| 02 — Data model foundations | Inventory existing multi-workspace data; decide migration and initial role-provisioning policies (O-07, O-09); introduce safe account/provider/application model migrations without discarding records. Do not execute unresolved migrations. |
| 03 — Authentication and access | Enforce the assigned role in app navigation and API, deny role-switch paths, retain visitor reads, and gate provider operations/publication. Stage trusted Admin provisioning and coordinated Storage policies; do not build Admin review or provider registration UI. |
| 04 — Admin | **Highest-priority new feature after foundations.** Stage dedicated Admin access, provider review/authorization controls, and auditable decisions with negative access tests. Live rollout awaits migrations and integrated verification. |
| 05 — Provider onboarding | Stage public business registration, closed public sitter registration, trusted Pet Nanny sitter provisioning, separate provider application/status paths, correction edits, and pending-provider restrictions. Keep publication behind all authorization and launch gates. |
| 06 — Provider classification and presentation | Stage organization-aware sitter data, shared classification/verification/partner indicators, featured discovery, provider profile and workspace compatibility. Complete organization listing and direct requests only after O-01–O-04 and O-08 are approved; retain the publication gate meanwhile. |
| 06P.1 — Service and pricing requirements | Record the supplied Pet Nanny catalog and dog size chart; propose continuous weight bands and reusable pricing capabilities; leave exact billing, surcharges, and estimates open. Documentation only. |
| 06P.2 — Pet profile weight integration | Add optional measured kilogram weight to existing owner pet profiles, validate it in app/API, record its update time, and provide a reusable provider-specific size classifier. Keep pricing and booking UI unchanged. |
| 06P.3 — Service and pricing implementation | After O-01 approval, implement reusable provider catalog/pricing data, calculations, estimates, and historical price preservation with targeted tests and a safe migration plan. Do not invent rates. |
| 07 — Pet Nanny release flow | Provision one organization Pet Sitter account/profile and direct owner requests to it. Resolve O-01 through O-04 and O-08 before committing partner booking behavior. Do not build employee accounts or assignment. |
| Later — Hybrid expansion | Decide O-05 and admit additional independent/organization providers under the same core model when approved. |

Cross-platform regression, access-control testing, data migration verification, and live service checks belong at each implementation milestone. Phase 00 changes no application behavior.
