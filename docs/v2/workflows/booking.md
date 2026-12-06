# Pet Nanny booking request workflow

**Target workflow and boundary.** This describes who is involved, not approved commercial or scheduling policy. The current individual-sitter booking behavior remains implementation context only.

Phase 06 presents an organization profile without a request action or public listing until the open booking policy is approved. The current backend eligibility gate requires an individual sitter schedule and priced listing; its capacity and slot rules must not be applied to Pet Nanny by inference.

Phase 06P.1 records Pet Nanny's [advertised service and add-on figures](../requirements/service-and-pricing.md). A future request may display the applicable advertised form (fixed, range, starting, or inquiry), but must not present an unapproved formula as a final charge. Weight, pet count, duration, dates, selected options, estimate/quote acceptance, and a preserved historical price require the separate decisions listed there. The catalog alone does not resolve aggregate availability, capacity, cancellation, or response policy.

Phase 06P.2 stores a pet's measured kilogram weight independently of bookings. Current bookings do not apply weight-based prices and must remain available to owners whose pets have unknown weight. In Phase 07, a request that explicitly uses an approved weight-based price must require a valid saved weight and offer a route back to the existing pet edit form; changing the pet later must not alter that booking's accepted price or pet snapshot.

Phase 06P.5 presents eligible active catalog services on the shared provider profile. A compatible independent-sitter card carries its service ID through sign-in and the existing request form; Phase 07R.4 checks the latest catalog service, its active status, compatible legacy unit, and current estimate when the owner submits. Other catalog cards, including organization services, show an unavailable request state. This does not authorize Pet Nanny requests while O-01–O-04/O-08 remain open.

Phase 06P.6 adds an owner-only backend rate estimate for eligible providers with explicit fixed rates and quantities. The result may be an estimate, quotation required, incomplete configuration, or invalid booking information. A calculable estimate is an immutable snapshot; it is not inserted into the existing booking price fields, does not reserve availability, and does not activate organization booking requests. The [pricing specification](../requirements/service-and-pricing.md) defines the narrow calculation boundary.

Phase 07 stages the shared estimate path for active catalog services compatible with an independent sitter's legacy service name and unit. The owner selects saved pets and dates; the API maps their profile positions to stable pet IDs, reads measured weights, and previews complete fixed pricing without persisting every edit. Fixed eligible add-ons can be selected with explicit quantities. Phase 07R.4 compares a fresh preview with the customer-visible estimate at submission. Material changes show an updated breakdown and require explicit customer review; a second check accompanies persistence. The immutable estimate is attached to the existing parent booking after the server rechecks owner, provider, service, catalog version, pet IDs/weights, dates, and compatible quantities. The current fixed whole-peso catalog base rate is recorded in new booking details and schedule entries; earlier booking rates stay recorded. An active catalog service cannot bypass selection and estimation through the legacy form. Incomplete or quotation-required catalog pricing cannot submit through this path. Pet Nanny organization requests remain unavailable under the user's explicit Phase 07 direction.

Under Phase 07R.1, the provider's latest validated, persisted pricing version is effective without Admin pricing approval. An eligible listing and new estimate must use it. If pricing changes materially while the owner prepares a request, the owner must review the changed price before submitting; previously submitted or confirmed snapshots do not change. Booking-specific quotes and changed-price acceptance remain separate unresolved workflows. See the [pricing specification](../requirements/service-and-pricing.md).

Phase 07R.3 stores additional-pet fee intent without charging it. A fixed-rate multi-pet estimate with a configured or unknown extra fee returns an incomplete configuration and no total; explicit `not_applicable` continues the existing per-component estimator. Quotation services remain quotation-required. This does not authorize Pet Nanny organization requests or change historical bookings.

1. A visitor browses Pet Nanny's one public organization Pet Sitter profile. Public visibility requires completed onboarding and authorization. Other public providers remain discoverable according to their rollout policy.
2. The visitor selects a request action. If unauthenticated, Petsy prompts sign-in and preserves Pet Nanny as the selected provider. A Pet Owner account with required profile data continues to the request. A provider or Admin account does not switch to Pet Owner for this action.
3. The Pet Owner sends a request **to Pet Nanny's provider account**. Petsy records the owner, provider, requested care details, and request state without a worker identity or assignment.
4. The authorized Pet Nanny account receives the request and handles its provider-side response under the eventual approved booking policy. Pet Nanny determines individual sitter selection and assignment externally. Petsy does not choose, optimize, or display a worker as a public Petsy provider.
5. The Pet Owner sees the request status and any approved provider response. Cancellation and completion behavior must follow the policy approved before release. Existing status names or transition rules must not be treated as the Pet Nanny policy by default.

## Decisions needed before implementation promises

| Topic | Open decision |
| --- | --- |
| Pricing | Resolve the catalog's mixed per-pet/per-visit/hour language, exact ranges and duration prices, surcharges, add-on billing, estimate/quote acceptance, and payment boundary in [service and pricing](../requirements/service-and-pricing.md). |
| Aggregate availability | What availability Pet Nanny publishes or confirms, and whether a calendar is shown before a request. |
| Booking capacity | How concurrent requests and committed bookings affect organization capacity; current individual-sitter occupancy is insufficient as policy. |
| Cancellation | Which party may cancel, deadlines, fees, notices, and effects on any committed capacity. |
| Partner response | Who within the single Pet Nanny account responds, response states and deadlines, and customer communication wording. This must not become a Petsy employee-assignment workflow. |

See the [decision log](../planning/decision-log.md). Keep these questions open instead of inventing defaults.
