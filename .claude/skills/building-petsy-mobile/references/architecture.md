# Current architecture

Use this map to locate code, then inspect the current implementation before editing. All paths are repository-relative.

## Runtime and navigation

- `package.json` selects Expo SDK 57, React Native 0.86, React 19, and `expo-router/entry`. `package-lock.json` is the package lock. `tsconfig.json` enables strict TypeScript and maps `@/*` to `src/*`.
- `app.json` enables typed routes and the React Compiler, configures the splash screen, image picker, date picker, branding, and static web output. Native directories are generated and ignored; configure native behavior through Expo config and plugins.
- `src/app/_layout.tsx` loads fonts and splash state, then nests `SafeAreaProvider → RoleProvider → ProfileProvider → AvailabilityProvider → BookingProvider → BusinessReviewsProvider → Stack`. The provider order reflects the hooks they use.
- `src/app/` contains Expo Router route wrappers. `src/features/roles/RoleGate.tsx` redirects to role selection, profile setup, or the active workspace as needed. `src/components/navigation/AppTabBar.tsx` renders role-specific navigation.

## Route map

| Area | Routes | Screen code |
| --- | --- | --- |
| Entry and setup | `/`, `/choose-role`, `/setup-profile` | `welcome/`, `roles/`, `profiles/` |
| Owner | `/home`, `/pets`, `/settings` | `home/`, `profiles/`, `settings/` |
| Sitter discovery | `/sitters`, `/sitters/[id]` | `sitters/` |
| Bookings | `/bookings`, `/bookings/new/[id]`, `/bookings/receipt/[id]`, `/bookings/status/[id]`, `/bookings/rate/[id]` | `bookings/` |
| Business discovery | `/stores`, `/stores/[id]`, `/stores/[id]/review` | `businesses/` |
| Sitter workspace | `/sitters/home`, `/sitters/inbox`, `/sitters/calendar` | `sitterWorkspace/` |
| Business workspace | `/business/home` | `businesses/` |

`/requests` and `/requests/[id]` are legacy redirects to booking routes. Keep them working when changing URLs.

## Feature ownership

- `src/features/roles/RoleStore.tsx`: active role and one device-local account ID.
- `src/features/profiles/ProfileStore.tsx`: owner, sitter, and business profiles, completeness checks, parsing, and migrations. `src/features/profiles/` also owns pet forms and image selection.
- `src/features/availability/AvailabilityStore.tsx`: sitter schedule, per-date overrides, time slots and ranges. `dates.ts` and `timeSlots.ts` hold date/time primitives.
- `src/features/bookings/BookingStore.tsx`: booking records and lifecycle mutations. `BookingForm.tsx`, `bookingDates.ts`, and the sitter inbox coordinate availability validation.
- `src/features/businesses/`: business model, form, directory, filtering, review eligibility, and review store. `useBusinesses.ts` exposes the saved local business when present.
- `src/features/sitters/`: sitter model, filters, discovery, and profile presentation. `useSitters.ts` exposes the completed local sitter listing; `localSitter.ts` defines its stable ID.
- `src/features/settings/resetLocalData.ts`: clears local app records with rollback on failure. `scripts/verify-local-reset.cjs` checks reset isolation and retry.
- `src/components/` and `src/styles/global.ts`: shared controls, brand, colors, spacing, typography, radii, and layout values. Use these before adding one-off values.

## Persistence and platform edges

All app records are stored with `@react-native-async-storage/async-storage`. Each provider validates saved JSON and exposes load/error/retry state. Booking and review writes are serialized through an in-memory queue. `src/features/settings/resetLocalData.ts` clears saved app data while preserving the local account ID and attempts rollback on failure.

`src/features/profiles/pickProfileImage.ts` handles image persistence differently on native and web; inspect both paths before changing photo flows. `src/features/availability/TimeWheelPicker.native.tsx` and `.web.tsx` contain platform-specific controls. The current app has no API client or backend.

## Existing documentation

`docs/mvp-direction.md` summarizes the current three-role frontend behavior, and `README.md` contains run commands. Use current source for implementation facts.
