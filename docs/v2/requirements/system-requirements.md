# V2 system requirements

These are target requirements, not a statement of completed functionality. The [roadmap](../planning/roadmap.md) assigns implementation phases.

The exact role/status values, transitions, defaults, and activation conditions are defined once in [provider statuses](provider-statuses.md).

## Identity and access

| ID | Requirement |
| --- | --- |
| SYS-01 | Persist one non-null account role for each authenticated V2 account; enforce it at the API and data boundary. Do not treat a client-selected workspace as authorization. |
| SYS-02 | Permit unauthenticated read access to public, authorized provider listings and profiles while withholding private account, customer, and booking data. |
| SYS-03 | Remove self-service role acquisition and ordinary role switching from app and API paths. Define a controlled, audited correction process for legacy or exceptional accounts. |
| SYS-04 | Restrict Admin operations to Admin accounts with server-side checks. Record actor, target, decision, and time for consequential provider decisions. |

## Providers

| ID | Requirement |
| --- | --- |
| SYS-05 | Provide separate Pet Sitter and Pet Business Owner onboarding workflows, each with an explicit completion state and authorization review. |
| SYS-06 | Deny operational provider dashboard access and public publication until both required onboarding and authorization succeed. Recheck the gate server-side for provider writes and public reads. |
| SYS-07 | Model Pet Sitter classification independently from verification, partnership, and operational authorization. Support `independent` and `organization` classifications without adding roles. |
| SYS-08 | Represent Pet Nanny as one organization Pet Sitter account with one public provider profile and partner status. Do not create worker account/profile or assignment entities for this partnership. |

## Requests and extensibility

| ID | Requirement |
| --- | --- |
| SYS-09 | Let a Pet Owner send a sitting request to Pet Nanny as the provider; persist the provider as the booking counterparty and expose the request to its authorized account. |
| SYS-10 | Keep individual sitter selection and assignment outside Petsy. Customer and Admin views must not imply that Petsy selected a Pet Nanny employee. |
| SYS-11 | Keep booking policy configurable or deferred where pricing, aggregate availability, capacity, and cancellation decisions are still open. Do not silently reuse an individual-sitter rule as an organization rule. |
| SYS-12 | Permit public independent and organization Pet Sitter registration through one role and shared onboarding flow. Require explicit classification and keep Admin approval, verification, and activation separate from account creation. |

Security, privacy, mobile performance, and Android/iOS/web behavior must be validated in each implementation phase. Petsy may display Pet Nanny's manual payment instructions only to the owner of a booking after approval of its latest quotation; it does not process payments or verify proofs. No payroll, roster, or employee-management capability is implied.

## Service and pricing milestone

| ID | Requirement |
| --- | --- |
| SYS-13 | Preserve the Pet Nanny advertised service catalog, price form, add-ons, Daet-only taxi limit, and dog weight chart as supplied; distinguish advertised figures from calculated estimates and accepted prices. See [service and pricing](service-and-pricing.md). |
| SYS-14 | Provide an owner-scoped backend rate estimator only for publicly eligible providers with active, fully configured fixed rates and explicit billable quantities. Return distinct quote, incomplete, and invalid states without a total; preserve calculable snapshots separately from accepted booking prices. See [service and pricing](service-and-pricing.md). |
| SYS-15 | Keep provider-specific service and rate configuration separate from the shared marketplace model. Use the approved narrow fixed-rate estimator and submitted snapshots; defer Pet Nanny-specific calculation and accepted-price revision rules until their billing and quotation decisions are approved. |
| SYS-16 | Preserve existing pet profiles and booking history when adding weight. An existing pet without weight remains editable; a request that explicitly depends on weight must obtain a valid weight before submission and offer a path to update it. |
| SYS-17 | Present only active catalog services for a publicly eligible provider. Show advertised price methods and applicable restrictions without promising a final charge. Link a service card to the compatible independent-sitter booking flow only when the server confirms the catalog service, legacy unit, and current estimate; keep organization booking gated by approved policy. |
| SYS-18 | Record a positive finite decimal pet weight in kilograms or an explicit unknown value without blocking unrelated owner use. Apply the approved continuous dog bands only through an applicable provider-specific size policy; never infer weight from breed or apply dog rules to other species by default. |
| SYS-19 | Let authorized operational Pet Sitters of both classifications directly save validated pricing only for their own versioned service catalog, without Admin pricing approval. Keep catalog activation distinct from public listing and new-booking eligibility; preserve historical booking prices. See [service and pricing](service-and-pricing.md). |
| SYS-20 | Show the currently effective valid advertised price on eligible public landing, discovery, and provider views, and use it for new estimates. Revalidate material changes during booking preparation for customer review; never silently rewrite submitted or confirmed price snapshots. See [service and pricing](service-and-pricing.md) for Phase 08 UI limits. |

The initial public signup scope and existing-email conflict rule are recorded in the [decision log](../planning/decision-log.md). The authoritative account and provider states remain in [provider statuses](provider-statuses.md).
