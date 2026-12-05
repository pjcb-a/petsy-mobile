---
name: building-petsy-mobile
description: Implements and maintains Petsy's production marketplace flows in Expo Router and Express/PostgreSQL. Use when changing account onboarding, role workspaces, profiles, sitter availability, bookings, business listings or reviews, persistence, API behavior, or related mobile UI.
---

# Building Petsy mobile

Start with the repository's `AGENTS.md`. Confirm the installed Expo major version and consult its versioned docs before changing Expo or React Native APIs. The npm lockfile is authoritative; this project has no Bun lockfile.

The flows below describe the current implementation. For V2 changes, read [`docs/v2/README.md`](../../../docs/v2/README.md) and the requested phase's approved requirements before treating current workspace behavior as a target rule.

## Work through a feature

1. Trace the affected route in `src/app/`, feature screen, model or utility, provider, and API route. Check first-time and returning owner, sitter, business, and visitor behavior on Android, iOS, and web where relevant. The app opens to the public visitor catalog; lists and profiles stay browsable without login. A sitter request or business inquiry prompts the existing auth form at the action, preserves the chosen listing through sign-in and owner setup, then resumes the action. One authenticated account can use customer and provider workspaces. Starting a new provider workspace requires an intentional confirmation and the profile form; reopening a completed workspace uses its saved profile.
2. Read the relevant reference below before editing cross-feature behavior. Keep route files small; put screens, components, hooks, and rules outside `src/app/`.
3. Require all three `EXPO_PUBLIC_` variables for the app; missing configuration must never fall back to a local account. Preserve stored-data parsing and migration paths, loading and retry states, and accurate wording for what syncs. Persist active-workspace changes through the API, retain each saved profile under the same verified account ID, and keep actor checks in the API for backend-owned records. Apply SQL migrations in numeric order, including 0009 for private business inquiries and 0010 for the private email outbox. Pet photos use private owner-only `petsy-pet-photos` after migration 0006; the owner API stores checked paths with `imageUri: null`, and booking details omit both. Business and service images use authenticated-readable `petsy-business-images` after migration 0007; the business API stores owner-checked paths with empty `imageUris`. Legacy local images upload only on an explicit profile save. Sitter schedules, date overrides, bookings, occupied dates, and ratings sync through the API. A sitter booking must use the verified owner account, a saved owner/pet profile, and the server's current sitter schedule. Preserve the transaction and unique-occupancy guard when changing acceptance logic. Business inquiries use the verified owner profile, listed service, and private business inbox; they do not reserve a service or guarantee a reply. Migration 0008 adds per-row booking revisions; the API sums all visible revisions and returns the count so out-of-order transaction commits still trigger a reload. The app checks bookings every 30 seconds while active and on foreground return, with manual refresh and retry on failure. The backend sends queued transactional event emails through private SMTP configuration; scheduled booking reminders and push notifications are not implemented.
4. Verify the affected flow with real account data where credentials and migrated database are available. Cover empty, loading, success, error, retry, cross-account, and forbidden-action states. Run `npx expo lint` and `npx tsc --noEmit` before declaring work done. For backend changes, also run `npm run typecheck`, `npm test`, and `npm run build` in `backend/`. If legacy local reset behavior changes, run `node scripts/verify-local-reset.cjs`. Never claim full production readiness from simulated API tests alone.

## References

- Read [architecture](references/architecture.md) for routes, provider dependencies, storage ownership, design tokens, and platform configuration.
- Read [domain rules](references/domain-rules.md) for role gates, booking and availability logic, reviews, local persistence, and wording boundaries.
- Read the [roadmap](references/roadmap.md) when planning integration work. Read [`backend/README.md`](../../../backend/README.md) for environment, migration, and API setup.

`docs/mvp-direction.md` summarizes the current frontend flows. Verify current behavior in `src/` before relying on any summary.
