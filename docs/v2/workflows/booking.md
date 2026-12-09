# Shared Pet Sitter booking workflow

Independent and organization-type Pet Sitters use one owner booking flow, one provider inbox, the existing parent booking and schedule-entry records, and the existing booking statuses. Provider classification selects scheduling behavior; it does not add account roles or workforce features.

## Independent provider

1. A visitor or Pet Owner discovers a provider when Admin public visibility is on. The owner selects a provider-owned service and saved pets.
2. The owner selects available dates and times using the existing V1-compatible calendar, weekly windows, date overrides, 30-minute start intervals, multi-date selection, duration, capacity, and concurrency validation.
3. The backend validates the request and stores the submitted estimate snapshot without reserving a pending request.
4. The provider reviews the request and issues a versioned, itemized quotation with the proposed schedule. Existing pricing snapshots remain unchanged.
5. The owner approves, declines, or requests a revision for the current quotation version. A new quotation version invalidates earlier approvals.
6. The provider accepts only after approval. The backend revalidates availability and capacity, then confirms the approved schedule and creates or updates schedule entries and occupancy.

## Organization provider

1. Public discovery and new request access require Admin public visibility; Pet Sitter workspace access requires an approved application or a submitted application plus Admin verification.
2. The organization does not publish weekly hours, open dates, windows, overrides, or available slots. In the customer form, the owner adds individual/multiple future dates or selects a consecutive range; ranges expand into the service's existing date entries. The owner selects preferred time(s), optionally selects scheduling flexibility, and may add instructions. Times are preferences subject to provider confirmation. No pending request reserves a time.
3. The backend validates the provider's active service, date format and range, service duration, pet capacity, and applicable request constraints. The organization receives the request in its shared provider inbox.
4. The authorized organization representative coordinates the requested schedule externally and sends a versioned quotation containing the confirmed or proposed dates/times, duration, and itemized provider-owned charges. A proposed change does not overwrite the original `requestedSchedule`.
5. The Pet Owner approves, declines, or requests a revision for that quote version and associated schedule. Later quote versions require a new approval.
6. The provider accepts only after approval. The backend validates dates and applicable service/capacity constraints, records confirmed schedule entries, and applies the existing accepted booking status. Petsy does not infer employee-level availability or aggregate workforce capacity.

Organization representatives use the existing calendar as a booking monitor for incoming requests, requested dates and preferred times, confirmed reservations, and history. They coordinate team availability outside Petsy, then confirm or propose schedules and quote through the existing inbox workflow. The customer-facing organization profile does not display availability slots as promises.

## Shared safeguards

- Application approval or verification of a submitted Pet Sitter application controls provider workspace access. Public visibility controls customer discovery and new requests only; hiding a provider does not affect workspace access, customization, or existing booking records.
- Quotation versions and owner responses are append-only records separate from booking status. Only the latest quotation and its latest owner decision can authorize provider acceptance.
- Owners can suggest revised dates and times from the current quotation. The inbox shows the suggestion and uses it to start the provider's next draft. The original request and current quotation remain on record, and the owner reviews the next quotation before any final confirmation.
- Each sent quotation alerts the owner and links to their quote review. After the owner approves and the sitter confirms, the confirmation links to a booking receipt with the agreed schedule, service, and itemized quotation.
- After the owner approves the latest Pet Nanny quotation, the owner booking detail and receipt show the payment information saved on the Pet Nanny profile: 50% deposit before confirmation, remaining balance on the first Meet & Greet day, BDO and GCash instructions, and the profile's existing email/Facebook proof contacts. The display remains available after confirmation. It is hidden before approval and when a newer quote needs review. Payments and proof review are manual and outside Petsy; public listings never expose bank or GCash details.
- The backend owns eligibility, pricing estimate validation, booking authorization, and final independent availability/capacity checks. Customer-supplied totals are never authoritative.
- A provider quotation can include itemized charges followed by at most one discount. A discount is either a flat amount or a percentage of the pre-discount charge subtotal; percentage discounts are rounded to the nearest centavo and capped at 100%. The server verifies the percentage amount, rejects charges after the discount, and prevents a negative total. The owner approves the resulting quote and schedule as usual.
- Existing accepted bookings, booking histories, service catalog versions, estimate snapshots, and historical rates remain unchanged.
- Provider-owned catalog prices, weight requirements, additional-pet charges, duration calculations, quotation-only charges, and Meet & Greet handling follow [service and pricing](../requirements/service-and-pricing.md). Missing policies remain quoted or unconfigured; no Pet Nanny name-based rates or workforce rules are inferred.
- Booking cancellation, quotation expiry, capacity holds, and Pet Nanny-specific commercial policies remain open in the [decision log](../planning/decision-log.md).
