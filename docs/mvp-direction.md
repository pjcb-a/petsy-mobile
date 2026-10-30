# Petsy frontend direction

Petsy has three local workspaces: pet owner, pet sitter, and pet business. Role choice and profile setup happen before entering a workspace. Role switching is a local app action, not a separate account sign-in.

## Owner flow

`Welcome → Choose owner → Complete profile and pets → Home → Browse sitters or businesses`

Owners can manage pet details, view sitter listings created in this installation, choose a service and available dates, and record a booking request. The booking form checks contact details, pets, sitter capacity, date and time availability, and accepted-booking conflicts. A recorded request appears in Bookings and in the local sitter inbox. Owners can track status, cancel an eligible request, confirm accepted care as complete, and leave one sitter rating. Business profiles created in this installation appear in the business directory. Business reviews require a complete owner profile and cannot review a business owned by the same local account.

## Sitter flow

`Choose sitter → Complete listing and services → Sitter home → Requests / Calendar / Settings`

Sitters enter their public profile, pet types, experience, capacity, care approach, offered services, PHP rates, and an availability schedule with time ranges. The calendar supports individual date and time overrides. Pending requests can be accepted or declined. Acceptance refreshes local bookings and availability and rechecks conflicts.

## Business flow

`Choose pet business → Complete business profile and services → Business home / Settings`

Business owners can save a name, description, address, images, and services. The saved business appears in the owner directory on this device. A business cannot review itself.

## Data and UI boundary

Profiles, pets, availability, bookings, ratings, reviews, and active role use AsyncStorage. They remain on this device. There are no built-in sitter or business listings on a fresh installation. Discovery screens therefore have empty states until local profiles are created. A request is **recorded locally** and does not reach another device or person. The UI must keep that distinction clear and provide loading, validation, save-error, and retry states.

The repository does not contain authentication, a network API, chat, payments, or verification. Do not represent these as active capabilities in frontend copy. `src/app/` owns routes, `src/features/` owns screens and behavior, `src/components/` holds shared controls, and `src/styles/global.ts` holds brand values. See [SKILLS.md](../SKILLS.md) for the detailed code map.
