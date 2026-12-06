# Phase 08A landing page brief

**Approved 2026-12-06.** Redesign the existing `/about` landing page within Petsy's branding and shared responsive components. Keep the public catalog at `/` and role-aware workspace navigation.

- Hero: introduce Petsy as a pet care and pet business marketplace; offer direct pet sitting and pet business discovery, sign in, and Pet Owner registration.
- Pet Nanny: introduce the primary pet sitting partner with its user-supplied official logo, one organization provider profile, and a Petsy profile CTA when an eligible public listing exists. Classification, verification, and partner indicators come from the provider record. Individual sitter assignment remains external. The supplied Facebook and website links are secondary; provider profile links take precedence when present.
- Services: display active services and currently effective advertised pricing from the public provider catalog. Until an eligible production profile and catalog exist, show the five source-supplied service names as a clearly labeled preview without prices or booking actions. Organization requests remain unavailable pending O-01–O-04/O-08.
- Customer journey: discover, select pets and schedule, review pricing and request, receive provider confirmation. The journey describes the intended workflow, not current Pet Nanny booking availability.
- Provider entry: link to dedicated onboarding; public business applications remain available, public sitter applications remain closed.
- Footer: link to care, businesses, provider entry, and account/workspace. Use official Petsy logo variants appropriate to the background.

The user supplied `assets/branding/PetNanny_Logo.jpg` as Pet Nanny's official logo. It identifies the landing feature and may serve as the listing/profile image fallback when no provider-uploaded image exists. The partner profile is selected by optional `EXPO_PUBLIC_PET_NANNY_PROVIDER_ID` after trusted provisioning and public eligibility. The logo and external links do not imply production verification, pricing, or active booking. Optional HTTPS website and Facebook links can be saved in provider profile data for either sitter classification.
