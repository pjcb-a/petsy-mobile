---
name: petsy-agent-guidance
description: Maps Petsy's production account flows, Expo app, Express/PostgreSQL integration, product rules, and release priorities for agents maintaining this project.
---

# Petsy agent guidance

This is the repository entry point for agents. The discoverable Claude skill is [`.claude/skills/building-petsy-mobile/SKILL.md`](.claude/skills/building-petsy-mobile/SKILL.md). Read [AGENTS.md](AGENTS.md) for the required Expo documentation, routing, dependency, and verification rules before changing app code.

**Scope:** The flows below describe the current implementation, including switchable workspaces. They are not the Petsy V2 target. For V2 work, start at the [V2 documentation index](docs/v2/README.md) and follow its approved rules and phase roadmap.

## Current application

- Petsy is an Expo SDK 57 / React Native application with Expo Router routes in `src/app/`. Route files are thin wrappers around screens in `src/features/`.
- Petsy opens to a visitor catalog at `/`. Visitors can browse published sitter and business listings and read their profiles without an account. `/about` holds the informational landing page. Authentication is requested when a visitor starts a sitter booking or business inquiry, not when they enter the catalog. Preserve the selected listing through sign-in, owner setup, and the requested form.
- Pet owner, pet sitter, and pet business workspaces share one authenticated account. A new account can choose where to begin; a customer can later start a provider workspace from Home or Settings through a confirmation that opens the existing profile form. Completed workspaces reopen with saved profiles. `RoleGate.tsx` and the API enforce the active workspace; switching keeps the same identity and other workspace data.
- All three `EXPO_PUBLIC_` variables are required. Supabase Auth identifies the account; Express/PostgreSQL persists its account type, owner/pet text and private photo paths, sitter listings and schedules, date/time overrides, bookings, sitter ratings, business listings with image paths, and business reviews. Pet photos use an owner-only Supabase Storage bucket; business and service images use an authenticated-readable bucket with owner-only writes. A missing configuration is an error, not a local account.
- Sitter and business discovery read published listings across accounts. Sitter setup requires a custom or weekly schedule with real time ranges before its listing becomes active. Owners can send requests to other sitter accounts, and sitters can respond in their inbox. Business contact is a private inquiry about a listed service: the owner sends a message, the business sees it and the sender's profile email, and replies outside the app. It is not a business booking or checkout. Booking lists check for changes every 30 seconds while active and on foreground return; manual refresh remains available. Shared calendars include accepted-booking occupancy.
- The code is the source of truth for implemented behavior. [Frontend direction](docs/mvp-direction.md) summarizes the three current role flows.

## Find the relevant guidance

| Task | Read |
| --- | --- |
| Routes, providers, storage, UI structure | [Architecture](.claude/skills/building-petsy-mobile/references/architecture.md) |
| Roles, availability, booking transitions, reviews, local data | [Domain rules](.claude/skills/building-petsy-mobile/references/domain-rules.md) |
| Integration state and remaining priorities | [Roadmap](.claude/skills/building-petsy-mobile/references/roadmap.md) |
| Backend setup, API, migration | [Backend README](backend/README.md) |

## Default customer journey

1. Open the app into the visitor catalog. Browsing lists and reading sitter or business profiles remain public, including after a user signs out. A visitor can open the optional `/about` page or sign in deliberately.
2. When a visitor selects **Request care** on a sitter profile or **Ask about a service** on a business profile, show the existing sign-in/create-account form. Keep that sitter or business ID through authentication and owner profile setup, then continue to the relevant request form. Existing signed-in owners continue directly. Provider accounts can open their owner workspace to continue.
3. A sitter request uses the saved owner and pet profile, availability checks, and the booking API. A business inquiry selects one listed service, saves a private message through the API, appears in the customer's sent list and business inbox, and exposes the customer's profile email only to that business. Never label an inquiry as a confirmed booking.
4. Provider enrollment is a separate intentional action. Keep public discovery and customer actions reachable without forcing role selection on app launch.

Treat Petsy as a real service marketplace: browsing, account creation, provider publishing, requests, inquiries, responses, and reviews must use persisted account data. New provider entry must explain the setup step; existing provider workspaces must use their saved profiles. Do not ship fabricated testimonials, fixture listings, unexplained role toggles, or claims about transactions the app cannot complete. Accepted and completed sitter booking occupancy is shared; booking changes appear after an active-app poll, foreground check, or manual refresh. Backend SMTP can send event emails for booking, inquiry, and review updates; scheduled booking reminders and push notifications are not implemented. Business inquiries are stored but do not provide in-app chat or guaranteed replies. Booking and inquiry events create in-app notifications for the recipient workspace. Sitters do not receive pet photos. Business images appear to authenticated accounts after the owner explicitly saves them. Ratings follow owner-confirmed completion without independent proof of care. Chat, checkout, payment, order fulfillment, identity checks, certification, production deployment, and live multi-account verification are still separate work; do not describe them as available.

## Maintaining project skills

Anthropic's [skill authoring guide](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices) uses a **singular `SKILL.md`** inside a named skill directory. This root `SKILLS.md` is the project index; update the canonical skill when instructions for app work change.

- Give each skill valid YAML frontmatter with a lowercase, hyphenated `name` and a third-person `description` that says what it does and when to use it.
- Keep the entrypoint concise. Link directly to focused references that are read only for relevant tasks; use forward slashes in paths and avoid deeply nested references.
- Record repo-specific decisions and fragile workflows. Verify claims against source before updating the skill; keep future work outside the current frontend behavior.
- Include the checks that matter for the task. Validate the skill's frontmatter and links, then test its instructions against a realistic change request.

See the [official skill structure](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview) and [Claude Code project skill location](https://code.claude.com/docs/en/skills).
