# V2 demonstration guide

This guide describes a controlled staging demonstration. The current V2 code is staged; migrations `0015`–`0025` have not been applied to the connected Supabase project. No live V2 test credentials or Pet Nanny production record were created during Phase 09. Do not use the model-only test UUIDs as login accounts.

## Prepare access

1. Apply and verify migrations `0015`–`0025` in order with the matching API and mobile release, following the [Supabase migration runbook](supabase-migration-runbook.md). Review unresolved legacy accounts before granting access.
2. Configure the ignored root `.env.local` and `backend/.env` as described in the root and backend READMEs. Keep database passwords and the Supabase service role key on the server. Verify the API `/health` response and email confirmation redirects.
3. In a trusted staging environment, run the backend `provision:admin` script with a unique Admin email and password. Create an ordinary Pet Owner through public registration. Create a Pet Business Owner through the dedicated public business path. Use a second business applicant or a restricted sitter applicant to demonstrate pending status.
4. Use the backend `provision:sitter` script with distinct emails to create Pet Nanny as `organization` and an independent sitter test account. The script creates unpublished draft applicants; an authorized Admin must complete review, verification, and activation independently. Public sitter signup remains closed.
5. Use test-only identities and credentials held outside Git. Do not paste passwords into this guide. Confirm email and account role for each identity before the walkthrough. Configure `EXPO_PUBLIC_PET_NANNY_PROVIDER_ID` only after the eligible provider has a real account ID.

## Demonstration data

The repository's `backend/src/testing/v2-account-fixtures.ts` contains **model-only** single-role identities for Admin, owner, approved business, Pet Nanny, approved independent sitter, pending sitter, and suspended sitter. `backend/src/testing/pet-nanny-catalog-fixture.ts` contains the five source-advertised Pet Nanny services and extras as **inactive mock** catalog data. It does not create Auth users, a public listing, bookable rates, reviews, or provider approval. Backend tests also use hypothetical pets, weights, schedules, estimates, bookings, and reviews; these are not persistent staging records.

For a staging walkthrough, create separate owned pet profiles with approved dog weight examples, an authorized independent provider catalog with explicitly identified **hypothetical test prices**, availability, and ordinary booking history. Enter only authorized Pet Nanny profile details and source-confirmed advertised service information. Do not fabricate Pet Nanny size fees, exact duration rates, capacity, credentials, reviews, or confirmations. Keep its organization request action unavailable until O-01–O-04/O-08 are approved and implemented.

## Walkthrough

- **Visitor:** Browse Sitters and Stores, inspect eligible service descriptions and advertised rates, then follow a protected action to sign-in. Check the Pet Nanny website and Facebook links on its eligible profile. The supplied logo can identify its card/profile.
- **Pet Owner:** Sign in, maintain pets and kilograms, inspect provider-specific services, select pets and dates for an eligible independent sitter, review a server estimate, submit a request, and inspect status, notifications, and historical pricing. Additional-pet policy may be stored but is not yet charged.
- **Pet Sitter:** Sign in to the eligible provider workspace, update own services and valid pricing directly, manage independent availability, and respond to supported booking requests. Pet Nanny has no employee assignment interface and cannot receive organization requests under the interim gate.
- **Pet Business Owner:** Submit the separate application, inspect pending status, and after authorized approval manage the existing business profile/services and inquiries.
- **Admin:** Review the provider application, record reasoned decisions, then separately set verification, partnership, operational, and launch eligibility. Inspect audit activity and read-only provider pricing. Admin cannot edit provider rates through a pricing approval queue.

## Release limits

Local tests and builds do not validate real Supabase RLS, Storage, Auth email flows, device rendering, external link reachability, or production deployment. At the Phase 09C check, the root environment had no configured Pet Nanny provider ID and the backend environment had no service role key for trusted provisioning. Do not treat the local web export as a deployed V2 release. Complete the live checks in [acceptance](acceptance.md) before claiming demonstration or deployment readiness.
