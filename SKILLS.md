---
name: petsy-agent-guidance
description: Maps Petsy's current frontend architecture, product rules, and work priorities for agents maintaining this Expo mobile app, and explains how to maintain its project skill.
---

# Petsy agent guidance

This is the repository entry point for agents. The discoverable Claude skill is [`.claude/skills/building-petsy-mobile/SKILL.md`](.claude/skills/building-petsy-mobile/SKILL.md). Read [AGENTS.md](AGENTS.md) for the required Expo documentation, routing, dependency, and verification rules before changing app code.

## Current application

- Petsy is an Expo SDK 57 / React Native application with Expo Router routes in `src/app/`. Route files are thin wrappers around screens in `src/features/`.
- The three selectable roles are pet owner, pet sitter, and pet business. `src/features/roles/RoleGate.tsx` requires the matching role and a complete profile before entering a workspace.
- Profiles, availability, bookings, ratings, reviews, and role choice live in device-local AsyncStorage. One local account ID is shared across role switches; it is not authentication. There is no backend or cross-device request delivery.
- A fresh installation starts with no sitter or business listings. Discovery shows profiles created locally in this installation. Sitter setup requires availability with real time ranges before its listing becomes active.
- The code is the source of truth for implemented behavior. [Frontend direction](docs/mvp-direction.md) summarizes the three current role flows.

## Find the relevant guidance

| Task | Read |
| --- | --- |
| Routes, providers, storage, UI structure | [Architecture](.claude/skills/building-petsy-mobile/references/architecture.md) |
| Roles, availability, booking transitions, reviews, local data | [Domain rules](.claude/skills/building-petsy-mobile/references/domain-rules.md) |
| Frontend checks and remaining priorities | [Frontend roadmap](.claude/skills/building-petsy-mobile/references/roadmap.md) |

Keep product language accurate: a booking is recorded locally, a role switch is local, and a review is device-local. Do not present chat, payment, identity checks, certification, or cross-device delivery as available.

## Maintaining project skills

Anthropic's [skill authoring guide](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices) uses a **singular `SKILL.md`** inside a named skill directory. This root `SKILLS.md` is the project index; update the canonical skill when instructions for app work change.

- Give each skill valid YAML frontmatter with a lowercase, hyphenated `name` and a third-person `description` that says what it does and when to use it.
- Keep the entrypoint concise. Link directly to focused references that are read only for relevant tasks; use forward slashes in paths and avoid deeply nested references.
- Record repo-specific decisions and fragile workflows. Verify claims against source before updating the skill; keep future work outside the current frontend behavior.
- Include the checks that matter for the task. Validate the skill's frontmatter and links, then test its instructions against a realistic change request.

See the [official skill structure](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview) and [Claude Code project skill location](https://code.claude.com/docs/en/skills).
