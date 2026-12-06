# Petsy product flows

**Current implementation only.** The [Petsy V2 specification](v2/README.md) supersedes conflicting role, onboarding, and provider requirements for future phases.

Petsy opens to a public visitor catalog. People can browse published sitter and business listings and read profiles without signing in. The informational landing page remains at `/about`. A sitter booking or business inquiry prompts the existing sign-in form at the point of action and continues with the selected listing after authentication and owner setup. A new signed-in account chooses where to begin and completes that profile. The same account can later start another workspace. Starting a provider workspace asks for confirmation, then opens the existing sitter or business profile form. Returning to a completed workspace restores its saved profile. Settings shows the active workspace, lets the member open another workspace, and offers sign-out.

## Pet owner

`Open app → Browse as visitor → Open sitter or business profile → Request care or ask about a service → Sign in if needed → Complete owner profile if needed → Continue the selected action`

Owners can manage pets, browse published sitters and businesses, view shared sitter availability, and request care from another sitter account. The API checks the saved owner and pet profile, service, capacity, dates, times, and occupied care days. Owners can track or cancel requests, confirm accepted care as complete, and leave one sitter rating. They can send a private inquiry about a listed business service and see their sent inquiries. Business reviews require a complete owner profile and cannot target a business owned by the same account.

## Pet sitter

`Choose sitter at sign-up or select Start pet sitting → Confirm → Complete listing, services, rates, and schedule → Sitter home → Requests / Calendar / Settings`

Sitters publish their own listing and custom or weekly availability with time ranges. They can view incoming requests, accept or decline them, and manage date/time overrides. The API rechecks availability and capacity at acceptance and reserves care days, including overnight spillover. Future accepted bookings block edits to their occupied calendar dates or booking-relevant listing fields.

## Pet business

`Choose business at sign-up or select List your pet business → Confirm → Complete business profile and services → Business home / Customer inquiries / Settings`

Business accounts publish their name, description, address, services, and images. The public listing is available for browsing, while saved images are readable to authenticated accounts. A business receives inquiries privately with the sender's profile email and can reply outside the app. This is a contact flow, not a confirmed business booking. A business account cannot review or inquire with its own listing.

## Current service boundary

Supabase Auth, Supabase Storage, Express, and PostgreSQL persist the account, profile, listing, sitter booking, business inquiry, and review flows. The app requires all three `EXPO_PUBLIC_` variables; missing configuration is an error. A fresh database has no listings, inquiries, or reviews. Sitter booking changes are checked every 30 seconds while the app is active, on foreground return, or by manual refresh. Business inquiries refresh when their list opens or the user taps refresh. There is no push notification or background delivery. There is no chat, checkout, payment, independent identity check, or independent proof that care occurred. Do not claim those capabilities in the UI.

Production release still requires live three-account and cross-device verification, applied SQL migrations and Storage policies, deployment, monitoring, and decisions about any additional marketplace features. See [SKILLS.md](../SKILLS.md) for implementation guidance.
