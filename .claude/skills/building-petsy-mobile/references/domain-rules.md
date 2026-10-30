# Current domain rules and boundaries

These describe implemented local behavior. Confirm the relevant source when changing a rule.

## Roles and profiles

- `AppRole` is `owner | sitter | pet-business`. Role choice is saved locally. `RoleGate` requires a matching role and a complete profile. Switching roles does not authenticate a different person.
- The owner profile stores name, email, address, pet count, and individual pet records. Pet count must match the saved pet array. The sitter profile includes a listing, offered services with PHP rates, and a required custom-date or weekly availability schedule with time ranges. The business profile has one local owner ID, address, images, and services.
- A single local account ID is reused across role changes. `saveBusiness` allows editing only the business owned by that ID. An owner booking is identified in local logic by its saved email; this is not secure identity proof.

## Availability and bookings

- Sitter setup accepts selected dates (`custom`) or repeating weekdays (`weekly`) with time ranges. A saved `none` schedule is incomplete. Per-date overrides and time ranges adjust the effective calendar. Date utilities use local `YYYY-MM-DD` values; avoid UTC conversion that shifts a care day.
- The owner form pre-fills profile and pet data, validates contact and care details, sitter capacity, dates, times, and conflicts, then records a `pending` booking locally. It refreshes availability and bookings before saving. The sitter inbox refreshes both before accepting and checks conflicts again. These client checks cannot prevent conflicts across devices.
- Booking status is `draft | pending | accepted | declined | cancelled | completed`. New requests start `pending`; legacy drafts remain drafts. A pending request can be accepted or declined. Pending or accepted bookings can be cancelled. The owner can confirm an accepted booking as completed, then add one 1–5 sitter rating with an optional comment of at most 500 characters.
- `BookingStore.tsx` owns status mutation and persistence. The form and inbox own some precommit availability checks; keep them aligned with booking transitions and effective availability.
- `bookingDates.ts` handles accepted-booking conflicts, including overnight spillover into the following day. Keep this and `availability/timeSlots.ts` aligned when changing time rules.

## Businesses and reviews

- Owners can browse a saved local business and submit one local review per account and business. Review submission requires an owner profile with an email, rejects self-review, and accepts a 1–5 score plus a nonempty comment of at most 500 characters. With the current single local account, the owner cannot review their own business.
- A business review does not verify a purchase or visit. Sitter ratings and business reviews are device-local and should not be described as public, fraud-resistant reputation.

## Local data and user language

- A fresh installation has no built-in sitter or business records. Setup fields start empty, and discovery screens present empty states until a local profile is saved. Existing stored fixture records are removed during load where identifiable.
- `resetLocalData.ts` clears saved profiles, bookings, reviews, availability, and role while preserving the local account ID. `scripts/verify-local-reset.cjs` checks isolation, rollback, and retry.
- No request reaches another device. Use “recorded” for a local booking and describe role switches as local. Chat, payment, identity verification, business certification, and server delivery are future capabilities until implemented with real services. Keep load, validation, save-error, and retry states visible.
