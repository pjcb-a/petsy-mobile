# Provider service and pricing requirements

**Source record from Phase 06P.1.** The advertised figures below were checked against the three Pet Nanny images attached by the user on 2026-12-06: the pet size chart, service catalog, and add-ons panel. Prices are in Philippine pesos (PHP). Advertised figures are not a complete booking calculation or an approved final quote. The attached images are reference material, not authorization to create a production provider record or adopt unstated billing rules.

## Approved boundaries

- Pet Nanny remains one organization-classified Pet Sitter account and one provider profile. Its service catalog belongs to that provider; individual workers and their assignments remain outside Petsy.
- Present the supplied advertised figures faithfully, including ranges, starting-price wording, service coverage, and any conflicting billing-unit wording. Do not infer an exact rate from a range or fill an unspecified price.
- Pet Owners choose a saved size category instead of entering a numeric weight in the profile form. The approved continuous boundaries are Small (up to 10 kg), Medium (over 10 through 26 kg), Large (over 26 through 45 kg), and XL/Giant (over 45 kg). Legacy numeric weights remain readable and are mapped to these labels for display; they are not converted into a purported measured value. Dog-specific prices or surcharges must not automatically apply to cats or other pets.
- Provider-specific configuration must remain separate from marketplace-wide pricing behavior. The narrow fixed-rate estimator below is approved; Pet Nanny's exact billing and quotation decisions remain open.

## Approved pricing ownership and publication policy (Phase 07R.1)

Authorized, operational Pet Sitters of either `independent` or `organization` classification directly manage pricing for their **own** services through the same provider catalog. This includes base rates, weight-based size surcharges, additional-pet fees, service- and species-specific rules, billing units, duration options, pricing methods, add-on prices, and other approved configurations. No Pet Nanny-specific pricing path is permitted. A provider may choose or change only values and combinations supported by validated catalog rules; this decision supplies no missing Pet Nanny amounts or formulas.

There is **no pricing change request, proposal, Admin pricing review, approval/rejection, correction, or Admin publication step** for the initial V2 release. A valid provider-owned change becomes the currently effective catalog version after successful server validation and persistence. Invalid or incomplete configuration cannot be presented as a definitive price. An active catalog entry appears publicly only while the provider and service pass their separate public eligibility gates. Admin may view pricing for oversight but receives no direct pricing edit permission from this policy. Provider onboarding, verification, partnership, suspension, and booking oversight remain Admin responsibilities; onboarding approval is still required.

Phase 07R.2 [verified](../architecture/pricing-architecture-audit.md) that no pricing proposal workflow was implemented. The existing direct-save path and immutable versions remain. New versions record affected service IDs alongside the existing provider ID and database timestamp once migration 0025 is deployed. No legacy proposal needs conversion or automatic publication.

Phase 07R.3 uses the same Pet Sitter Services workspace for both classifications. The provider edits a service or add-on, reviews its resulting price and configuration, explicitly confirms, and saves a validated version directly. An eligible public service then shows the effective advertised configuration; new estimates read that version. Provider onboarding and public booking eligibility remain separate. No Admin pricing review, Pet Nanny-specific editor, or change to existing booking snapshots is introduced.

Phase 07R.4 presents an active service's advertised price and configured size fees from the latest valid catalog on eligible public provider profiles; discovery uses a summary from that same latest version. Internal charge bases remain private. Catalog-backed booking rechecks the current catalog and owner pets, previews a fresh estimate before submission, and requires the customer to acknowledge a changed breakdown. A second change during persistence also requires another review. Booking submission rejects an outdated estimate version and records the current fixed whole-peso catalog base rate with the immutable estimate snapshot. A provider service with a catalog entry cannot bypass that review through the legacy booking form. Legacy booking services without a catalog entry retain their existing pricing. Organization requests use requested dates/times without published employee availability; all booking-specific final prices remain subject to a separately approved provider quotation.

**Phase 08 UI amendment:** public landing, discovery, profiles, and booking views present the currently effective valid provider configuration where applicable. Distinguish fixed, starting, range, and quotation advertisements; show only charges the pricing engine can calculate as an exact estimate. A configured additional-pet policy remains visible as uncharged until its formula is approved. Pet Sitters of either classification edit their own validated pricing directly, with no pricing proposal or Admin approval UI. Admin may inspect provider pricing but retains approval authority over onboarding and provider statuses only. Pet Business Owner pricing is outside this Pet Sitter amendment. Reuse the existing catalog and estimator, preserve agreed amounts and historical snapshots, and keep unresolved Pet Nanny requests unavailable.

**Additional-pet policy:** the user approved storing a policy without charging it yet. A service may record `unconfigured` (unknown), `not_applicable` (explicitly no extra fee), or `configured` with a fixed centavo amount, billing basis, and supported pet types. Explicit zero is distinct from an absent amount. This records provider intent but does not define which pet is “additional,” stacking, per-species order, or a final calculation. The backend returns `incomplete_configuration` without a total for a multi-pet fixed-rate estimate unless the service explicitly marks the extra fee `not_applicable`; quotation-based services still return `quotation_required`. Single-pet estimates do not apply an additional-pet fee. No configured additional-pet amount is added to an estimate in this phase. Older catalog versions and submitted price snapshots remain unchanged.

New estimates use the effective valid version. Preserve prior catalog versions and submitted or confirmed booking price snapshots when rates change. If the effective version changes materially while a customer prepares a booking, show the changed price for customer review before submission; do not silently reuse the earlier preview or client-supplied total. Booking-specific quotations and customer acceptance of changed booking prices are separate from permanent catalog edits and still require an approved workflow. Missing charges remain unknown, not zero. Public presentation of a configured size fee requires an applicable, valid service rule and any unresolved customer-facing billing conditions to be clear; it does not require Admin pricing approval.

## Source-stated dog size chart

| Label | Pounds as stated | Kilograms as stated |
| --- | --- | --- |
| Small | Less than 24 lb | 10 kg notation |
| Medium | 25–59 lb | 11–26 kg |
| Large | 60–99 lb | 27–45 kg |
| XL/Giant | Over 100 lb | Over 45 kg |

The chart's pound notation leaves boundary values such as 24 lb and 100 lb unclear, and its pound and kilogram columns are not exact conversions. Preserve the source wording; do not silently resolve the gaps or convert between units to set a charge.

### Approved continuous kilogram boundaries (2026-12-06)

| Label | Measured weight |
| --- | --- |
| Small | Greater than 0 kg through 10 kg |
| Medium | Greater than 10 kg through 26 kg |
| Large | Greater than 26 kg through 45 kg |
| XL/Giant | Greater than 45 kg |

The user approved these continuous bands for provider-specific dog classification and the owner-facing size category picker. A category is applied only when the selected provider has a matching size-policy label for that pet type; mismatched or missing catalog configuration remains unresolved rather than guessing a provider charge. Do not derive a category from breed or apply dog bands to other species automatically. Legacy measured weights continue to use the configured policy boundaries. Measurement evidence, rounding before a charge, and all surcharge amounts and units remain unresolved; classification itself does not calculate a price.

## Source-stated Pet Nanny services

| Service | Advertised price | Description and duration stated | Unresolved billing detail |
| --- | --- | --- | --- |
| Dog Walking & Outings | PHP 500 per pet | Customized walks and outings; description says rates start at PHP 500 per hour. | Reconcile per-pet advertisement with hourly starting rate; duration and any size fee are unspecified. |
| Vet Runs & Grooming Companion | PHP 500 per visit | Pickup, appointment management, and return drop-off; description says rates start at PHP 500. | Extra time, distance, and additional-pet charging are unspecified. |
| Overnight-Pet Sitting | PHP 1,200–1,800 per night | 12-hour or 24-hour overnight stays. | Exact rate for each duration and any size or pet-count adjustment are unspecified. |
| Stay-in Pet Sitting | PHP 500–900 per pet | Hourly care, overnight stays, and multi-day visits; description says rates start at PHP 500 per hour. | Reconcile per-pet range with hourly starting rate; duration, overnight, and multi-day calculations are unspecified. |
| Wedding Pet Handler | PHP 500 per visit | Event-related pet handling and personalized care; description says rates start at PHP 500 per hour. | Reconcile per-visit advertisement with hourly starting rate; event duration is unspecified. |

“Starting at” and range figures are advertising information, not a commitment that every booking receives the lowest figure. Do not assign one of the range endpoints to a particular duration without confirmation.

## Source-stated add-ons and extras

| Option | Advertised price | Scope or limitation | Unresolved detail |
| --- | --- | --- | --- |
| Medication care | PHP 150–300 | Medication support. | Billing unit, rate selection, and eligibility are unspecified. |
| Premium add-ons | PHP 200 per day | Additional premium care options. | Specific included options and whether the amount applies per pet or booking are unspecified. |
| Pet taxi | PHP 350 | Within Daet only. | Billing unit, route limits, and trips outside Daet are unspecified; do not advertise the rate outside Daet. |
| Overtime | PHP 200 per hour | Extra care time. | Trigger, rounding, stacking with base service, and per-pet treatment are unspecified. |
| Wi-Fi CCTV and automatic feeder setup | Inquiry-based; no price supplied | Setup is advertised for monitoring while the owner is away. | Quote and availability must be confirmed; do not display a numeric estimate. |

## Phase 06P.3 catalog data foundation

The staged backend catalog model stores provider ownership, version, five service fields, duration options, advertised price method and basis, separate unresolved charge basis, optional provider-specific size policies, service size fee states, and service-specific add-on links. Money is recorded as integer centavos. Catalog versions are immutable in the staged SQL migration; historical booking prices remain untouched. Phase 06P.6 added estimate snapshots and limited Phase 07 copies a submitted estimate into compatible independent-sitter booking details; an accepted-price revision workflow is still absent.

The Pet Nanny fixture is **mock-only**. It records the five source-advertised services and five extras, with all services and extras inactive. Unknown service/add-on applicability, exact billing, size fees, quote terms, and partner capacity remain unconfigured. The fixture does not create a production provider, publish a listing, or authorize a booking. The staged catalog table accepts only authorized-source records and has no direct browser grants.

## Phase 06P.4 management boundary

The staged Pet Sitter Services area lets an authorized, operational provider save new immutable catalog versions for its own account. Service images reuse private sitter image storage. A provider can set advertised methods, distinct advertised/charge units, duration options and rates, service-specific dog fees, and selected add-on/service links. The server validates these fields and restricts provider-created dog bands to the approved continuous kilogram boundaries. An inactive entry may remain incomplete; an active priced entry requires supported pet types, description, a known advertised price, and a charge basis. Overtime uses an hourly basis when configured and is never selected automatically.

The `active` flag is catalog configuration only. It does **not** publish the service in the public marketplace, alter an existing booking price, or skip provider visibility and booking eligibility. An approved application or verification after Pet Sitter application submission grants workspace access; Admin public visibility separately controls discovery and new booking requests. Admin may read the latest catalog through an Admin-only API. Pet Nanny-specific pricing and capacity rules remain open.

Existing independent sitter services in the legacy profile remain visible in the Services area and retain their existing profile editor and booking behavior. Organization application service descriptions are also shown as existing profile information. They are not silently copied into the versioned catalog or assigned a final price.

## Phase 06P.5 public presentation boundary

The public provider profile reads the latest authorized catalog only when the provider passes the server's public eligibility gate. Only active services, active service-linked add-ons, and active provider size policies appear. Service images gain read access only while referenced by an active service in that latest publicly eligible catalog. The public API excludes internal charge bases and exposes configured size-fee amounts with their billing basis; it identifies a stored additional-pet policy as excluded from automatic estimates. The profile labels fixed, starting, range, and quotation advertisements and states restrictions. The approved dog kilogram bands are shown only when that provider has enabled the dog policy; breeds do not determine a band.

For both classifications, an active eligible catalog service uses the shared provider-owned catalog and booking flow. Independent scheduling validates published availability; organization dates and times are unreserved preferences subject to provider confirmation. Phase 07R.4 uses the current catalog base rate for new requests and rechecks the selected service and estimate on submission. This compatibility path does not add a global pricing formula or change earlier booking rates. The five Pet Nanny mock entries remain inactive; no production catalog or authorized Pet Nanny listing is created by presentation code.

## Phase 06P.6 — approved narrow estimation boundary

The owner-only backend estimate API may calculate a **rate estimate** from an authorized, publicly eligible provider's latest active catalog when every selected component has an exact fixed centavo rate, matching advertised and charge bases, explicit billable quantities, supported pet types and duration, and complete applicable size fees. Each selected date is one declared billable day or night; an explicit visit count applies per date, and an explicit duration applies per date for hourly rates. A fixed booking charge applies once. A per-pet component uses only the selected pets to which it applies. These are reusable estimator semantics for fully configured rates, not an approval of Pet Nanny's unresolved billing policy.

The backend reads the authenticated owner's pet rows and saved size category (or legacy measured weight); the client cannot supply rates, surcharges, totals, or another owner's pets. It classifies each pet against the selected provider's active policy, calculates in integer centavos, and rejects fractional centavos instead of silently rounding. Overtime must be explicitly selected with extra billable minutes. Missing category/legacy weight, fee, quantity, or conflicting units never become a zero charge. Starting prices, ranges, and quotation rates return `quotation_required`; missing or contradictory configuration returns `incomplete_configuration`; unsupported input or provider/service returns `invalid_booking`. An indicative range remains a rate, never an exact total.

Only calculable estimates are stored as append-only, owner-scoped snapshots with the provider, service, catalog version, date/quantity inputs, per-pet saved categories or legacy weights and size classifications, line charges, and total. They are **not accepted booking amounts**, reservations, availability or capacity promises, payment records, or authority to confirm a booking. Existing booking prices are untouched. Versioned provider quotations and customer decisions are stored separately from booking statuses; the owner must approve the latest quote and schedule before provider acceptance. The estimate table and API require migration 0024; quote history requires migration 0031. Neither has been live verified by this implementation.

Phase 07 may attach a newly persisted fixed-rate estimate to an eligible request after revalidating its owner, pets, provider, service, catalog version, dates, and quantities. The snapshot records what the owner submitted; it does not replace legacy schedule-entry rates or authorize a provider to change an agreed amount. A preview is recalculated as the owner changes selected pets, dates, or eligible fixed add-ons. Quotation-only, geographic confirmation, hourly extras without explicit minutes, and unresolved pricing remain provider-quoted. Provider schedule proposals and quote changes require a new owner approval before acceptance.

## Approved configuration and unresolved calculations

Provider-owned service definitions cover configurable base rates, billing units, duration options, price presentation modes (fixed, range, starting, or quotation), applicable pet species, approved measured-weight bands, optional size surcharges, additional-pet fees, service-specific add-ons, multiple pets, and multiple dates. Additional-pet and species-specific charge representation needs an architecture review in Phase 07R.2; provider control is approved, but no unapproved formula or value should be inferred. A future booking phase must decide when and how an estimate becomes an accepted price snapshot; historical submitted snapshots already remain frozen.

The narrow estimate permission above does **not** set Pet Nanny's exact surcharge amounts or units, provider-specific discount terms, service-specific date/duration rules, quote acceptance, electronic payment processing, or historical price migration. Shared quotation discount mechanics are approved in [business rules](business-rules.md); they do not add automatic Pet Nanny prices or discount terms. The approved manual payment-instruction display is specified in the [booking workflow](../workflows/booking.md). Preserve existing booking prices and records; do not retrofit a new formula onto old bookings.

## Decisions required before implementation

1. The continuous kilogram bands are approved; resolve the source chart's pound gaps and any measurement or rounding policy needed for charges.
2. Reconcile the per-pet or per-visit advertisements with descriptions that state hourly starting rates; specify exact billing units and durations for each service.
3. Set exact 12-hour and 24-hour overnight prices, and explain the PHP 500–900 stay-in range and multi-day pricing.
4. Approve any dog size surcharge amounts, applicability, and billing unit; specify handling for cats and other pets.
5. Define add-on eligibility, medication tier selection, taxi trip scope, premium option contents, overtime trigger, and quotation handling.
6. Decide Pet Nanny-specific multiple-pet, multiple-date, duration, and final quote rules. The generic fixed-rate estimator is approved only for fully explicit configuration. Aggregate availability, capacity, cancellation, and provider response remain separate open decisions in the [decision log](../planning/decision-log.md).
