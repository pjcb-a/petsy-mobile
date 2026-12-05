# Provider onboarding and Admin oversight

**Target workflow.** The two provider roles have separate forms and review criteria. Exact evidence requirements, review service levels, and exceptional role-correction procedure await operational definition.

The exact application, verification, partnership, and operational states, transitions, defaults, and activation conditions are in [provider statuses](../requirements/provider-statuses.md). Existing ambiguous accounts stay restricted until authorized resolution.

## Account entry

1. A visitor can browse public provider profiles without an account. Authentication is required for protected actions.
2. A new authenticated account receives exactly one account role through the approved account creation/provisioning path. It cannot add another role or switch roles later through the app. Admin accounts are provisioned through a controlled path, not public sign-up.
3. A Pet Owner can complete an owner profile and submit eligible requests. A Pet Sitter or Pet Business Owner enters only its own role's onboarding flow. If a person needs a different role, ordinary self-service switching is unavailable; exceptional handling must follow an approved policy.

## Provider path

`Role-specific draft → required onboarding complete → submitted for review → Admin decision → authorized operation and public profile`

- Pet Sitter onboarding collects the information required for a sitter provider. The classification is independent or organization; Pet Nanny uses organization. Pet Business Owner onboarding is separate and uses business-specific requirements.
- Until both required onboarding and authorization are satisfied, the account can access only the onboarding/status experience, not its operational dashboard. Its profile is not publicly listed.
- Admin reviews the submitted provider under server-side Admin authorization. The decision and actor are recorded. Rejection, suspension, or a request for changes must keep operational and publication gates closed unless later policy explicitly permits otherwise.
- Verification status and partnership status are assessed independently from classification and authorization. Neither “verified” nor “partner” silently opens the dashboard or publishes a profile.
- Re-review, appeal, evidence retention, and revocation mechanics are unresolved implementation/operating details; Admin must be able to prevent an unauthorized provider from operating or appearing publicly.

## Pet Nanny boundary

One authorized Pet Sitter account operates one public organization provider profile. The provider account receives booking requests. Individual sitters are selected and assigned by Pet Nanny outside Petsy. There is no employee onboarding, employee profile, roster, or assignment screen in Petsy.

See [system requirements](../requirements/system-requirements.md) and [acceptance](../planning/acceptance.md) for the gates to verify.
