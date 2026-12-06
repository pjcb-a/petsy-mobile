# Phase 08A–08B public experience brief

## Phase 08A — landing page

**Approved 2026-12-06.** Redesign the existing `/about` landing page within Petsy's branding and shared responsive components. Keep the public catalog at `/` and role-aware workspace navigation.

- Hero: introduce Petsy as a pet care and pet business marketplace; offer direct pet sitting and pet business discovery, sign in, and Pet Owner registration.
- Pet Nanny: introduce the primary pet sitting partner with its user-supplied official logo, one organization provider profile, and a Petsy profile CTA when an eligible public listing exists. Classification, verification, and partner indicators come from the provider record. Individual sitter assignment remains external. The supplied Facebook and website links are secondary; provider profile links take precedence when present.
- Services: display active services and currently effective advertised pricing from the public provider catalog. Until an eligible production profile and catalog exist, show the five source-supplied service names as a clearly labeled preview without prices or booking actions. Organization requests remain unavailable pending O-01–O-04/O-08.
- Customer journey: discover, select pets and schedule, review pricing and request, receive provider confirmation. The journey describes the intended workflow, not current Pet Nanny booking availability.
- Provider entry: link to dedicated onboarding; public business, independent sitter, and organization sitter applications are available. Provider listings still require Admin review and activation.
- Footer: link to care, businesses, provider entry, and account/workspace. Use official Petsy logo variants appropriate to the background.

The user supplied `assets/branding/PetNanny_Logo.jpg` as Pet Nanny's official logo. It identifies the landing feature and may serve as the listing/profile image fallback when no provider-uploaded image exists. The partner profile is selected by optional `EXPO_PUBLIC_PET_NANNY_PROVIDER_ID` after trusted provisioning and public eligibility. The logo and external links do not imply production verification, pricing, or active booking. Optional HTTPS website and Facebook links can be saved in provider profile data for either sitter classification.

## Phase 08B — discovery and public provider profile

**Approved 2026-12-06.** Use the user-supplied profile screenshots as layout references within the Petsy design system. The same profile serves organization and independent Pet Sitters.

- Discovery uses the eligible public directory, with search by name, area, and active service. Keep service filters data-driven and small. Feature Pet Nanny only when its configured organization provider ID is publicly eligible and its partnership status is active. Cards show classification, authorized badges, provider-level rating, available service names, and effective advertised rate.
- The profile groups image or logo, provider identity, badges, optional HTTPS website/Facebook links, description, supported pets and coverage, current services and prices, availability information, and actual customer reviews. Organization profiles omit individual sitter capacity and staff details. Written reviews are sourced from completed rated bookings and shown without exposing the customer identity.
- Present active catalog services in **one selectable list**. Show pricing method and billing unit, duration options, configured size fees, additional-pet policy without charging it, and service-linked extras with restrictions. Use the provider's active dog policy for an accessible size guide. After that guide, show **one Book service button** for the selected eligible service. No service row has its own booking button. Revalidate provider and service in the existing booking flow.
- Visitors may browse and select a service; a protected request prompts authentication. Organization booking remains unavailable pending O-01–O-04/O-08, even if its services are visible. The supplied Pet Nanny URLs are fallbacks for its configured provider ID; other providers show links only when valid URLs exist in their profile.
