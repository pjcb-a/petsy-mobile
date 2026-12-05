# Petsy API

This Express service uses Supabase Auth for identity and Supabase PostgreSQL for account roles, owner/pet text and private pet photo paths, sitter listings and schedules, booking requests and ratings, business listings with image paths, private business inquiries, and business reviews. Pet files use owner-only Supabase Storage; business and service images use a separate authenticated-readable bucket.

## Source layout

```text
src/
  index.ts                 Server startup and shutdown
  app.ts                   Express setup and route registration
  app.test.ts              Whole-app behavior checks
  infrastructure/          Environment config, PostgreSQL, authentication, health
  modules/
    accounts/              Account and active-role endpoints
    owners/                Owner and pet profile endpoints and validation
    sitters/               Sitter profiles, schedules, availability, validation
    bookings/              Booking endpoints and authoritative booking rules
    businesses/            Business, inquiry, and review endpoints and validation
  testing/                 Fixtures shared by module tests
migrations/                Ordered PostgreSQL and Storage changes
```

Each module keeps its `routes.ts`, validation `schema.ts`, business `rules.ts` where needed, and adjacent `*.test.ts` files. Add new feature behavior to its module and register new routes in `app.ts`. Keep migrations numbered and apply them in order.

`tsconfig.json` checks all source and test files. `tsconfig.build.json` excludes tests and fixtures from production compilation.

## Configure

1. Create a Supabase project and enable the email/password Auth provider. Decide whether email confirmation is required for test accounts.
2. Apply [`0001_accounts_and_owner_profiles.sql`](migrations/0001_accounts_and_owner_profiles.sql) through [`0014_interval_booking_occupancy.sql`](migrations/0014_interval_booking_occupancy.sql) in numeric order in the Supabase SQL editor. The API's database connection must be able to read and write the app tables; public Data API roles have no access to them. Migrations 0006–0007 create private 5 MB image buckets and Storage policies. Migration 0008 assigns monotonic revisions to existing and new bookings. Migration 0009 adds private business inquiries. Migration 0010 adds a private, retryable email outbox. Migration 0011 adds inquiry handling and account-scoped in-app notifications. Migration 0012 adds optional sitter picture and business logo references, plus a separate private 5 MB profile image bucket. Only an owner's role-specific folder accepts uploads; public signed reads require a saved profile reference. Migration 0013 adds validated multi-window storage and child booking schedule records; accepted bookings now write Manila-time appointment records there. Migration 0014 permits multiple nonconflicting appointments on a care date. Apply through 0014 before running the current backend app. Proposed V2 migrations [`0015`](migrations/0015_v2_account_roles_and_sitter_classification.sql), [`0016`](migrations/0016_v2_provider_applications.sql), and [`0017`](migrations/0017_v2_provider_statuses.sql) have not been deployed; deploy them only with coordinated V2 API changes.
3. Copy [`backend/.env.example`](.env.example) to `backend/.env` and enter your own `DATABASE_URL`, `SUPABASE_URL`, and publishable key. Keep the database URL and password on the server only.
4. Copy the repository [`.env.example`](../.env.example) to `.env.local` and enter the same Supabase URL and publishable key plus the API URL. `EXPO_PUBLIC_` values are embedded in the app, so only use the publishable key there. For a physical phone, use your computer's LAN address for `EXPO_PUBLIC_API_URL`; `localhost` points to the phone itself.

For confirmed email/password sign-up, enable Supabase Auth email confirmations and configure custom SMTP. Add the app callback URLs under Auth URL Configuration: `http://localhost:8082/auth/callback` for local web and `petsy://auth/callback` for native builds. Add the deployed web callback URL before publishing. The app supplies the redirect URL during sign-up; use normal sign-up rather than the Admin Invite User action.

For core app-event emails, configure the optional `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, and `SMTP_FROM` variables on the backend host. The email button uses `APP_BASE_URL` (defaults to the deployed Petsy web app) and links to the relevant booking, inquiry, or workspace page. The API queues notifications for new sitter booking requests; booking status changes and review prompts; new sitter and business reviews; and both sides of business inquiries. Scheduled booking reminders are not included. SMTP delivery failures stay in the outbox for retry; the long-running Node server retries every 30 seconds, while serverless deployments retry queued mail during later notification requests.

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

In a second terminal, run `npx expo start` from the repository root. The API defaults to port 3001 and permits browser requests from `http://localhost:8082`; set `CORS_ORIGINS` to the exact web origins you use. Native requests have no browser origin. `GET /health` returns 503 if PostgreSQL is unavailable or the required app tables, notification table, inquiry handling column, business image column, or booking revision schema are missing. It does not verify Supabase Storage buckets or policies.

## Current API

Account and booking routes require `Authorization: Bearer <Supabase access token>`. Listing, review, and shared calendar reads (`GET /v1/sitters`, `/v1/sitter-ratings`, `/v1/businesses`, `/v1/business-reviews`, `/v1/sitter-availability`, and `/v1/sitter-occupancy`) are public so visitors can browse. Supplied bearer tokens are verified on these reads too; an invalid token receives 401. Public sitter listings show a coarse area, while the full saved address stays in the account's private profile. The authenticated user ID, never a client-supplied account ID, selects account-owned rows.

| Route | Purpose |
| --- | --- |
| `GET /health` | PostgreSQL connection and core app schema readiness |
| `GET /v1/me` | Read account ID and active workspace |
| `PUT /v1/me/role` | Set the active `owner`, `sitter`, or `pet-business` workspace for the same account |
| `GET /v1/me/owner` | Read owner profile and pets |
| `PUT /v1/me/owner` | Validate and save owner profile and pets in one transaction |
| `GET /v1/me/business` | Read the signed-in account's business |
| `PUT /v1/me/business` | Save that account's business text, services, and owner-checked image paths when its active role is pet business |
| `GET /v1/businesses` | Public business directory |
| `POST /v1/businesses/:id/inquiries` | Send an owner inquiry about one listed service to another account's business |
| `GET /v1/me/owner/inquiries` | Read inquiries sent by the active owner workspace |
| `GET /v1/me/business/inquiries` | Read this business's private inbox with sender profile email |
| `PUT /v1/me/business/inquiries/:id/handled` | Mark an incoming business inquiry handled |
| `GET /v1/me/notifications` | Read recent notifications, unread total, and pending business inquiry count for the active workspace |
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

Owner/pet text, business text/services/image paths, private business inquiries, and business reviews sync. The API derives business ownership, inquiry sender, and reviewer identity from the verified token, checks the current role, and rejects self inquiries and reviews. A business receives the customer's profile email only in its private inbox and can reply outside the app. An inquiry is not a booking, checkout, or payment. Reviews do not verify a purchase or visit.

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

The tests use a fake Auth verifier and database client, so they do not require real credentials. They exercise the main API routes, actor checks, business inquiry privacy, account-scoped booking revisions, booking status transitions, rating uniqueness, date occupancy, and validation. They do not execute SQL or Storage policies against a real Supabase project. After you supply the environment variables and apply all migrations, verify `GET /health`, sign-up/sign-in, visitor discovery, login handoff to a chosen sitter request and business inquiry, role persistence, owner and pet save/reload, pet photo upload and cross-device display, denial of another account's pet photo access, business and service image upload/visibility/replacement/deletion across two accounts, business inquiry inbox and email delivery, business reviews, sitter listing/calendar visibility, an owner-to-sitter request and response across two accounts and devices, booking revision polling, cancellation, completion, ratings, email links, in-app badge counts, and notification reads. A live database fetch, SMTP delivery, Storage access check, and concurrent acceptance against PostgreSQL cannot be verified from the repository without connection values and applied migrations.
