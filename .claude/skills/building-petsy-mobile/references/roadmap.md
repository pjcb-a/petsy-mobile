# Integration roadmap

The owner, sitter, booking, and business backend slices are implemented in `backend/`. This file records remaining work and the live verification that still needs database credentials.

## Current state

- Three role workspaces with profile setup, pet management, sitter listings and availability, booking requests and ratings, and a business listing and review UI.
- When configured, Supabase Auth sessions and the Express API persist account identity, active role, owner/pet text and photo paths, sitter listings, base schedules and date/time overrides, booking requests/statuses and ratings, business details and image paths, and business reviews in PostgreSQL. Storage holds the image files. Ordered SQL migrations, example environment files, and API tests are in `backend/`.
- A fresh database has no built-in sitter, business, booking, or review records. Sitter and business discovery work across accounts; remote sitter listings can receive requests. Accepted-booking occupancy appears in shared calendars. Pet photos use a private owner-only Storage bucket after migration 0006; business/service images use an authenticated-readable bucket after migration 0007.
- Booking creation and acceptance validate effective availability, service, pet capacity, and overnight spillover on the server. Acceptance writes unique occupied care days in one PostgreSQL transaction. Migration 0008 adds per-row booking revisions; the API checks their account-scoped sum and count so a later commit with a lower assigned sequence value is still detected. Active-app checks every 30 seconds and on foreground return reload changed bookings, occupancy, and sitter ratings. Manual refresh remains available; no background or push delivery exists. The SQL has not been exercised against a live database without supplied credentials.

## Next integration phases

1. Supply environment values, apply migrations 0001–0008, and run two-account device tests against Supabase PostgreSQL and Storage. Verify pet photo upload and owner-only access; business/service image cross-account viewing and owner-only writes; replacement/deletion; concurrent overlapping booking acceptance; role changes, cancellation, overnight occupancy, ratings, and foreground booking checks. Define any Naga City service boundary before enforcing it.
2. Reconcile or explicitly discard legacy local records per user choice; never upload fixture data silently.

## Frontend checks

1. Check each role's first-run, saved-data, empty, loading, error, and reset states on Android, iOS, and web. Verify small screens, keyboard behavior, safe areas, and touch targets.
2. Add focused tests when changing booking transitions, date and overnight calculations, profile completeness, review restrictions, data migrations, or persistence recovery. `scripts/verify-local-reset.cjs` covers reset behavior; backend API tests run through `npm test` in `backend/`.
3. Keep existing local records readable as the frontend evolves. Preserve migrations for older profiles, booking drafts, sitter IDs, and availability keys, and remove old fixture records where identifiable.
4. Keep labels and actions aligned with working frontend behavior. Local-mode bookings remain on one device; backend-mode bookings sync after an active-app check or manual refresh. A role switch does not imply sign-in to a separate account.

For each change, inspect the affected source and run the required checks in `AGENTS.md`; for backend changes run the checks in `backend/README.md`.
