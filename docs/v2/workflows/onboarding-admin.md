# Provider onboarding and Admin oversight

**Target workflow.** Pet Sitters use the provider application and Admin review flow. Business listings are account-independent and created/managed by Admin. Admin review and listing changes are staged in code but not verified against migrated Supabase accounts.

The exact application, verification, partnership, and operational states, transitions, defaults, and activation conditions are in [provider statuses](../requirements/provider-statuses.md). Existing ambiguous accounts stay restricted until authorized resolution.

## Account entry

1. A visitor can browse public provider profiles without an account. Authentication is required for protected actions.
2. A new authenticated account receives exactly one account role through the approved account creation/provisioning path. It cannot add another role or switch roles later through the app. Admin accounts are provisioned through a controlled path, not public sign-up.
3. A Pet Owner can complete an owner profile and submit eligible requests. A Pet Sitter enters only its own role's onboarding flow. Business listings do not create or assign a provider account.
4. Public Pet Sitter registration is open through one entry point; applicants select independent or organization classification, and Pet Nanny uses the organization path. Public Pet Business Owner registration is disabled. Admin creates business profiles, imports existing profiles, and changes their public visibility. An email already tied to a Petsy account is blocked from new registration and directed to account support.

## Provider path

`Role-specific draft → required onboarding complete → submitted application → Admin application approval or verification → workspace access → separate public visibility decision`

- Pet Sitter onboarding collects the information required for a sitter provider. The classification is independent or organization; Pet Nanny uses organization.
- During the pilot, independent sitters and organizations enter their own profile and optional contact details through the classification-specific setup path. No verification documents, rates, or availability are required to submit the sitter application. Admin still reviews the submitted profile and controls application approval, verification, partnership, and activation. Independent sitters must complete their full service listing and availability before activation.
- Organization applicants provide organization name, address, and description for review. They are not asked for individual worker lists, per-worker availability, or individual sitter pricing. Approval alone does not make this basic profile publicly bookable; the unresolved organization booking policy must be settled first.
- Until an application is submitted and either Admin approval or Admin verification is recorded, the account can access only the onboarding/status experience, not its operational dashboard. A draft, changes-requested, or rejected application cannot use the verification access path. Its profile is not publicly listed.
- Admin reviews the submitted provider under server-side Admin authorization. The decision and actor are recorded. Rejection, suspension, or a request for changes must keep operational and publication gates closed unless later policy explicitly permits otherwise.
- Each submission records the provider information snapshot used for review. Applicant edits are locked while submitted or under review; a correction request reopens permitted profile editing and resubmission records the corrected snapshot.
- Admin may move Pet Sitter verification through `unverified → pending → verified`; a meaningful reason and Admin audit record are required. Verification after application submission grants workspace access, but does not approve the application or publish the profile. Partnership remains independent from workspace authorization and public eligibility.
- Once authorized to operate, a Pet Sitter of either classification manages validated pricing for its own services directly; Admin may view it for oversight but does not review, approve, reject, edit, or publish pricing changes. This does not alter the Admin application and provider-status decisions above. See [service and pricing](../requirements/service-and-pricing.md).
- Re-review, appeal, evidence retention, and revocation mechanics are unresolved implementation/operating details; Admin must be able to prevent an unauthorized provider from operating or appearing publicly.

## Business listings

- Admin creates listings with the existing business profile form. Existing account-owned business profiles are imported into the Admin-managed directory.
- After creation, Admin management is limited to setting a listing public or hidden. These listings are viewable by customers and retain customer reviews, but have no inquiry/contact action.

## Pet Nanny boundary

One authorized Pet Sitter account operates one public organization provider profile. The provider account receives booking requests. Individual sitters are selected and assigned by Pet Nanny outside Petsy. There is no employee onboarding, employee profile, roster, or assignment screen in Petsy.

See [system requirements](../requirements/system-requirements.md) and [acceptance](../planning/acceptance.md) for the gates to verify.
