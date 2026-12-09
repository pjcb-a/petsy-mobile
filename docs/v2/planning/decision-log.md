# V2 decision log

The following business decisions are approved for the V2 target. They do not mean the corresponding app behavior exists today. Requirement IDs appear in [business requirements](../requirements/business-requirements.md) and [business rules](../requirements/business-rules.md).

| ID | Approved decision |
| --- | --- |
| D-01 | Each authenticated account has exactly one role. |
| D-02 | Remove self-service role acquisition and ordinary role switching. |
| D-03 | Keep unauthenticated public browsing. |
| D-04 | Add a dedicated Admin role. |
| D-05 | Keep Pet Sitter onboarding role-specific; business listing creation is Admin-managed, not public provider onboarding. |
| D-06 | Require onboarding completion and authorization before provider dashboard access or public listing. |
| D-07 | Adopt a hybrid marketplace as the long-term architecture. |
| D-08 | Make Pet Nanny the primary pet sitting partner for the initial V2 release. |
| D-09 | Represent Pet Nanny as one Pet Sitter account. |
| D-10 | Give Pet Nanny one public provider profile. |
| D-11 | Do not create public profiles for Pet Nanny's individual sitters. |
| D-12 | Pet Owners submit requests directly to Pet Nanny. |
| D-13 | Pet Nanny selects and assigns workers externally. |
| D-14 | Exclude Pet Nanny workforce management and employee assignment from Petsy. |
| D-15 | Support independent and organization Pet Sitter classifications. |
| D-16 | Keep classification, verification, and partnership status independent. |
| D-17 | Prioritize Admin as the first new feature after required foundations. |

## Phase 02 decisions (2026-12-05)

- Preserve every existing multi-profile account and associated record; hold it for explicit owner/Admin resolution. No role is selected or profile split automatically. The final resolution procedure remains open under O-07.
- Approved provider application state names: `draft`, `submitted`, `under_review`, `changes_requested`, `approved`, `rejected`; their transitions are now specified in [provider statuses](../requirements/provider-statuses.md).

The [finalized account and provider state policy](../requirements/provider-statuses.md) governs canonical roles, application/verification/partnership/operational values and transitions, public eligibility, and non-destructive legacy restriction. The PS.1 decision below supersedes the earlier Pet Sitter launch restriction. Application transitions and defaults are specified there.

## Phase 05 launch decisions (2026-12-05)

- Public customer registration creates one Pet Owner account. Public Pet Business Owner registration creates one business account and application without first creating an owner account.
- Superseded by the Admin-managed business listing decision below: business profiles are not created through public Pet Business Owner registration.
- Superseded by PS.1: public Pet Sitter applications were initially closed and Pet Nanny required trusted provisioning. This is retained only as implementation history.
- A signup email already associated with a Petsy account is blocked from creating another role or identity; the person is directed to account support. No automatic role conversion, account splitting, or duplicate identity is approved.

## Phase 06 presentation direction (2026-12-06)

- Add data-driven featured-partner presentation and use clearly labeled model-only test fixtures. No production Pet Nanny identity, credentials, logo, contact details, prices, availability, ratings, or verification record are supplied or created in this phase.
- Pet Nanny pricing, aggregate availability, capacity, and request policy are still pending the separately promised business decision. This direction does not close O-01 through O-04 or O-08.

## Phase 06P.1 catalog record (2026-12-06)

- The three user-attached Pet Nanny images confirm advertised services, price forms, add-ons, the Daet-only pet taxi limit, and the dog size chart. Their figures and source gaps are recorded once in [service and pricing](../requirements/service-and-pricing.md). No production catalog or price formula was created.
- The continuous kilogram bands were proposed in 06P.1 and approved in 06P.2 below. Reusable pricing calculations were **proposals at this stage**; the narrow fixed-rate estimator was later approved in 06P.6. Exact Pet Nanny units, size fees, multiple-pet/date calculations, quote/payment boundary, and source-chart pound gaps remain within O-01. O-02–O-04 and O-08 remain open.

## Phase 06P.2 weight decision (2026-12-06)

- The user approved the continuous dog bands in [service and pricing](../requirements/service-and-pricing.md): Small >0–10 kg, Medium >10–26 kg, Large >26–45 kg, XL/Giant >45 kg. They replace the earlier **proposed** band status; the source chart's pound notation remains as printed.
- Classification requires an applicable provider-specific rule and recorded measured weight. No provider receives a size rule or surcharge merely because these bands exist. Price formulas, surcharge amounts/units, rounding for charges, and O-01–O-04/O-08 remain open.

## Phase 06P.6 narrow estimation decision (2026-12-06)

- The user approved backend rate estimates **only for explicit, unambiguous fixed rates and billable quantities**. The precise boundary and result states are in [service and pricing](../requirements/service-and-pricing.md). This supersedes the earlier blanket hold on all calculations, but does not approve Pet Nanny's unresolved rates, booking activation, accepted charges, or payment.
- O-01 remains open for partner-specific units, surcharges, add-ons, date/duration rules, and quotation acceptance. O-02–O-04 and O-08 continue to gate organization booking requests.

## Phase 07 limited integration direction (2026-12-06)

- The user directed Phase 07 to **keep organization request actions unavailable** and implement only approved shared integration while O-01–O-04/O-08 remain unresolved. This does not approve Pet Nanny service rates, public availability, organization capacity, quotation/changed-price acceptance, cancellation, or response transitions.
- Existing independent-sitter booking compatibility may use an owner-only authoritative fixed-rate estimate, selected add-ons with complete rules, and an immutable submitted snapshot. The existing status and schedule lifecycle remains in force only for that independent-sitter path. No new status or payment flow is approved.

## Classification-based scheduling and quotation decision (2026-12-08)

- **Approved for both provider classifications:** independent Pet Sitters use the existing availability-based calendar and validation. Organization Pet Sitters accept preferred dates/times as unreserved requests without publishing employee schedules; requests are subject to provider schedule confirmation.
- Both classifications use the shared booking and versioned quotation flow. The provider can confirm or propose a schedule and issue an itemized quote; the Pet Owner must approve the latest quote and associated schedule before the provider accepts. A revised quote or schedule needs new approval. Existing booking status values remain authoritative.
- A confirmed organization schedule is stored in the existing booking schedule entries. No employee calendars, staff assignment, or unsupported workforce capacity assumptions are added. Provider visibility controls new customer requests independently from approved workspace access.
- **Supersedes** the Phase 07 direction to keep all organization requests unavailable, and the Phase 08B statement that organization requests remain gated. Pet Nanny-specific rates, aggregate capacity policy, cancellation rules, response timing, and commercial terms remain unresolved.

## Phase 07R.1 pricing ownership decision (2026-12-06)

- **Approved:** authorized independent and organization Pet Sitters directly manage validated pricing for their own services through the same catalog. A valid persisted change becomes effective without an Admin pricing request, proposal, review, approval/rejection, correction, or publication step. Admin retains read-only pricing oversight and its separate provider application, verification, partnership, and suspension responsibilities.
- **Superseded:** any earlier proposal for mandatory Admin pricing approval or a pricing-specific status workflow. No dedicated pricing-approval workflow document exists in this V2 tree; provider application approval in [provider statuses](../requirements/provider-statuses.md) is unchanged.
- Preserve catalog history, submitted and confirmed booking price snapshots, and customer review of material price changes during booking preparation. Booking-specific quotations remain separate. The authoritative pricing rules are in [service and pricing](../requirements/service-and-pricing.md); O-01–O-04/O-08 remain open for Pet Nanny-specific booking and charge policy.

## Phase 07R.3 additional-pet direction (2026-12-06)

- The user approved **storing additional-pet policy without charging it yet**. A provider may save a validated amount, billing unit, and applicable pet types, but no extra-pet count, species order, or stacking formula is approved. The [pricing specification](../requirements/service-and-pricing.md) defines the resulting incomplete-estimate behavior. This does not close O-01 or enable organization requests.

## Phase 07R.4 effective pricing implementation (2026-12-06)

- The staged public catalog and discovery summary use the latest valid provider version. Compatible independent-sitter bookings use that version's fixed whole-peso base rate, require a current estimate, and prompt customer review when a fresh estimate differs. Legacy services without an active catalog entry retain their existing path. This implementation does not approve an additional-pet charge, a Pet Nanny request policy, or booking-specific quotation transitions.

## Phase 08 UI amendment (2026-12-06)

- **Approved:** carry the direct Pet Sitter pricing policy through landing, discovery/profile, booking, and role workspace UI. Public copy shows effective advertised rates without implying Admin price approval. Pet Sitter pricing controls save directly after validation; Admin pricing access remains read only, while provider onboarding and status oversight remain unchanged. Do not extend this policy to Pet Business Owner pricing.
- The user authorized **08A landing page** and supplied the [redesign brief](../design/redesign-brief.md), Pet Nanny's official logo, and external Facebook and website URLs. Production provider identity, badges, prices, and profile actions still require authorized record data.
- **Approved Phase 08B:** refine sitter discovery and shared public provider profiles using eligible listings, real provider ratings and reviews, effective prices, and optional website/social links. The user supplied layout screenshots and specified one selectable services list with a single Book service action below the pet size guide. Phase 08C–08E UI changes are staged; organization requests and live device verification remain gated.

## Unresolved operating decisions

These are **not approved requirements** and must not be inferred from the current single-sitter implementation.

| ID | Decision still needed | Needed before |
| --- | --- | --- |
| O-01 | Pet Nanny advertised catalog is confirmed; resolve chart weight gaps, exact service billing units, duration/range rates, dog size surcharge amounts and units, add-on applicability, multi-pet/date calculations, and accepted-charge rules | Partner pricing implementation and customer copy |
| O-02 | Pet Nanny-specific availability wording or any stronger public schedule promise beyond requestable dates and preferred times subject to confirmation | Partner copy and discovery policy |
| O-03 | Organization booking capacity and concurrency rules | Booking commit logic |
| O-04 | Cancellation policy, fees, deadlines, and status transitions | Booking lifecycle release |
| O-06 | Exact provider evidence and review standards; appeal/re-review details beyond approved transitions | Admin/onboarding implementation detail |
| O-07 | Final authorized role resolution procedure for held legacy accounts; preservation and restriction are approved | Restoring those accounts' operational access |
| O-08 | Pet Nanny response timing and partner-specific communication wording; the shared quote and schedule approval lifecycle is approved | Partner service-level policy |

Resolve each open item by adding a dated decision and updating the affected requirements, workflow, and acceptance criteria. Do not silently close it in code.

## Pet Nanny manual payment information (2026-12-08)

- **Approved:** Store the supplied BDO and GCash account details, 50% deposit instruction, first Meet & Greet day balance instruction, and proof-submission contacts on the existing **Pet Nanny - Bicol** organization profile. Show them to that booking's owner after approval of the latest quotation and keep them available after sitter confirmation. The owner can copy the bank account number and GCash phone number.
- The payment details are not part of public listing data. Petsy does not take payment, record payment status, or verify proof; payment and proof review remain manual. Do not alter Pet Nanny's operational status, verification, partnership, or public visibility as part of this decision.
- This approval resolves only display and manual-payment wording. O-01 remains open for provider billing, quote acceptance, and other commercial calculations; O-02–O-04 and O-08 remain open. Organization booking requests remain gated by those outstanding decisions.

## Shared quotation discount decision (2026-12-09)

- **Approved:** Pet Sitters may include itemized charges and one optional discount in a booking quotation. Charges appear first. The provider chooses a flat amount or a percentage of the full pre-discount charge subtotal; percentages are entered to two decimal places, capped at 100%, and rounded to the nearest centavo. A discount cannot produce a negative total.
- The same validated mechanism applies to both provider classifications and remains inside the existing versioned quote and owner-approval flow. It does not set Pet Nanny-specific discount terms, catalog prices, or automatic calculations; O-01 remains open for those partner-specific rules.

## PS.1 registration decision (2026-12-07)

Public independent and organization Pet Sitter signup is approved through one `pet_sitter` account path with explicit provider classification. Pet Nanny uses the ordinary organization path. Admin provisioning is optional; Admin review, verification, operational activation, public eligibility, single-role identity, and duplicate-email restrictions remain. This supersedes the Phase 05 closed-sitter policy and resolves O-05/O-09 for registration; provider evidence standards remain open under O-06. Organization booking policy O-01–O-04/O-08 remains unresolved.

## PS.3 pilot setup decision (2026-12-07)

For the pilot, sitter applicants enter basic provider identity, location, description, and optional contact details without submitting verification documents, service rates, or availability during the application. An independent sitter must complete the existing service listing and availability before operational activation. Admin approval remains required and does not itself grant verification, partnership, operation, or public listing. Document types, secure upload, and retention are deferred; do not present them as current setup requirements.

## Admin-managed business listing decision (2026-12-07)

The user approved account-independent business listings created and managed by Admin using the existing business profile form. Import existing business profiles; new Admin-created listings begin public, and Admin management is limited to switching visibility between public and hidden. Keep customer reviews, but disable business inquiries and public Pet Business Owner registration. The listings do not need a Pet Business Owner account.

## Pet Sitter verification workspace access (2026-12-08)

The user approved Admin Pet Sitter verification as an additional workspace-access path for both independent and organization sitters. The applicant must first submit a complete application; Admin verification moves through the existing `unverified → pending → verified` state machine and requires an audited reason. Keep the existing approved-application access path. This supersedes the PS.3 decision that application approval was the only workspace-access path. Verification does not publish a listing or bypass public visibility, service, schedule, or booking eligibility checks.
