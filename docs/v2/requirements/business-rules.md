# V2 business rules

**Normative target.** These rules reflect approved decisions. Detailed values and procedures that have not been approved remain in [decision log](../planning/decision-log.md).

Use [provider statuses](provider-statuses.md) for the approved role names, status values, transitions, defaults, and eligibility rule.

| ID | Rule |
| --- | --- |
| RULE-01 | An authenticated account has exactly one account role. A visitor has no account role. Account role is not an active workspace selector. |
| RULE-02 | There is no ordinary role switch or self-service role acquisition. An account cannot act as an owner, sitter, business owner, and Admin by changing UI state. |
| RULE-03 | Public browsing of eligible provider listings and profiles remains available without sign-in. A protected action prompts authentication and must preserve the selected provider. |
| RULE-04 | Pet Sitter and Pet Business Owner onboarding are separate role-specific processes. Provider dashboard access and public listing require both completed required onboarding and authorization. A saved draft or submitted application does not satisfy either gate. |
| RULE-05 | Admin is a dedicated, controlled role. Admin capabilities require server-side authorization and auditable decisions; an Admin account is not an ordinary provider or owner account. |
| RULE-06 | A Pet Sitter provider is classified as either `independent` or `organization`. Pet Nanny is `organization` under the Pet Sitter role, not a fifth account role or a Pet Business Owner merely because it is a company. |
| RULE-07 | Provider classification, verification status, and partnership status are stored and evaluated independently. Authorization to operate is also a separate gate; partnership or verification alone cannot publish a provider. |
| RULE-08 | Pet Nanny has one Petsy account and one public Pet Sitter provider profile. Its individual sitters are neither Petsy employee accounts nor public provider profiles within the partnership model. |
| RULE-09 | A Pet Owner requests care from Pet Nanny's provider account. Pet Nanny performs individual sitter selection and assignment externally. Petsy does not store or automate Pet Nanny workforce rosters, employee assignment, or an employee-facing workflow. |
| RULE-10 | The hybrid architecture admits independent sitters and organization providers through one Pet Sitter account path. Public registration is open; provider operations and listings still require review and activation. |
| RULE-11 | Represent Pet Nanny's advertised catalog and dog size chart as supplied, without inventing exact rates, surcharges, or booking calculations. Dog size cannot rely on breed alone; dog-specific charges cannot automatically apply to other species. See [service and pricing](service-and-pricing.md). |
| RULE-12 | Authorized independent and organization Pet Sitters directly manage validated pricing for their own services. A persisted valid change takes effect without Admin pricing approval; provider onboarding and public eligibility remain separate gates. Preserve prior catalog versions and booking price snapshots. See [service and pricing](service-and-pricing.md). |
| RULE-13 | Independent and organization Pet Sitters may register publicly through the same `pet_sitter` path and select classification during onboarding. Pet Nanny follows the organization path. Registration grants neither approval nor operational access; Admin review and activation remain required. |
| RULE-14 | An activated, verified, launch-eligible organization may appear as one public Pet Sitter listing with its active service catalog. Public visibility does not enable booking; organization requests and aggregate availability remain gated until the approved booking policy is implemented. Independent sitter bookings retain the existing provider and schedule checks. |

These rules do not choose final Pet Nanny billing, aggregate availability, booking capacity, cancellation terms, or the detailed partner response process. See [booking workflow](../workflows/booking.md).
