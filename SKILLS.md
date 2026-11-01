---
name: petsy-agent-guidance
description: Maps Petsy's Expo app and Express/PostgreSQL integration, product rules, and work priorities for agents maintaining this project.
---

# Petsy agent guidance

This is the repository entry point for agents. The discoverable Claude skill is [`.claude/skills/building-petsy-mobile/SKILL.md`](.claude/skills/building-petsy-mobile/SKILL.md). Read [AGENTS.md](AGENTS.md) for the required Expo documentation, routing, dependency, and verification rules before changing app code.

## Current application

- Petsy is an Expo SDK 57 / React Native application with Expo Router routes in `src/app/`. Route files are thin wrappers around screens in `src/features/`.
- The three selectable roles are pet owner, pet sitter, and pet business. `src/features/roles/RoleGate.tsx` requires the matching role and a complete profile before entering a workspace.
- With all three `EXPO_PUBLIC_` variables configured, Supabase Auth identifies the account and Express/PostgreSQL persists role choice, owner/pet text and private photo paths, sitter listings and schedules, date/time overrides, bookings, sitter ratings, business listings with image paths, and business reviews. Pet photos use an owner-only Supabase Storage bucket; business and service images use an authenticated-readable bucket with owner-only writes. Without those variables, the local frontend remains available.
- In backend mode, sitter and business discovery read listings from authenticated accounts; in local mode they show profiles created on this installation. Sitter setup requires a custom or weekly schedule with real time ranges before its listing becomes active. Owners can send requests to other sitter accounts, and sitters can respond in their inbox. Booking lists check for changes every 30 seconds while active and on foreground return; manual refresh remains available. Shared calendars include accepted-booking occupancy.
- The code is the source of truth for implemented behavior. [Frontend direction](docs/mvp-direction.md) summarizes the three current role flows.

## Find the relevant guidance

| Task | Read |
| --- | --- |
| Routes, providers, storage, UI structure | [Architecture](.claude/skills/building-petsy-mobile/references/architecture.md) |
| Roles, availability, booking transitions, reviews, local data | [Domain rules](.claude/skills/building-petsy-mobile/references/domain-rules.md) |
| Integration state and remaining priorities | [Roadmap](.claude/skills/building-petsy-mobile/references/roadmap.md) |
| Backend setup, API, migration | [Backend README](backend/README.md) |

Keep product language accurate: backend mode syncs owner/pet profiles and private owner-only pet photos, sitter profiles and schedules including date/time overrides, booking requests/statuses/ratings, business details and images, and business reviews. Accepted and completed booking occupancy is shared; request changes appear after an active-app poll, foreground check, or manual refresh. There is no push notification or background delivery. Sitters do not receive pet photos. Business images appear to authenticated accounts after the owner explicitly saves them. Ratings follow owner-confirmed completion without independent proof of care. Do not present chat, payment, identity checks, certification, or notifications as available.

## Maintaining project skills

Anthropic's [skill authoring guide](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices) uses a **singular `SKILL.md`** inside a named skill directory. This root `SKILLS.md` is the project index; update the canonical skill when instructions for app work change.

- Give each skill valid YAML frontmatter with a lowercase, hyphenated `name` and a third-person `description` that says what it does and when to use it.
- Keep the entrypoint concise. Link directly to focused references that are read only for relevant tasks; use forward slashes in paths and avoid deeply nested references.
- Record repo-specific decisions and fragile workflows. Verify claims against source before updating the skill; keep future work outside the current frontend behavior.
- Include the checks that matter for the task. Validate the skill's frontmatter and links, then test its instructions against a realistic change request.

See the [official skill structure](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview) and [Claude Code project skill location](https://code.claude.com/docs/en/skills).
