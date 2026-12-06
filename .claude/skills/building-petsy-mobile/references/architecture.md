# Current architecture

Use this map to locate code, then inspect the current implementation before editing. All paths are repository-relative.

## Runtime and navigation

- `package.json` selects Expo SDK 57, React Native 0.86, React 19, and `expo-router/entry`. `package-lock.json` is the package lock. `tsconfig.json` enables strict TypeScript and maps `@/*` to `src/*`.
- `app.json` enables typed routes and the React Compiler, configures the splash screen, image picker, date picker, branding, and static web output. Native directories are generated and ignored; configure native behavior through Expo config and plugins.
- `src/app/_layout.tsx` loads fonts and splash state, then nests `SafeAreaProvider → AuthProvider → RoleProvider → ProfileProvider → SitterDirectoryProvider → AvailabilityProvider → BookingProvider → NotificationProvider → BusinessDirectoryProvider → BusinessReviewsProvider → Stack`. The provider order reflects the hooks they use. The account workspace remounts when the authenticated user changes, clearing the previous account's in-memory records.
- `src/app/` contains Expo Router route wrappers. `src/features/roles/RoleGate.tsx` redirects to role selection, profile setup, or the active workspace as needed. `src/components/navigation/AppTabBar.tsx` renders role-specific navigation.

## Route map

| Area | Routes | Screen code |
| --- | --- | --- |
| Visitor entry and setup | `/`, `/browse`, `/about`, `/sign-in`, `/choose-role`, `/setup-profile` | `welcome/`, `auth/`, `roles/`, `profiles/` |
| Owner | `/home`, `/pets`, `/settings` | `home/`, `profiles/`, `settings/` |
| Sitter discovery | `/sitters`, `/sitters/[id]` | `sitters/` |
| Bookings | `/bookings`, `/bookings/new/[id]`, `/bookings/receipt/[id]`, `/bookings/status/[id]`, `/bookings/rate/[id]` | `bookings/` |
| In-app notifications | Shared authenticated header modal; no route | `notifications/` |
| Business discovery and contact | `/stores`, `/stores/[id]`, `/stores/[id]/review`, `/stores/[id]/inquire`, `/inquiries` | `businesses/` |
| Sitter workspace | `/sitters/home`, `/sitters/inbox`, `/sitters/calendar` | `sitterWorkspace/` |
| Business workspace | `/business/home`, `/business/inquiries` | `businesses/` |

`/requests` and `/requests/[id]` are legacy redirects to booking routes. Keep them working when changing URLs.

## Feature ownership

- `src/features/auth/AuthStore.tsx` and `src/lib/`: Supabase session, backend configuration, and authenticated API requests when all three `EXPO_PUBLIC_` variables are supplied.
- `src/features/roles/RoleStore.tsx`: active workspace and account ID. `WorkspaceOptions.tsx` presents provider enrollment, confirmation, and reopening saved workspaces. `marketplaceIntent.ts` carries a selected sitter or business through sign-in, owner setup, and the action route. Express persists the active workspace under the same account. Older device-local code remains for legacy data but is not the production account path.
- `src/features/profiles/ProfileStore.tsx`: owner, sitter, and business profiles, completeness checks, parsing, and migrations. Backend mode reads/saves owner/pet, sitter listing/base schedule, and business details/image paths through Express. `petPhotoStorage.ts` uploads pet files to private owner-only Supabase Storage; `businessImageStorage.ts` uploads business/service images to an authenticated-readable bucket. `src/lib/storageImages.ts` shares file upload, signed URL, and deletion logic.
- `src/features/availability/AvailabilityStore.tsx`: effective sitter schedule, per-date overrides, time slots and ranges. Backend mode reads and writes overrides through the API; local mode keeps account-scoped device storage. `dates.ts` and `timeSlots.ts` hold date/time primitives.
- `src/features/bookings/BookingStore.tsx`: booking records and lifecycle mutations. Backend mode reads and writes through Express and checks a participant-scoped revision every 30 seconds while active and on foreground return. A changed revision reloads bookings, occupancy, and sitter ratings. Local mode retains account-scoped device storage. `BookingForm.tsx`, `bookingDates.ts`, and the sitter inbox provide client guidance, while the API validates booking commitments.
- `src/features/notifications/NotificationStore.tsx`: unread and pending badge state for the active account workspace. Sitter pending requests come from the complete booking store; business pending inquiries and unread notifications come from account-scoped API counts. The store refreshes on booking changes and foreground return. The shared header button opens `NotificationsModal.tsx` without changing routes.
- `src/features/businesses/`: business model, form, directory, filtering, review eligibility, inquiry form and lists, and review store. `BusinessDirectoryStore.tsx` loads backend listings in configured mode; `useBusinesses.ts` reads the directory for cards and details.
- `src/features/sitters/`: sitter model, filters, discovery, and profile presentation. `SitterDirectoryStore.tsx` loads backend listings and rating summaries in configured mode; `useSitters.ts` reads the directory. `localSitter.ts` defines the current account's UI ID; API records use `sitter-<account UUID>`. Other accounts' listings can receive booking requests.
- `src/features/settings/resetLocalData.ts`: clears local app records with rollback on failure. `scripts/verify-local-reset.cjs` checks reset isolation and retry.
- `src/components/` and `src/styles/global.ts`: shared controls, brand, colors, spacing, typography, radii, and layout values. Use these before adding one-off values.

## Persistence and platform edges

Without backend configuration, legacy app records use `@react-native-async-storage/async-storage`; the production app reports missing configuration instead of creating a local account. With backend configuration, Supabase Auth persists its session through `expo-sqlite`; Express/PostgreSQL owns active workspace, owner/pet text and photo paths, sitter profiles, base schedules and date/time overrides, bookings and sitter ratings, business text/services/image paths, business inquiries, business reviews, inquiry handling, and in-app notifications. Pet files use private owner-only Supabase Storage; business images are readable by authenticated accounts with owner-folder write policies. Legacy local images remain readable until an explicit save. Local booking writes are serialized through an in-memory queue. `src/features/settings/resetLocalData.ts` applies only to the legacy local mode.

`src/features/profiles/pickProfileImage.ts` handles image persistence differently on native and web; inspect both paths before changing photo flows. Backend mode uploads selected photos with `src/lib/storageImages.ts`, signs paths for 24-hour display, and passes only paths plus null/empty URIs through the APIs. The booking API strips pet photo paths. Replacement/deletion cleanup is queued in account-scoped storage and retried on profile load. `src/features/availability/TimeWheelPicker.native.tsx` and `.web.tsx` contain platform-specific controls.

`backend/` is a separate TypeScript package with Express routes, Supabase Auth token verification, a PostgreSQL pool, and SQL migrations. `backend/src/app.ts` configures Express and registers routes. `backend/src/infrastructure/` holds environment config, database access, authentication, health checks, and SMTP outbox delivery. `backend/src/modules/accounts/` handles account roles; `owners/` handles owner and pet profiles; `sitters/` handles sitter listings and date overrides; `bookings/` handles bookings, occupancy, ratings, and revisions; and `businesses/` handles business listings, reviews, and private inquiries. Each module keeps routes, schemas, rules where needed, and tests together. `backend/src/modules/bookings/rules.ts` holds authoritative time, schedule, capacity, and overnight rules. `0005_bookings.sql` introduced one occupancy row per sitter and care date; `0013_sitter_scheduling_foundation.sql` added appointment records and `0014_interval_booking_occupancy.sql` permits nonconflicting appointments on one date. `0006_private_pet_photos.sql` and `0007_business_images.sql` set the Storage buckets and policies; `0008_booking_revisions.sql` adds monotonic revisions; `0009_business_inquiries.sql` stores private customer messages; `0010_email_notifications.sql` adds the transactional email outbox; `0011_navigation_notifications.sql` adds inquiry handling and in-app notifications. Apply migrations in order after environment values are supplied; no real credentials belong in the repository.

`backend/src/modules/notifications/` serves active-workspace notifications, unread totals, and read actions. Booking and inquiry triggers create these notifications in the same transaction as their events.

## Existing documentation

`docs/mvp-direction.md` summarizes the current three-role frontend behavior, and `README.md` contains run commands. Use current source for implementation facts.
