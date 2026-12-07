# Petsy product flows

**Current implementation only.** The [Petsy V2 specification](v2/README.md) supersedes conflicting role, onboarding, and provider requirements for future phases.

Petsy opens to a public visitor catalog. People can browse published sitter and Admin-managed business listings and read profiles without signing in. Business listings are created in the Admin business section from the existing business profile form; Admin can change only whether a listing is public or hidden. The informational landing page remains at `/about`. Sitter bookings prompt the existing sign-in form at the point of action and continue with the selected sitter after authentication and owner setup.

## Pet owner

`Open app → Browse as visitor → Open sitter or business profile → Request care from a sitter → Sign in if needed → Complete owner profile if needed → Continue the selected action`

Owners can manage pets, browse published sitters and businesses, view shared sitter availability, and request care from another sitter account. The API checks the saved owner and pet profile, service, capacity, dates, times, and occupied care days. Owners can track or cancel requests, confirm accepted care as complete, and leave one sitter rating. Business reviews require a complete owner profile; customers can read and leave reviews for public listings. Business inquiries are disabled.

## Pet sitter

`Choose sitter at sign-up or select Start pet sitting → Confirm → Complete listing, services, rates, and schedule → Sitter home → Requests / Calendar / Settings`

Sitters publish their own listing and custom or weekly availability with time ranges. They can view incoming requests, accept or decline them, and manage date/time overrides. The API rechecks availability and capacity at acceptance and reserves care days, including overnight spillover. Future accepted bookings block edits to their occupied calendar dates or booking-relevant listing fields.

## Admin-managed business listings

`Admin workspace → Businesses → Create business listing → Enter profile and services → Public listing → Change visibility to hidden or public`

Admin-created listings do not require a Pet Business Owner account. Existing business profiles are imported into the Admin-managed directory, preserving IDs and reviews. Legacy business profile edits, provider workspaces, and inquiry inbox actions are closed; existing account and inquiry records are retained. Public customer reviews remain available.

## Current service boundary

Supabase Auth, Supabase Storage, Express, and PostgreSQL persist account, Admin-managed business listing, sitter booking, and review data. The app requires all three `EXPO_PUBLIC_` variables; missing configuration is an error. A fresh database has no listings or reviews. Sitter booking changes are checked every 30 seconds while the app is active, on foreground return, or by manual refresh. There is no push notification or background delivery. There is no business inquiry, chat, checkout, payment, independent identity check, or independent proof that care occurred. Do not claim those capabilities in the UI.

Production release still requires live three-account and cross-device verification, applied SQL migrations and Storage policies, deployment, monitoring, and decisions about any additional marketplace features. See [SKILLS.md](../SKILLS.md) for implementation guidance.
