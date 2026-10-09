# Petsy owner MVP

Petsy helps a pet owner find a suitable person for care and prepare a clear request. The first release stays focused on that decision. The interview notes emphasize trust, multi-pet households, and stays longer than a week, so those details are visible before an owner writes a care plan.

## Screen flow

`Welcome → Home → Find care → Sitter profile → Care plan → Saved care plans`

- **Welcome** introduces the brand and has one primary action.
- **Home** offers a direct path to sitters, common care needs, and saved plans.
- **Find care** searches by name, area, or care need; filters by pet type, care type, multi-pet capacity, and longer stays.
- **Sitter profile** shows location, experience, care approach, household capacity, stay length, introduction preference, and service rates. It does not show ratings or verification claims.
- **Care plan** captures pets, service, dates, routine, and notes. Saving a plan persists it on this device. It does not contact a sitter or confirm a booking.
- **Saved care plans** lets owners review and remove local drafts.

Grooming, shopping, payments, reviews, live availability, and sitter onboarding are outside this MVP. Adding these to Home now would create dead ends and dilute the matching journey.

## Frontend organization

```text
src/app/                 Expo Router routes and root providers only
src/features/welcome/    First-launch-facing welcome view
src/features/home/       Owner dashboard
src/features/sitters/    Search, cards, profiles, seed records, types
src/features/requests/   Care form, saved plans, local store
src/components/          Shared navigation, branding, and controls
src/styles/global.ts     Single source for color, spacing, radii
assets/branding/         Minimal paw app icon, adaptive icon, and splash mark
```

The list routes use `src/app/sitters.tsx` and `src/app/requests.tsx` alongside their detail folders. This keeps Expo Router's SDK 57 typed routes stable on Windows while preserving the usual `/sitters` and `/requests` URLs.

The four sitter records are **seed data for frontend development**. Their biographies, capacities, and PHP rates are illustrative. Before a public release, replace them with consented sitter records and confirmed prices. Keep the app copy natural, while making the data provenance explicit in engineering documentation.

## Backend connection

The proposed React Native + Express + Supabase/PostgreSQL stack is viable. Express is extra work, not an automatic efficiency gain: the present frontend needs no server, and simple live listings could use Supabase directly with strict row-level security. Express earns its place when Petsy adds request-state rules, sitter screening, moderation, or payments. If the team chooses Express, React Native should call its HTTPS API through a small client/repository layer. Express should validate requests, enforce owner and sitter permissions, and read/write PostgreSQL. Supabase Auth can provide user identity; the server must verify access tokens and never ship a service-role key in the mobile bundle. Avoid having the app write the same records through both Supabase and Express.

The first API can stay small: `GET /sitters`, `GET /sitters/:id`, `POST /care-requests`, and `GET /care-requests/me`. Replace `sampleSitters.ts` with API reads and replace the local `RequestStore` save operation with a server submission. A request should only be shown as **sent** after the API confirms it. Identity checks, reviews, availability, and payments need their own real processes before the UI can claim them.
