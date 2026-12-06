This is an Expo/React Native mobile application. Prioritize mobile-first patterns, performance, and cross-platform compatibility.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo, EAS, or React Native API:

1. Read the major version of the `expo` package in `package.json`.
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

## Commands

Use `bunx` instead of `npx` if the project uses bun (`bun.lock` present).

```bash
npx expo install <package>  # ALWAYS use instead of npm/yarn/pnpm/bun add — resolves SDK-compatible versions
npx expo start              # start the dev server
npx expo lint               # lint
npx tsc --noEmit            # typecheck
npx expo-doctor             # diagnose dependency and config issues
npx expo install --fix      # fix incompatible package versions
```

Run lint and typecheck before declaring any task done.

## Navigation & Routing

- Use **Expo Router** for all navigation. Routes live in `src/app/` — every file there is a screen, `_layout.tsx` files define navigators. Keep non-route code (components, hooks, utils) outside `src/app/`.
- Import `Link`, `router`, and `useLocalSearchParams` from `expo-router`.
- Docs: https://docs.expo.dev/router/introduction.md

## Building with EAS

Use EAS to build, sign, and submit the app in the cloud (`eas build`, `eas submit`) and to ship over-the-air updates (`eas update`) — no local Xcode or Android Studio required. Run EAS CLI as `bunx eas-cli <command>` in Bun projects, or `npx eas-cli@latest <command>` otherwise; substitute that for bare `eas` in docs examples.
Docs: https://docs.expo.dev/eas/index.md

## Rules

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library with native code, the app needs a development build: `npx expo run:ios|android` locally, or `eas build --profile development`.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md

## Project-specific app guidance

Read the current task and relevant documentation before source files. Use [docs/v2/README.md](docs/v2/README.md) as the V2 index; read only the sections needed for the requested phase. Approved [business rules](docs/v2/requirements/business-rules.md) govern V2 target behavior. [SKILLS.md](SKILLS.md), [docs/mvp-direction.md](docs/mvp-direction.md), and relevant `.claude/skills/building-petsy-mobile/` references describe the current implementation. Report conflicts between them and approved V2 requirements; do not silently resolve or implement speculative policy.

## Token efficiency

- Use targeted repository searches; follow imports and dependencies only when relevant. Avoid generated files, dependencies, build artifacts, and unrelated assets.
- Do not reread unchanged files in one task. Reuse existing components, utilities, hooks, services, types, and layouts; avoid duplicate requirements, unnecessary abstractions, and new dependencies.
- Use surgical patches. Run targeted tests during implementation and broader regression checks at milestones. Investigate command failures before repeating them. Never trade correctness, authorization, or necessary testing for token savings.
- Keep reports concise and update the compact [V2 progress handoff](docs/v2/planning/progress.md) when working on a V2 phase.

## Code editing

- Prefer the smallest correct change over complete file replacements.
- Preserve unrelated code and existing functionality. Avoid unnecessary refactoring, formatting, or dependency installation.
- Never overwrite uncommitted user changes.

## Development workflow

- Inspect before editing; implement only the requested phase. Use approved business requirements as the source of truth and do not implement unresolved decisions.
- Verify that phase's [acceptance criteria](docs/v2/planning/acceptance.md), run focused validation, and review Git diffs for accidental modifications. Never claim a test passed unless it was executed.
- Treat local builds and mocked tests as staging evidence; verify migrations, real authorization, and device flows before claiming V2 release readiness. Use the [migration runbook](docs/v2/planning/supabase-migration-runbook.md) for ordered database checks.

## Git safety

- Check Git status before changing files and never discard existing work.
- Investigate large diffs caused by line-ending conversions or formatting.
- Do not commit, reset, clean, or force-push unless explicitly requested.

## Response format

Report only: files changed, changes implemented, validation results, and remaining issues.
