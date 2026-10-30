---
name: building-petsy-mobile
description: Implements and maintains Petsy's Expo Router mobile app. Use when changing role workspaces, profiles, sitter availability, bookings, business listings or reviews, local persistence, or related mobile UI.
---

# Building Petsy mobile

Start with the repository's `AGENTS.md`. Confirm the installed Expo major version and consult its versioned docs before changing Expo or React Native APIs. The npm lockfile is authoritative; this project has no Bun lockfile.

## Work through a feature

1. Trace the affected route in `src/app/`, feature screen, model or utility, and provider. Check behavior in all three roles and on Android, iOS, and web where relevant.
2. Read the relevant reference below before editing cross-feature behavior. Keep route files small; put screens, components, hooks, and rules outside `src/app/`.
3. Preserve stored-data parsing and migration paths, loading and retry states, and honest local-only wording. Change domain validation where the data is committed as well as where the UI collects it when the rule must hold in both places.
4. Verify the affected flow. Run `npx expo lint` and `npx tsc --noEmit` before declaring work done. If local reset behavior changes, also run `node scripts/verify-local-reset.cjs`.

## References

- Read [architecture](references/architecture.md) for routes, provider dependencies, storage ownership, design tokens, and platform configuration.
- Read [domain rules](references/domain-rules.md) for role gates, booking and availability logic, reviews, local persistence, and wording boundaries.
- Read the [frontend roadmap](references/roadmap.md) when planning frontend fixes or checking remaining quality work.

`docs/mvp-direction.md` summarizes the current frontend flows. Verify current behavior in `src/` before relying on any summary.
