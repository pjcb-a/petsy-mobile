# V2 business requirements

These are approved target outcomes. [Business rules](business-rules.md) define their invariants; [decision log](../planning/decision-log.md) tracks unresolved policy. Current implementation is documented separately in the [V2 index](../README.md).

The finalized provisioning, non-destructive migration, provider defaults, status transitions, and activation conditions are in the authoritative [provider status specification](provider-statuses.md).

| ID | Approved requirement |
| --- | --- |
| BR-01 | Each authenticated account has exactly one account role: Pet Owner, Pet Sitter, Pet Business Owner, or Admin. Visitors may browse without an account or role. |
| BR-02 | Ordinary users cannot acquire another role or switch roles through self-service. Administrative provisioning and any exceptional correction require controlled authorization. |
| BR-03 | Pet Sitters and Pet Business Owners have separate onboarding paths. Completing onboarding alone does not grant operational or public access; required authorization does. |
| BR-04 | Petsy has a dedicated Admin role for oversight. Admin functionality is the highest-priority new feature after required foundations. |
| BR-05 | The long-term marketplace is hybrid: independent sitters and pet sitting organizations may register through the shared Pet Sitter role. Registration does not authorize a provider listing or organization booking requests. |
| BR-06 | Pet Nanny is the primary pet sitting partner for the initial V2 release, with one Pet Sitter account and one organization-type public provider profile. |
| BR-07 | Pet Owners send sitting requests to Pet Nanny's provider profile. Pet Nanny selects and assigns individual sitters outside Petsy. Its workers have no Petsy employee accounts or public employee profiles for this partnership. |
| BR-08 | Pet Sitter classification (independent or organization), verification status, and partnership status are distinct facts. No one fact implies another. |
| BR-09 | Authorized independent and organization Pet Sitters directly control validated pricing on their own services without mandatory Admin pricing approval. Admin retains provider onboarding and status oversight. Existing booking prices remain historically stable; see [service and pricing](service-and-pricing.md). |

The release plan must resolve the operating questions listed in [decision log](../planning/decision-log.md) before promising price, availability, capacity, or cancellation behavior for Pet Nanny bookings.

Public business and Pet Sitter applications are available through separate role-specific entry points. Independent and organization sitters share one registration architecture and select classification during onboarding. Pet Nanny uses the organization path. An existing account email is referred to account support instead of acquiring another role. See [provider statuses](provider-statuses.md) for the authoritative account and activation rules.
