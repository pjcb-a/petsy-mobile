# Approved account and provider states

Approved 2026-12-05. This is the authoritative value, transition, default, and eligibility specification for V2. [Business rules](business-rules.md) define the broader boundaries. State data does not itself grant access; trusted server checks do.

## Account and provider identity

Account role: `pet_owner | pet_sitter | pet_business_owner | admin`. Visitor is unauthenticated. Each new account receives exactly one role at creation. Public customer signup assigns `pet_owner`; dedicated provider registration assigns its provider role at creation. Admin is provisioned through a restricted, authorized process. No ordinary role switching or self-assignment of Admin. A provider role alone grants neither dashboard nor public listing access.

Approved PS.1 registration policy: public Pet Business Owner and Pet Sitter signup are open. Independent and organization applicants select their classification in one shared Pet Sitter signup/onboarding flow; both receive `pet_sitter`. Onboarding creates a draft application on first entry; provider status starts inactive, unverified, and non-partner. Pet Nanny registers through that same organization flow. Authorized Admin provisioning remains available but is optional. An email already belonging to a Petsy account cannot register for a second role; direct the person to account support. Signup never grants operational or public listing eligibility without the existing Admin review and activation gates.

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

Applicants may edit in `draft` and edit permitted information in `changes_requested`. They cannot silently edit a submitted or under-review record or approve/reject themselves. Admin correction/rejection needs a meaningful reason. Decisions record Admin identity and time in append-only history. Approval does not itself activate a provider. No withdrawal, reopening, or reapplication flow is approved.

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

An operational, public, bookable provider needs: valid fixed role; no account restriction; completed onboarding; approved application or recorded equivalent authorized approval; `verified` verification; `active` operational status; complete public profile; and approved launch eligibility. Partnership is independent and optional. If a condition fails, deny dashboard operation, public listing, and new bookings immediately. Preserve historical access only through authorized workflows. Pet Nanny reaches `organization / approved / verified / active_partner / active` only after recorded provisioning and decisions; its name never substitutes for these checks.

For the pilot, organization public listing and active catalog presentation may pass these account and profile gates without implying booking eligibility. Organization requests remain unavailable until O-01–O-04/O-08 are approved. Independent sitter booking retains its full listing, schedule, capacity, and pricing checks.
