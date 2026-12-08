# Approved account and provider states

Approved 2026-12-05. This is the authoritative value, transition, default, and eligibility specification for V2. [Business rules](business-rules.md) define the broader boundaries. State data does not itself grant access; trusted server checks do.

## Account and provider identity

Account role: `pet_owner | pet_sitter | pet_business_owner | admin`. Visitor is unauthenticated. Each new account receives exactly one role at creation. Public customer signup assigns `pet_owner`; public provider registration assigns `pet_sitter`. Admin is provisioned through a restricted, authorized process. No ordinary role switching or self-assignment of Admin. The retained `pet_business_owner` role is for legacy/authorized account records, not public business listing creation.

Current registration policy (revised 2026-12-07): public Pet Business Owner signup is disabled. Admin creates account-independent business listings, imports existing business profiles, and manages only public visibility. Existing business reviews remain; customer inquiries are not available. Public independent and organization Pet Sitter signup remains open through one shared path; both receive `pet_sitter`. Onboarding creates a draft application on first entry; provider status starts inactive, unverified, and non-partner. Pet Nanny registers through that organization flow. An email already belonging to a Petsy account cannot register for a second role; direct the person to account support.

Pilot PS.3 setup collects provider profile and contact information without document uploads or a document checklist. Admin review remains mandatory. Classification is assigned at registration and is not editable through ordinary profile settings; any later correction requires authorized account management.

Sitter provider type: `independent | organization`. It is explicitly selected or assigned and is independent of role and all statuses. Pet Nanny is one `pet_sitter` account and one organization profile. No Pet Nanny employee identity or assignment entity belongs in Petsy.

Existing accounts with one valid role retain it. Accounts with multiple saved role profiles, or null/invalid role, retain all records and enter a restricted migration-resolution state. They receive no new operational access until an authorized process resolves their final role. Do not default them to owner, split them, duplicate identities, or delete secondary profiles. Development fixtures are handled separately from actual users.

## Application status

Values: `draft | submitted | under_review | changes_requested | approved | rejected`. New application: `draft`. `approved` and `rejected` are terminal for the initial lifecycle.

| State | Meaning |
| --- | --- |
| `draft` | Applicant is preparing information before submission. |
| `submitted` | Application awaits Admin review. |
| `under_review` | An authorized Admin is evaluating it. |
| `changes_requested` | Admin requires corrections or more information. |
| `approved` | Admin has accepted the application. |
| `rejected` | Admin has declined the application. |

| From | To | Actor |
| --- | --- | --- |
| draft | submitted | Applicant |
| submitted | under_review | Admin |
| under_review | changes_requested | Admin |
| changes_requested | submitted | Applicant |
| under_review | approved | Admin |
| under_review | rejected | Admin |

Applicants may edit in `draft` and edit permitted information in `changes_requested`. They cannot silently edit a submitted or under-review record or approve/reject themselves. Admin correction/rejection needs a meaningful reason. Decisions record Admin identity and time in append-only history. Application approval does not itself activate a provider. No withdrawal, reopening, or reapplication flow is approved.

## Verification status

Values: `unverified | pending | verified | revoked`. New provider: `unverified`. Allowed transitions: `unverified → pending`, `pending → verified`, `pending → unverified` on unsuccessful review, `verified → revoked`, `revoked → pending` for authorized re-verification. Only authorized processes may change state; providers cannot verify themselves. Record responsible Admin, time, and relevant reason. Show a verified badge only for `verified`.

`unverified` means no verification has been granted; `pending` awaits evaluation; `verified` records authorized verification; `revoked` means a previous verification was removed.

## Partnership status

Values: `non_partner | active_partner | former_partner`. New provider: `non_partner`. Admin-only transitions: `non_partner → active_partner`, `active_partner → former_partner`, `former_partner → active_partner`. No partnership application workflow in this phase. Partnership does not imply verification, approval, operation, or Admin permission. Show an Official Petsy Partner indicator only for a publicly eligible `active_partner`.

`non_partner` has no active or historical designation; `active_partner` has an authorized current partnership; `former_partner` records an ended partnership.

## Operational status

Values: `inactive | active | suspended`. New provider: `inactive`. Authorized transitions: `inactive → active` after activation checks; `active → inactive` on authorized deactivation; `active → suspended` or `inactive → suspended` by Admin; `suspended → inactive` after authorized resolution; `suspended → active` only after authorized resolution and activation checks. Providers cannot self-clear suspension. Record sensitive actions. Suspension does not erase approval, bookings, reviews, profiles, or other history; existing reservations require an authorized resolution process, without automatic cancellation.

`inactive` is not eligible to operate; `active` may operate only while every other activation gate passes; `suspended` is restricted by authorized administrative action.

## Central eligibility rule

For Pet Sitters, a valid fixed role, no account restriction, completed review profile, and no suspension are required for workspace access. Access is granted either by an approved application or by Admin verification after the applicant has submitted an application; `draft`, `changes_requested`, and `rejected` applications cannot use the verification path. The verification transition is recorded in the provider status audit. The Admin-controlled `launch_eligible` flag independently controls public visibility; turning it on requires a complete V1-compatible service listing and calendar. New bookings additionally pass the existing service, schedule, capacity, and pricing checks. Turning visibility off preserves workspace access and historical bookings. Verification and partnership remain independent of public visibility. Business listing visibility is stored separately from provider status and is controlled only by Admin.

Independent and organization Pet Sitters use the same booking and calendar validation once they complete a V1-compatible listing. No employee roster or assignment workflow is added for organizations.
