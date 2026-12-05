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
| SYS-12 | Preserve the ability to admit future independent and organization providers through the same core role and provider model, subject to later policy and authorization. |

Security, privacy, mobile performance, and Android/iOS/web behavior must be validated in each implementation phase. No payment, payroll, roster, or employee-management capability is implied by these requirements.

The initial public signup scope and existing-email conflict rule are recorded in the [decision log](../planning/decision-log.md). The authoritative account and provider states remain in [provider statuses](provider-statuses.md).
