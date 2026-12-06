# Pet Nanny service and pricing requirements

**Phase 06P.1 — documentation only.** The advertised figures below were checked against the three Pet Nanny images attached by the user on 2026-12-06: the pet size chart, service catalog, and add-ons panel. Prices are in Philippine pesos (PHP). Advertised figures are not a complete booking calculation or an approved final quote. The attached images are reference material, not authorization to create a production provider record or adopt unstated billing rules.

## Approved boundaries

- Pet Nanny remains one organization-classified Pet Sitter account and one provider profile. Its service catalog belongs to that provider; individual workers and their assignments remain outside Petsy.
- Present the supplied advertised figures faithfully, including ranges, starting-price wording, service coverage, and any conflicting billing-unit wording. Do not infer an exact rate from a range or fill an unspecified price.
- Dog size must use measured weight rather than breed alone. Dog-specific prices or surcharges must not automatically apply to cats or other pets.
- Provider-specific configuration must remain separate from marketplace-wide pricing behavior. The configuration and calculation design below is **proposed**, pending the open billing and quotation decisions.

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

The user approved these continuous bands for provider-specific dog classification. Compare the recorded kilogram weight to the boundaries without deriving weight from breed or applying dog bands to other species. No provider is assigned this policy automatically. Measurement evidence, rounding before a charge, and all surcharge amounts and units remain unresolved; classification itself does not calculate a price.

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

The staged backend catalog model stores provider ownership, version, five service fields, duration options, advertised price method and basis, separate unresolved charge basis, optional provider-specific size policies, service size fee states, and service-specific add-on links. Money is recorded as integer centavos. Catalog versions are immutable in the staged SQL migration; the existing booking `details` price snapshot is untouched. A future accepted-price snapshot shape requires a known centavo amount, but no estimate or accepted-price write path is implemented yet.

The Pet Nanny fixture is **mock-only**. It records the five source-advertised services and five extras, with all services and extras inactive. Unknown service/add-on applicability, exact billing, size fees, quote terms, and partner capacity remain unconfigured. The fixture does not create a production provider, publish a listing, or authorize a booking. The staged catalog table accepts only authorized-source records and has no direct browser grants.

## Phase 06P.4 management boundary

The staged Pet Sitter Services area lets an authorized, operational provider save new immutable catalog versions for its own account. Service images reuse private sitter image storage. A provider can set advertised methods, distinct advertised/charge units, duration options and rates, service-specific dog fees, and selected add-on/service links. The server validates these fields and restricts provider-created dog bands to the approved continuous kilogram boundaries. An inactive entry may remain incomplete; an active priced entry requires supported pet types, description, a known advertised price, and a charge basis. Overtime uses an hourly basis when configured and is never selected automatically.

The `active` flag is catalog configuration only. It does **not** publish the service in the public marketplace, enable Pet Nanny booking, calculate a quote, or alter an existing booking price. Workspace eligibility requires approved, verified, active provider authorization; public listing eligibility additionally retains launch, profile, and booking policy gates. Admin may read the latest catalog through an Admin-only API. O-01–O-04 and O-08 remain open.

Existing independent sitter services in the legacy profile remain visible in the Services area and retain their existing profile editor and booking behavior. Organization application service descriptions are also shown as existing profile information. They are not silently copied into the versioned catalog or assigned a final price.

## Proposed reusable pricing capabilities — approval required

Consider provider-owned service definitions with configurable base rates, billing units, duration options, price presentation modes (fixed, range, starting, or quotation), applicable pet species, approved measured-weight bands, optional size surcharges, service-specific add-ons, multiple pets, and multiple dates. A future estimate could show an itemized breakdown and retain the accepted price snapshot with each booking so later catalog edits do not rewrite history.

This is a design proposal, **not authority to calculate or charge**. Exact surcharge amounts and their unit (pet, hour, visit, day, night, or booking), stacking, pet-count discounts or multipliers, date/duration calculations, quote acceptance, payment boundary, and historical price migration need approval. Preserve existing booking prices and records when implementing the eventual model; do not retrofit a new formula onto old bookings.

## Decisions required before implementation

1. The continuous kilogram bands are approved; resolve the source chart's pound gaps and any measurement or rounding policy needed for charges.
2. Reconcile the per-pet or per-visit advertisements with descriptions that state hourly starting rates; specify exact billing units and durations for each service.
3. Set exact 12-hour and 24-hour overnight prices, and explain the PHP 500–900 stay-in range and multi-day pricing.
4. Approve any dog size surcharge amounts, applicability, and billing unit; specify handling for cats and other pets.
5. Define add-on eligibility, medication tier selection, taxi trip scope, premium option contents, overtime trigger, and quotation handling.
6. Decide multiple-pet, multiple-date, duration, estimate, final quote, and payment rules. Aggregate availability, capacity, cancellation, and provider response remain separate open decisions in the [decision log](../planning/decision-log.md).
