# Petsy API

This Express service uses Supabase Auth for identity and Supabase PostgreSQL for account roles, owner/pet profiles, provider listings and schedules, bookings and ratings, business inquiries, and reviews. Supabase Storage holds private pet and provider images; V2 Storage policies restrict reads and writes by account role and provider eligibility.

## Source layout

```text
src/
  index.ts                 Server startup and shutdown
  app.ts                   Express setup and route registration
  app.test.ts              Whole-app behavior checks
  infrastructure/          Environment config, PostgreSQL, authentication, health
  modules/
    accounts/              Assigned account-role and Admin status endpoints
    admin/                 Admin overview, review, provider oversight, audit reads
    owners/                Owner and pet profile endpoints and validation
    sitters/               Sitter profiles, schedules, availability, validation
    bookings/              Booking endpoints and authoritative booking rules
    businesses/            Business, inquiry, and review endpoints and validation
    providers/             Provider application and organization profile endpoints
  testing/                 Fixtures shared by module tests
migrations/                Ordered PostgreSQL and Storage changes
```

Each module keeps its `routes.ts`, validation `schema.ts`, business `rules.ts` where needed, and adjacent `*.test.ts` files. Add new feature behavior to its module and register new routes in `app.ts`. Keep migrations numbered and apply them in order.

`tsconfig.json` checks all source and test files. `tsconfig.build.json` excludes tests and fixtures from production compilation.

## Configure

1. Create a Supabase project and enable the email/password Auth provider. Decide whether email confirmation is required for test accounts.
2. Apply migrations [`0001`](migrations/0001_accounts_and_owner_profiles.sql) through [`0033`](migrations/0033_sitter_verification_workspace_access.sql) in numeric order in the Supabase SQL editor, coordinated with this API and mobile release. Migrations 0015–0033 are staged and have **not** been applied to the connected project. Migration 0021 adds an empty, immutable provider catalog version table; 0022 separates authorized workspace access from public listing eligibility; 0023 allows public reads of eligible active service images; 0024 adds append-only owner-scoped rate estimates; 0025 records affected service IDs on catalog versions; 0029 imports existing business profiles into Admin-managed listings and disables public business signup; 0031 cascades applicant-account deletion to provider applications; 0032 aligns the database application trigger with direct Pet Sitter approval/rejection decisions; 0033 allows verified sitters with submitted applications to access their workspace without removing the approved-application path. The owner-scoped catalog API validates new versions, while the estimate API calculates only complete, explicit fixed rates; neither creates accepted booking prices. Review the [V2 migration plan](../docs/v2/architecture/data-and-migration.md), current account inventory, and a recoverable database snapshot before deployment. Existing multi-profile accounts remain restricted pending authorized resolution; no existing provider is automatically approved, verified, active, or launch eligible. The API's database connection must be able to read and write app tables; public Data API roles have no access to them.
3. Copy [`backend/.env.example`](.env.example) to `backend/.env` and enter your own `DATABASE_URL`, `SUPABASE_URL`, and publishable key. Keep the database URL and password on the server only.
4. Copy the repository [`.env.example`](../.env.example) to `.env.local` and enter the same Supabase URL and publishable key plus the API URL. `EXPO_PUBLIC_` values are embedded in the app, so only use the publishable key there. For a physical phone, use your computer's LAN address for `EXPO_PUBLIC_API_URL`; `localhost` points to the phone itself.

For confirmed email/password sign-up, enable Supabase Auth email confirmations and configure custom SMTP. Add the app callback URLs under Auth URL Configuration: `http://localhost:8082/auth/callback` for local web and `petsy://auth/callback` for native builds. Add the deployed web callback URL before publishing. The app supplies the redirect URL during sign-up; use normal sign-up rather than the Admin Invite User action.

For core app-event emails, configure the optional `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, and `SMTP_FROM` variables on the backend host. The email button uses `APP_BASE_URL` (defaults to the deployed Petsy web app) and links to the relevant booking or workspace page. The API queues notifications for new sitter booking requests, booking status changes, and sitter review prompts. Business listings retain customer reviews but do not send inquiries or business review notifications. Scheduled booking reminders are not included. SMTP delivery failures stay in the outbox for retry; the long-running Node server retries every 30 seconds, while serverless deployments retry queued mail during later notification requests.

For `petsy.noreply@gmail.com`, enable Google 2-Step Verification and create an App Password in the Google Account security settings. Store that App Password as the backend's `SMTP_PASSWORD`, not in Expo/Vercel frontend `EXPO_PUBLIC_` variables, Supabase templates, or source control. Use `smtp.gmail.com`, port `587`, and the same Gmail address for `SMTP_USER` and `SMTP_FROM`. Supabase Auth email confirmation and password-reset messages are still sent by Supabase; style their buttons in **Authentication → Email Templates** using Supabase's `{{ .ConfirmationURL }}` variable. For example:

```html
<p><a href="{{ .ConfirmationURL }}" style="display: inline-block; padding: 12px 24px; background-color: #00788A; color: #ffffff; text-decoration: none; border-radius: 6px; font-weight: bold;">Verify My Email</a></p>
```

No real environment file is included. The app requires all three public configuration variables; missing values produce a configuration error.

## Run

```bash
cd backend
npm ci
npm run dev
```

In a second terminal, run `npx expo start` from the repository root. The API defaults to port 3001 and permits browser requests from `http://localhost:8082`; set `CORS_ORIGINS` to the exact web origins you use. Native requests have no browser origin. `GET /health` returns 503 if PostgreSQL is unavailable or the required V2 tables, columns, or public eligibility function are missing. It does not verify Supabase Storage buckets or policies.

To provision an Admin **after** applying migrations 0018–0024, set `DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `ADMIN_EMAIL`, and a unique `ADMIN_PASSWORD` of at least 12 characters in the backend process environment, then run `npm run provision:admin` from `backend/` in a trusted local/server environment. The script creates the Auth user with server-controlled `app_metadata` and verifies its account through trusted PostgreSQL. If Supabase's Auth trigger created a default Pet Owner row before Admin metadata was applied, the script corrects it only for an Admin-marked identity with no prior sign-in, legacy role, profile, booking, estimate, application, or notification. Rerunning for an existing Admin verifies the account without changing its password. Any other existing identity requires operator review. Keep the service key and password out of mobile/public environment variables and source control. Admin dashboard and review actions are staged, not live verified.

For a trusted Pet Sitter account **after** migration 0020, set `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SITTER_EMAIL`, a unique `SITTER_PASSWORD` of at least 12 characters, and `SITTER_PROVIDER_TYPE=organization` or `independent` in the backend process environment. Run `npm run provision:sitter` from `backend/`. It creates one Auth identity, classified unpublished profile, and draft application. A trusted operator must arrange email confirmation separately; an authorized Admin then reviews the completed application and independently records verification, partnership, operation, and launch decisions. Use `organization` for Pet Nanny. The script is not a public registration path, and no production account was created by this phase.

For **local Supabase only**, use `npm run seed:local-demo` after applying all migrations to the local stack. It reads only ignored `backend/.env.demo.local` (copy from [`local-demo.env.example`](local-demo.env.example)) and rejects hosted/nonstandard targets. The [demo guide](../docs/v2/planning/demo-guide.md#local-supabase-test-accounts) lists the six local identities, roles, and setup steps. Do not use these shared-password fixtures in staging or production.

## Current API

Account and booking routes require `Authorization: Bearer <Supabase access token>`. Listing, review, and shared calendar reads (`GET /v1/sitters`, `/v1/sitter-ratings`, `/v1/businesses`, `/v1/business-reviews`, `/v1/sitter-availability`, and `/v1/sitter-occupancy`) are public so visitors can browse. Supplied bearer tokens are verified on these reads too; an invalid token receives 401. Public sitter listings show a coarse area, while the full saved address stays in the account's private profile. The authenticated user ID, never a client-supplied account ID, selects account-owned rows.

| Route | Purpose |
| --- | --- |
| `GET /health` | PostgreSQL connection and core app schema readiness |
| `GET /v1/me` | Read the resolved canonical role, migration restriction, and provider operation eligibility |
| `GET/POST /v1/me/provider-application` | Read or start a Pet Sitter application (legacy business accounts are denied) |
| `PUT /v1/me/provider-application/submit` | Submit a complete Pet Sitter draft or corrected application |
| `PUT /v1/me/provider-organization` | Save a classified organization sitter's basic profile while editing is allowed |
| `PUT /v1/me/role` | Retired; always rejects self-service role changes |
| `GET /v1/admin/status` | Minimal Admin-only authorization check |
| `GET /v1/admin/dashboard` | Admin-only operational counts, applications, provider/account summaries, and audit activity |
| `GET /v1/admin/notifications` | Admin-only submitted and under-review application queue |
| `PUT /v1/admin/applications/:id/review` | Admin-only application decisions with append-only review and applicant notification |
| `PUT /v1/admin/providers/:id/status` | Admin-only verification, partnership, operational, and launch changes with audit record |
| `GET /v1/me/owner` | Read owner profile and pets |
| `PUT /v1/me/owner` | Validate and save owner profile and pets in one transaction |
| `GET /v1/me/business` | Read the signed-in account's business |
| `PUT /v1/me/business` | Disabled; business listings are managed by Admin |
| `GET /v1/businesses` | Public Admin-managed business directory; hidden listings are excluded |
| `GET /v1/admin/businesses` | Admin-only list of public and hidden business profiles |
| `POST /v1/admin/businesses` | Admin-only create using validated profile data and Admin-owned image paths |
| `PUT /v1/admin/businesses/:id/visibility` | Admin-only switch between public and hidden, with an audit record |
| `POST /v1/businesses/:id/inquiries` | Disabled; returns `410` |
| `GET /v1/me/owner/inquiries` | Read historical inquiries sent by the active owner workspace |
| `GET /v1/me/business/inquiries` | Disabled; legacy business inbox access is closed |
| `PUT /v1/me/business/inquiries/:id/handled` | Disabled; legacy inquiry handling is closed |
| `GET /v1/me/notifications` | Read recent notifications and unread total for the active workspace |
| `PUT /v1/me/notifications/:id/read` | Mark one owned, active-workspace notification read |
| `PUT /v1/me/notifications/read-all` | Mark all owned, active-workspace notifications read |
| `PUT /v1/me/notifications/business-inquiries/read` | Mark notifications for loaded business inquiries read when the inbox opens |
| `GET /v1/business-reviews` | List reviews without reviewer email addresses or other reviewers' account IDs |
| `POST /v1/businesses/:id/reviews` | Submit one review as an owner with a completed profile |
| `GET /v1/me/sitter` | Read the signed-in account's sitter profile |
| `PUT /v1/me/sitter` | Validate and save that account's listing and base schedule when its active role is sitter |
| `GET /v1/sitters` | Public sitter directory |
| `GET /v1/sitter-availability` | Read shared per-date overrides for published sitter profiles |
| `POST /v1/sitter-slots` | Read current bookable times for one sitter and service across up to 120 dates in one authenticated request |
| `PUT /v1/me/sitter/availability` | Set a time range and open state for one or more dates as the signed-in sitter |
| `PUT /v1/me/sitter/availability/:date` | Set or clear an open/closed override for one date as the signed-in sitter |
| `GET /v1/bookings` | Read bookings and a revision where the signed-in account is owner or sitter |
| `GET /v1/bookings/revision` | Read that participant's aggregate booking revision and count, without booking details |
| `POST /v1/bookings` | Submit an owner request using saved owner/pet details and the sitter's effective schedule |
| `PUT /v1/bookings/:id/status` | Accept/decline as the sitter; cancel/complete as the owner |
| `POST /v1/bookings/:id/rating` | Add one 1–5 sitter rating after owner-confirmed completion |
| `GET /v1/sitter-occupancy` | Read accepted occupied care dates without owner details |
| `GET /v1/sitter-ratings` | Read sitter rating averages and counts |

Owner/pet text, Admin-managed business profiles and image paths, and business reviews sync. The API requires Admin authorization for business creation and visibility changes, and derives reviewer identity from the verified owner account. Existing business reviews are retained; new customer inquiries are disabled. Reviews do not verify a purchase or visit.

Sitter profiles, services, custom or weekly base schedules, and per-date open/closed/time-range overrides sync. Shared calendars include accepted and completed booking occupancy. Owners can send requests to other sitter accounts; sitters can refresh their inbox and accept or decline. The API derives owner name, contact, address, and pets from the verified account's saved profile, rather than trusting those request fields. It checks service, time, pet count, schedule, and appointment conflicts when creating and accepting. Accepted and completed bookings record occupied care dates and any overnight spillover date; cancellation releases them. After migration 0014, nonconflicting appointments may share a care date. The API serializes acceptance for a sitter and checks interval overlap, service exclusivity, and configured limits before committing. Changing a booked date or a booking-relevant sitter listing field is blocked while a future booking occupies it. These individual-sitter rules do not establish organization capacity policy for [Petsy V2](../docs/v2/README.md). Server transactions use one database client for each lifecycle change, following the [node-postgres transaction guidance](https://node-postgres.com/features/transactions).

The owner can cancel a pending or accepted request, confirm accepted care as completed, and leave one optional-comment rating. Booking writes assign a new revision to the changed row. The API sums revisions across the signed-in account's bookings and returns that aggregate with a count; the full list computes the same value. Using only the highest row revision can miss a transaction that commits after another transaction with a higher assigned sequence value. While the app is active it checks the account-scoped aggregate every 30 seconds and on foreground return; it fetches the full booking list, occupancy, and sitter ratings only when the aggregate or count changes. Manual refresh remains available. A failed check shows a nonblocking warning and retries on the next active check. Booking and inquiry events also create in-app notifications for the recipient workspace. These ratings confirm only an owner-marked completion; there is no independent proof of service. There is no chat, payment, push delivery, or scheduled booking reminder.

Pet photos are private to the owning account. The app uploads selected JPEG, PNG, WebP, or HEIC files directly to `petsy-pet-photos/<account UUID>/` using the authenticated Supabase session. The owner API accepts only that account's storage paths and a null `imageUri`; it never accepts device file URIs or signed URLs. The app signs paths for display for 24 hours. Booking details omit both URI and path, so sitters do not receive photos. Replacing or removing a photo queues the old object for deletion and retries cleanup on later profile loads.

Business and service pictures upload to `petsy-business-images/<account UUID>/` when their owner explicitly saves the listing. The business API accepts only that account's paths with empty `imageUris`; its authenticated directory returns paths, and the app signs them for 24-hour display. The bucket is private to unauthenticated visitors; any signed-in account can read its objects, while only the owner can add or delete objects in their folder. Replaced and removed images are queued for cleanup and retried on profile load. Existing device-local pictures remain visible on their original device until the listing owner saves them. A failed cleanup queue write or interrupted client can leave an unreferenced object. Existing local profiles, overrides, bookings, and reviews are not automatically uploaded because earlier installations may contain stale data.

## Checks

```bash
npm run typecheck
npm test
npm run build
```

The tests use a fake Auth verifier and database client, so they do not require real credentials. They exercise the main API routes, actor checks, disabled business inquiries, Admin business creation/visibility, account-scoped booking revisions, booking status transitions, rating uniqueness, date occupancy, and validation. They do not execute SQL or Storage policies against a real Supabase project. After you supply the environment variables and apply all migrations, verify `GET /health`, sign-up/sign-in, visitor discovery, Admin business creation and visibility changes, imported business reviews, role persistence, owner and pet save/reload, pet photo upload and cross-device display, denial of another account's pet photo access, Admin business/service image upload and public visibility, business reviews, sitter listing/calendar visibility, an owner-to-sitter request and response across two accounts and devices, booking revision polling, cancellation, completion, ratings, email links, in-app badge counts, and notification reads. A live database fetch, SMTP delivery, Storage access check, and concurrent acceptance against PostgreSQL cannot be verified from the repository without connection values and applied migrations.
