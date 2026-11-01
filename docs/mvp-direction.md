# Petsy frontend direction

Petsy has three workspaces: pet owner, pet sitter, and pet business. Role choice and profile setup happen before entering a workspace. In configured backend mode, sign-in identifies one account and the active role syncs through the API. Role switching does not sign in as a different person.

## Owner flow

`Welcome → Sign in when backend mode is configured → Choose owner → Complete profile and pets → Home → Browse sitters or businesses`

Owners can manage pet details and browse sitter and business listings. In backend mode, shared sitter calendars show saved availability and accepted occupied dates. Owners can send a request to another sitter account. The API checks the verified owner's saved pets, service, capacity, dates, times, and conflicts; the request appears in both accounts after an active-app poll, foreground check, or manual refresh. Owners can track status, cancel an eligible request, confirm accepted care as complete, and leave one sitter rating. In local mode, a request is recorded only on the same device. Business profiles and reviews appear across authenticated accounts in backend mode. Reviews require a complete owner profile and cannot target a business owned by the same account.

## Sitter flow

`Choose sitter → Complete listing and services → Sitter home → Requests / Calendar / Settings`

Sitters enter their public profile, pet types, experience, capacity, care approach, offered services, PHP rates, and a custom or weekly base schedule with time ranges. In backend mode, that listing, base schedule, and calendar date/time overrides sync and appear across accounts. The inbox checks for new requests while the app is active; sitters can also refresh manually, then accept or decline. The API rechecks availability and capacity at acceptance and reserves occupied care days, including overnight spillover. Future accepted bookings block changes to their calendar dates or booking-relevant listing fields.

## Business flow

`Choose pet business → Complete business profile and services → Business home / Settings`

Business owners can save a name, description, address, images, and services. In backend mode, text details and signed business/service image URLs appear to authenticated accounts across devices after the owner saves them. In local mode, the listing appears only on this device. A business cannot review itself.

## Data and UI boundary

With backend variables configured, owner/pet profiles, private owner-only pet photos, active role, sitter listings and schedules, bookings and sitter ratings, business details and images, and business reviews sync under a Supabase Auth account. The API saves pet photo paths; files live in private Supabase Storage and are excluded from booking details. Business and service images live in a separate private bucket readable by authenticated users. Without backend variables, all records remain local. There are no built-in listings on a fresh database or local installation. Cross-device booking changes are checked every 30 seconds while the app is active and when it returns to the foreground; manual refresh is available. There is no push notification or background delivery. The UI must keep that distinction clear and provide loading, validation, save-error, and retry states.

The repository includes account authentication and owner, sitter, booking, and business API flows. It does not contain notifications, chat, payments, or independent identity or care verification. Do not represent these as active capabilities in frontend copy. `src/app/` owns routes, `src/features/` owns screens and behavior, `src/components/` holds shared controls, and `src/styles/global.ts` holds brand values. See [SKILLS.md](../SKILLS.md) for the detailed code map.
