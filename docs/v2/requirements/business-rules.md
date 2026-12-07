# V2 business rules

**Normative target.** These rules reflect approved decisions. Detailed values and procedures that have not been approved remain in [decision log](../planning/decision-log.md).

Use [provider statuses](provider-statuses.md) for the approved role names, status values, transitions, defaults, and eligibility rule.

| ID | Rule |
| --- | --- |
| RULE-01 | An authenticated account has exactly one account role. A visitor has no account role. Account role is not an active workspace selector. |
| RULE-02 | There is no ordinary role switch or self-service role acquisition. An account cannot act as an owner, sitter, business owner, and Admin by changing UI state. |
| RULE-03 | Public browsing of eligible provider listings and business profiles remains available without sign-in. Supported protected actions prompt authentication and preserve the selected provider. Business listings have no inquiry action; customer reviews remain available. |
| RULE-04 | Pet Sitter onboarding is a role-specific process. For Pet Sitters, Admin application approval grants workspace access; an independent Admin visibility decision controls public listing and new booking access. Business listings are created by Admin from the business profile form, imported from existing profiles, and managed only through public visibility. Public Pet Business Owner registration, legacy business profile writes, and customer inquiries are disabled; existing business accounts cannot manage listings or inquiry history. |
| RULE-05 | Admin is a dedicated, controlled role. Admin capabilities require server-side authorization and auditable decisions; an Admin account is not an ordinary provider or owner account. |
| RULE-06 | A Pet Sitter provider is classified as either `independent` or `organization`. Pet Nanny is `organization` under the Pet Sitter role, not a fifth account role or a Pet Business Owner merely because it is a company. |
| RULE-07 | Provider classification, verification status, and partnership status are stored and evaluated independently. Authorization to operate is also a separate gate; partnership or verification alone cannot publish a provider. |
| RULE-08 | Pet Nanny has one Petsy account and one public Pet Sitter provider profile. Its individual sitters are neither Petsy employee accounts nor public provider profiles within the partnership model. |
| RULE-09 | A Pet Owner requests care from Pet Nanny's provider account. Pet Nanny performs individual sitter selection and assignment externally. Petsy does not store or automate Pet Nanny workforce rosters, employee assignment, or an employee-facing workflow. |
| RULE-10 | The hybrid architecture admits independent sitters and organization providers through one Pet Sitter account path. Public registration is open; Admin review grants workspace access, and a separate Admin visibility decision grants public listing. |
| RULE-11 | Represent Pet Nanny's advertised catalog and dog size chart as supplied, without inventing exact rates, surcharges, or booking calculations. Dog size cannot rely on breed alone; dog-specific charges cannot automatically apply to other species. See [service and pricing](service-and-pricing.md). |
| RULE-12 | Authorized independent and organization Pet Sitters directly manage validated pricing for their own services. A persisted valid change takes effect without Admin pricing approval; provider onboarding and public eligibility remain separate gates. Preserve prior catalog versions and booking price snapshots. See [service and pricing](service-and-pricing.md). |
| RULE-13 | Independent and organization Pet Sitters may register publicly through the same `pet_sitter` path and select classification during onboarding. Pet Nanny follows the organization path. Registration grants neither approval nor workspace access; Admin approval is required. |
| RULE-14 | An approved Pet Sitter of either classification may be made public by Admin after completing the existing service listing. Public visibility controls customer discovery and new requests; hiding preserves workspace, customization, and existing bookings. Verification and partnership badges remain independent. |
| RULE-15 | Independent providers use the existing availability-based V1 calendar, including weekly windows, date overrides, 30-minute starts, capacity, duration, and conflict validation. Organization providers accept requested dates and preferred times without publishing employee schedules; requests do not reserve time until schedule and quotation approval are complete. |
| RULE-16 | Both classifications use one booking and quotation lifecycle. A provider quotation includes its proposed schedule and itemized charges; the Pet Owner must approve the current quotation version and schedule before the provider accepts. Schedule changes are never silent. Existing booking statuses remain authoritative; quote versions and decisions are separately recorded. |
| RULE-17 | Organization requests continue to validate eligible services, future dates, duration, pet capacity, and final provider schedule constraints. Petsy does not infer employee-level or aggregate workforce capacity. |

These rules do not choose final Pet Nanny billing, aggregate availability, booking capacity, cancellation terms, or the detailed partner response process. See [booking workflow](../workflows/booking.md).
