# Integration roadmap

The owner, sitter, booking, and business backend slices are implemented in `backend/`. This file records remaining work and the live verification that still needs database credentials.

This is the **current implementation** integration checklist. For the V2 target and phase priority, use the [V2 roadmap](../../../../docs/v2/planning/roadmap.md).

## Current state

- Public visitor catalog at app launch, then three account workspaces with profile setup, pet management, sitter listings and availability, booking requests and ratings, business listings, private inquiries, and reviews. Sitter booking and business inquiry actions carry the selected listing through sign-in and owner setup.
- When configured, Supabase Auth sessions and the Express API persist account identity, active role, owner/pet text and photo paths, sitter listings, base schedules and date/time overrides, booking requests/statuses and ratings, business details and image paths, private business inquiries, and business reviews in PostgreSQL. Storage holds the image files. Ordered SQL migrations, example environment files, and API tests are in `backend/`.
- A fresh database has no built-in sitter, business, booking, or review records. Sitter and business discovery work across accounts; remote sitter listings can receive requests. Accepted-booking occupancy appears in shared calendars. Pet photos use a private owner-only Storage bucket after migration 0006; business/service images use an authenticated-readable bucket after migration 0007.
- Booking creation and acceptance validate effective availability, service, pet capacity, interval conflicts, and overnight spillover on the server. Migration 0014 allows nonconflicting appointments to share a care date. Migration 0008 adds per-row booking revisions; the API checks their account-scoped sum and count so a later commit with a lower assigned sequence value is still detected. Active-app checks every 30 seconds and on foreground return reload changed bookings, occupancy, and sitter ratings. Manual refresh remains available; no background or push delivery exists. The SQL has not been exercised against a live database without supplied credentials.

## Next integration phases

1. Supply environment values, apply migrations 0001–0011, and run owner, sitter, and business workspace tests under one account plus two-account tests against Supabase PostgreSQL and Storage. Verify public browsing, login handoff back to a selected sitter booking or business inquiry, provider setup, active-workspace persistence, reopening saved profiles, owner-only booking/review/inquiry actions, private inquiry inbox and email visibility, event email delivery and CTA links, in-app notification counts and reads, pet photo access; business/service image cross-account viewing and owner-only writes; replacement/deletion; concurrent overlapping booking acceptance; cancellation, overnight occupancy, ratings, and foreground booking checks. Define any Naga City service boundary before enforcing it. Confirm serverless outbox retry behavior and deployment SMTP settings; scheduled booking reminders are not in scope.
2. Reconcile or explicitly discard legacy local records per user choice; never upload fixture data silently.

## Frontend checks

1. Check each role's first-run, saved-data, empty, loading, error, and reset states on Android, iOS, and web. Verify small screens, keyboard behavior, safe areas, and touch targets.
2. Add focused tests when changing booking transitions, date and overnight calculations, profile completeness, review restrictions, data migrations, or persistence recovery. `scripts/verify-local-reset.cjs` covers reset behavior; backend API tests run through `npm test` in `backend/`.
3. Keep existing local records readable as the frontend evolves. Preserve migrations for older profiles, booking drafts, sitter IDs, and availability keys, and remove old fixture records where identifiable.
4. Keep labels and actions aligned with working account-backed behavior. Booking changes sync after an active-app check or manual refresh. Provider entry must lead to the saved profile form and reopening must retain prior data. Do not add fabricated reviews or claims about unsupported checkout or push delivery.

For each change, inspect the affected source and run the required checks in `AGENTS.md`; for backend changes run the checks in `backend/README.md`.
