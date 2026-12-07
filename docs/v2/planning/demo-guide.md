# V2 demonstration guide

This guide describes a controlled staging demonstration and a separate local-only account seed. The current V2 code is staged; migrations `0015`–`0025` have not been applied to the connected Supabase project. No production Pet Nanny record was created. Do not use the model-only test UUIDs as login accounts.

## Local Supabase test accounts

For the full Docker, migrations, backend, and frontend setup, follow the [local development guide](local-development.md).

The optional [`seed:local-demo`](../../../backend/src/scripts/seed-local-demo.ts) command prepares **local development only** identities. It reads `backend/.env.demo.local`, checks that the Supabase API and PostgreSQL targets use the default loopback ports `54321` and `54322`, and refuses existing demo emails. It does not read the regular hosted `.env` files. The accounts are created only after the command succeeds against a running local stack.

| Email                        | Role               | Local test state                                                                                                                                                                                          |
| ---------------------------- | ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `admin@petsy.local.test`     | Admin              | Trusted local Admin; review and oversight.                                                                                                                                                                |
| `owner@petsy.local.test`     | Pet Owner          | Profile with two hypothetical dogs, 8.5 kg and 28.4 kg.                                                                                                                                                   |
| `sitter@petsy.local.test`    | Pet Sitter         | Approved, verified, active independent sitter with a hypothetical legacy walking rate.                                                                                                                    |
| `pet-nanny@petsy.local.test` | Pet Sitter         | One organization profile, locally approved/verified/partner/active for workspace testing; **unpublished and not bookable** pending the organization policy. Not a production Pet Nanny identity or claim. |
| `business@petsy.local.test`  | Pet Business Owner | Approved, verified, active hypothetical local store.                                                                                                                                                      |
| `pending@petsy.local.test`   | Pet Business Owner | Submitted applicant; operational workspace and public listing restricted.                                                                                                                                 |

All six use the password you set in the **ignored** `backend/.env.demo.local` as `LOCAL_DEMO_PASSWORD`. Use a unique local test password of at least 12 characters; do not commit or reuse it. Emails use the reserved `.test` domain and are only for the local stack. The seed records local application reviews and provider status audit events, and checks role and eligibility results. It does not create bookings, customer reviews, production rates, or Pet Nanny employee records.

1. Start Docker Desktop, then initialize and start the [local Supabase CLI stack](https://supabase.com/docs/guides/local-development/cli/getting-started): `npx supabase init` once, followed by `npx supabase start`. Run `npx supabase status` to obtain the local API URL, database URL/password, `anon` key, and `service_role` key. Keep the local services inaccessible from public networks.
2. In local Studio at `http://127.0.0.1:54323`, apply `backend/migrations/0001` through `0025` in numeric order to the **local database**. Verify the schema before seeding. Do not apply this local demo seed to the connected hosted project.
3. If it does not already exist, copy `backend/local-demo.env.example` to ignored `backend/.env.demo.local`. Enter the actual **local** service role key, database credentials from `supabase status`, and a local test password. From `backend/`, run `npm run seed:local-demo` once. The command prints the local emails and Pet Nanny account ID but never prints the password.
4. To use the accounts in the local app, set ignored `backend/.env` to the local database URL and Supabase API URL, then set ignored root `.env.local` to the local Supabase API URL, local `anon`/publishable key, and the local API URL. Start the backend and Expo web app as described in the READMEs. Set `EXPO_PUBLIC_PET_NANNY_PROVIDER_ID` to the printed `sitter-<uuid>` only when testing that local identity; its public card remains hidden while launch eligibility is false.

The seed refuses to overwrite existing Auth users. To rerun it, use a fresh local database or resolve the local test identities explicitly. Do not reset a hosted project. Local Auth sessions cannot be used against the hosted project.

## Prepare access

1. Apply and verify migrations `0015`–`0025` in order with the matching API and mobile release, following the [Supabase migration runbook](supabase-migration-runbook.md). Review unresolved legacy accounts before granting access.
2. Configure the ignored root `.env.local` and `backend/.env` as described in the root and backend READMEs. Keep database passwords and the Supabase service role key on the server. Verify the API `/health` response and email confirmation redirects.
3. In a trusted staging environment, run the backend `provision:admin` script with a unique Admin email and password. Create an ordinary Pet Owner through public registration. Create a Pet Business Owner through the dedicated public business path. Use a second business applicant or a restricted sitter applicant to demonstrate pending status.
4. Use the public Pet Sitter registration route to create separate independent and organization test accounts. The optional backend `provision:sitter` script still supports trusted account management. Either path requires authorized Admin review, verification, and activation; registering an account alone never publishes a listing. Pet Nanny uses the ordinary organization path and must use authorized production identity information.
5. Use test-only identities and credentials held outside Git. Do not paste passwords into this guide. Confirm email and account role for each identity before the walkthrough. Configure `EXPO_PUBLIC_PET_NANNY_PROVIDER_ID` only after the eligible provider has a real account ID.

## Demonstration data

The repository's `backend/src/testing/v2-account-fixtures.ts` contains **model-only** single-role identities for Admin, owner, approved business, Pet Nanny, approved independent sitter, pending sitter, and suspended sitter. `backend/src/testing/pet-nanny-catalog-fixture.ts` contains the five source-advertised Pet Nanny services and extras as **inactive mock** catalog data. It does not create Auth users, a public listing, bookable rates, reviews, or provider approval. Backend tests also use hypothetical pets, weights, schedules, estimates, bookings, and reviews; these are not persistent staging records.

For a staging walkthrough, create separate owned pet profiles with approved dog weight examples, an authorized independent provider catalog with explicitly identified **hypothetical test prices**, availability, and ordinary booking history. Enter only authorized Pet Nanny profile details and source-confirmed advertised service information. Do not fabricate Pet Nanny size fees, exact duration rates, capacity, credentials, reviews, or confirmations. Keep its organization request action unavailable until O-01–O-04/O-08 are approved and implemented.

## Walkthrough

- **Visitor:** Browse Sitters and Stores, inspect eligible service descriptions and advertised rates, then follow a protected action to sign-in. Check the Pet Nanny website and Facebook links on its eligible profile. The supplied logo can identify its card/profile.
- **Pet Owner:** Sign in, maintain pets and kilograms, inspect provider-specific services, select pets and dates for an eligible independent sitter, review a server estimate, submit a request, and inspect status, notifications, and historical pricing. Additional-pet policy may be stored but is not yet charged.
- **Pet Sitter:** Sign in to the eligible provider workspace, update own services and valid pricing directly, manage independent availability, and respond to supported booking requests. Pet Nanny has no employee assignment interface and cannot receive organization requests under the interim gate.
- **Legacy Pet Business Owner account:** Confirm that the account can browse public business listings but cannot edit business profiles or access inquiry management. Admin creates listings and changes their public visibility in Admin → Businesses.
- **Admin:** Review the provider application, record reasoned decisions, then separately set verification, partnership, operational, and launch eligibility. Inspect audit activity and read-only provider pricing. Admin cannot edit provider rates through a pricing approval queue.

## Release limits

Local tests and builds do not validate real Supabase RLS, Storage, Auth email flows, device rendering, external link reachability, or production deployment. At the Phase 09C check, the root environment had no configured Pet Nanny provider ID and the backend environment had no service role key for trusted provisioning. Do not treat the local web export as a deployed V2 release. Complete the live checks in [acceptance](acceptance.md) before claiming demonstration or deployment readiness.
