---
name: building-petsy-mobile
description: Implements and maintains Petsy's Expo Router app and Express/PostgreSQL integration. Use when changing role workspaces, profiles, sitter availability, bookings, business listings or reviews, persistence, API behavior, or related mobile UI.
---

# Building Petsy mobile

Start with the repository's `AGENTS.md`. Confirm the installed Expo major version and consult its versioned docs before changing Expo or React Native APIs. The npm lockfile is authoritative; this project has no Bun lockfile.

## Work through a feature

1. Trace the affected route in `src/app/`, feature screen, model or utility, and provider. Check behavior in all three roles and on Android, iOS, and web where relevant.
2. Read the relevant reference below before editing cross-feature behavior. Keep route files small; put screens, components, hooks, and rules outside `src/app/`.
3. Check whether all three `EXPO_PUBLIC_` variables activate the backend. Preserve stored-data parsing and migration paths, loading and retry states, and accurate wording for what syncs. Put authoritative validation and actor checks in the API for backend-owned records. Apply SQL migrations in numeric order. Pet photos use private owner-only `petsy-pet-photos` after migration 0006; the owner API stores checked paths with `imageUri: null`, and booking details omit both. Business and service images use authenticated-readable `petsy-business-images` after migration 0007; the business API stores owner-checked paths with empty `imageUris`. Local images upload only on an explicit profile save. In backend mode, sitter schedules, date overrides, bookings, occupied dates, and ratings sync through the API. A booking must use the verified owner account, a saved owner/pet profile, and the server's current sitter schedule. Preserve the transaction and unique-occupancy guard when changing acceptance logic. Migration 0008 adds per-row booking revisions; the API sums all visible revisions and returns the count so out-of-order transaction commits still trigger a reload. The app checks every 30 seconds while active and on foreground return, with manual refresh and retry on failure. There is no background delivery or push notification.
4. Verify the affected flow. Run `npx expo lint` and `npx tsc --noEmit` before declaring work done. For backend changes, also run `npm run typecheck`, `npm test`, and `npm run build` in `backend/`. If local reset behavior changes, run `node scripts/verify-local-reset.cjs`.

## References

- Read [architecture](references/architecture.md) for routes, provider dependencies, storage ownership, design tokens, and platform configuration.
- Read [domain rules](references/domain-rules.md) for role gates, booking and availability logic, reviews, local persistence, and wording boundaries.
- Read the [roadmap](references/roadmap.md) when planning integration work. Read [`backend/README.md`](../../../backend/README.md) for environment, migration, and API setup.

`docs/mvp-direction.md` summarizes the current frontend flows. Verify current behavior in `src/` before relying on any summary.
