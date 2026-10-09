# Petsy MVP flow

Petsy opens on a welcome screen, then asks whether the person is using the app as a pet owner or pet sitter. Each role has a required profile setup before entering its workspace. Settings can edit either profile or switch roles. This is a local role choice, not authentication or identity verification.

## Owner flow

`Welcome → Choose role → Owner profile → Home → Sitters → Sitter profile and availability → Booking form → Receipt → Booking status → Reliability rating after care`

Owners enter their name, address, pet count, pet details, and care needs. They can optionally mark individual preferred care dates or a repeating weekly pattern. These are profile preferences; the booking form still asks for exact dates for each request. The form pre-fills profile details and validates contact details, pets, dates, sitter capacity, and unavailable dates. The receipt and Bookings page show a pending status. A sitter response changes that status to accepted or declined. Once an accepted booking's end date has passed, the owner can save one 1–5 reliability rating and optional comment. Unrated sitters show no score. The booking form and status view contain clear verification and chat placeholders; neither feature sends messages or proves identity.

## Sitter flow

`Welcome → Choose role → Sitter listing → Sitter home → Requests / Calendar / Settings`

The local sitter workspace uses one fixed local identity. Sitters configure their name, service area, description, care approach, pet types, experience, pet capacity, overnight stay limit, introduction preference, offered services, and per-service PHP rates. A small home screen previews this owner-facing listing and links to editing, requests, and availability. Setup can leave availability open, choose individual available dates, or repeat selected weekdays. The calendar allows day-by-day overrides. The combined availability appears on the owner-facing sitter profile and is checked during booking and acceptance. Requests show the owner's supplied address, contact, and pet details. The sitter can accept or decline a pending request and see their locally recorded reliability score. This is not account authentication.

## Data and delivery boundary

Profiles, bookings, ratings, active role, and availability are saved with AsyncStorage on this device. A booking entered in owner mode appears in sitter mode on the same device. It is **not delivered to another device or real sitter**, so the UI says "request recorded" rather than claiming it was sent over a network. The UI displays load, validation, and save errors with retry paths. Existing care request drafts and blocked dates are migrated; drafts remain unsent.

The four sitter profiles and PHP rates are seed records for development. Once a sitter completes their own listing, its services, prices, limits, and public details replace the first seed record's values. Previously saved local sitter profiles without these new fields return to listing setup rather than inheriting a seed sitter's prices. Local ratings cannot be treated as public reputation or fraud-resistant reviews. Before a public release, replace the remaining seeded profiles with consented profiles and confirmed rates, and add authenticated accounts plus server-enforced rating eligibility. Avoid verification badges, payments, or live chat until those services are real.

## Frontend organization

```text
src/app/                    Expo Router routes and role gates
src/features/roles/         Role selection and local role state
src/features/profiles/      Role profiles and optional schedule picker
src/features/home/          Owner home
src/features/sitters/       Search, profiles, seed records
src/features/bookings/      Booking form, receipt, status, local store
src/features/availability/  Calendar, date utilities, local store
src/features/sitterWorkspace/  Sitter home, requests, and calendar screens
src/features/settings/      Role switching, safety and data information
src/components/             Shared navigation, branding, and controls
src/styles/global.ts        Brand colors, spacing, typography, radii
```

The old `/requests` URLs redirect to `/bookings` so existing links keep working.

## Backend connection

React Native, Express, and Supabase/PostgreSQL remain viable. Before claiming cross-device request delivery, add authentication and server-owned booking state. The mobile app should call an HTTPS API; Express should verify identity, authorize owner and sitter actions, validate availability and booking transitions, and persist them in PostgreSQL. The client should show “sent” only after the API confirms delivery. Availability must be fetched from the server and checked again during request submission; a local calendar alone cannot prevent double bookings. In-app chat and identity verification need separate real services and policies.
