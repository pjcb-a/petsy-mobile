# Frontend roadmap

This file covers the current app and frontend quality work only. It does not prescribe a backend.

## Current state

- Three local roles with profile setup, pet management, sitter listings and availability, booking requests and ratings, and a business listing and review UI.
- A fresh installation has no built-in sitter, business, booking, or review records. Setup and discovery have empty states. Records persist with AsyncStorage on the device.
- Booking submission and sitter acceptance check local availability and accepted-booking conflicts. Status changes and reviews are stored locally.

## Remaining frontend priorities

1. Check each role's first-run, saved-data, empty, loading, error, and reset states on Android, iOS, and web. Verify small screens, keyboard behavior, safe areas, and touch targets.
2. Add focused tests when changing booking transitions, date and overnight calculations, profile completeness, review restrictions, data migrations, or persistence recovery. `scripts/verify-local-reset.cjs` covers reset behavior; the repository has no conventional test suite yet.
3. Keep existing local records readable as the frontend evolves. Preserve migrations for older profiles, booking drafts, sitter IDs, and availability keys, and remove old fixture records where identifiable.
4. Keep labels and actions aligned with working frontend behavior. A locally recorded booking must not imply delivery to another device; a role switch must not imply sign-in to a separate account.

For each frontend change, inspect the affected source and run the required lint and typecheck commands in `AGENTS.md`.
