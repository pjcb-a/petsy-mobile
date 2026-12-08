# V2 business requirements

These are approved target outcomes. [Business rules](business-rules.md) define their invariants; [decision log](../planning/decision-log.md) tracks unresolved policy. Current implementation is documented separately in the [V2 index](../README.md).

The finalized provisioning, non-destructive migration, provider defaults, status transitions, and activation conditions are in the authoritative [provider status specification](provider-statuses.md).

| ID | Approved requirement |
| --- | --- |
| BR-01 | Each authenticated account has exactly one account role: Pet Owner, Pet Sitter, Pet Business Owner, or Admin. Visitors may browse without an account or role. |
| BR-02 | Ordinary users cannot acquire another role or switch roles through self-service. Administrative provisioning and any exceptional correction require controlled authorization. |
| BR-03 | Pet Sitter onboarding requires Admin review before provider access. Business listings are account-independent, Admin-created, and publicly managed through visibility; no Pet Business Owner registration or business inquiry flow is offered. |
| BR-04 | Petsy has a dedicated Admin role for oversight. Admin functionality is the highest-priority new feature after required foundations. |
| BR-05 | The long-term marketplace is hybrid: independent sitters and pet sitting organizations may register through the shared Pet Sitter role. Registration does not authorize a provider listing or organization booking requests. |
| BR-06 | Pet Nanny is the primary pet sitting partner for the initial V2 release, with one Pet Sitter account and one organization-type public provider profile. |
| BR-07 | Pet Owners send sitting requests to Pet Nanny's provider profile. Pet Nanny selects and assigns individual sitters outside Petsy. Its workers have no Petsy employee accounts or public employee profiles for this partnership. |
| BR-08 | Pet Sitter classification (independent or organization), verification status, and partnership status are distinct facts. No one fact implies another. |
| BR-09 | Authorized independent and organization Pet Sitters directly control validated pricing on their own services without mandatory Admin pricing approval. Admin retains provider onboarding and status oversight. Existing booking prices remain historically stable; see [service and pricing](service-and-pricing.md). |
| BR-10 | After a Pet Owner approves the latest Pet Nanny quotation, the booking shows Pet Nanny's profile-managed manual payment instructions to that booking's owner. Petsy does not process payments or verify payment proofs. |

The release plan must resolve the operating questions listed in [decision log](../planning/decision-log.md) before promising price, availability, capacity, or cancellation behavior for Pet Nanny bookings.

Public Pet Sitter applications remain available through one registration path; applicants select independent or organization classification and Pet Nanny uses the organization path. Admin creates business profiles using the shared profile form; existing business profiles are imported into the Admin-managed directory. Customers can browse and review public businesses but cannot send inquiries. See [provider statuses](provider-statuses.md) for account and activation rules.
