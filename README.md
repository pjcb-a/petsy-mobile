# Petsy

Petsy is an Expo Router mobile marketplace backed by Supabase Auth, Storage, PostgreSQL, and an Express API. Visitors browse public sitter and business listings; protected requests and inquiries require sign-in. The V2 branch stages one assigned account role, Admin oversight, separate business onboarding, provider-owned service pricing, and a fixed-rate estimator for compatible independent-sitter bookings. Additional-pet fee policy is stored but not charged. V2 migrations `0015`–`0025` have not been applied to the connected project, so these staged features are not a live V2 release.

## Petsy V2 target

V2 will give each authenticated account exactly one role: Pet Owner, Pet Sitter, Pet Business Owner, or Admin. Public browsing remains available without an account. Pet Sitters and Pet Business Owners will have separate onboarding and must complete it and receive authorization before using an operational dashboard or appearing publicly. Pet Sitter providers will be classified as independent or organization, with verification and partnership status recorded separately. The long-term marketplace is hybrid.

Pet Nanny is the primary sitting partner for the initial V2 release: one organization-classified Pet Sitter account, one public provider profile, and owner requests directed to that account. Pet Nanny handles individual sitter assignment outside Petsy. Public business registration is staged; public sitter applications remain closed, and trusted Pet Nanny provisioning and partner booking policy still require rollout and operational decisions. See the [V2 documentation index](docs/v2/README.md), [business rules](docs/v2/requirements/business-rules.md), and [implementation roadmap](docs/v2/planning/roadmap.md).

The [release assessment and acceptance gates](docs/v2/planning/acceptance.md), [demonstration guide](docs/v2/planning/demo-guide.md), and [ordered Supabase migration runbook](docs/v2/planning/supabase-migration-runbook.md) distinguish the passing local checks from the remaining live verification.

For a local Docker, Supabase, API, and Expo testing setup, follow the [local development guide](docs/v2/planning/local-development.md).

## Supabase configuration

The Expo app uses the project URL, publishable key, and Petsy API address. Copy `.env.example` to the ignored `.env.local` file:

```bash
Copy-Item .env.example .env.local
```

Set `EXPO_PUBLIC_API_URL` to the API address reachable from the device. `localhost` works for a browser on the development computer; a physical phone needs the computer's LAN address or a hosted API URL. The app reads `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. Expo embeds all `EXPO_PUBLIC_` values in the client bundle, so never put a Postgres connection string, database password, or secret/service-role key under that prefix.

For email confirmation, configure Supabase Auth to use your custom SMTP provider and add these Auth URL configuration entries:

- Local web Site URL: `http://localhost:8082`
- Local web Additional Redirect URL: `http://localhost:8082/auth/callback`
- Native Additional Redirect URL: `petsy://auth/callback`
- Add the deployed web origin and `/auth/callback` when publishing the web app.

The app passes the callback URL to Supabase during sign-up. Use normal email/password sign-up rather than the Admin Invite User action.

Configure the Express server separately in ignored `backend/.env` using `backend/.env.example`. Its `DATABASE_URL` is server only. The staged V2 API requires migrations `0015`–`0025` in order; `0021` adds the provider catalog table, `0022` separates provider workspace from public listing eligibility, `0023` limits public service-image reads, `0024` stores immutable owner-scoped rate estimates, and `0025` records affected service IDs for catalog versions. None has been deployed to the connected project. Coordinate their application with the API/mobile release and the [migration plan](docs/v2/architecture/data-and-migration.md). The API's `/health` endpoint checks its database connection and V2 schema; it does not check Storage policies or catalog validation. See [backend setup](backend/README.md).

## Run the app

```bash
npm ci
npm start
```

The start script uses port **8082**. Follow the [API setup](backend/README.md), then copy the root [`.env.example`](.env.example) to `.env.local` and supply your values. The app requires all three `EXPO_PUBLIC_` variables; missing values produce a configuration error.

## Check changes

```bash
npx expo lint
npx tsc --noEmit
cd backend
npm run typecheck
npm test
npm run build
```

Routes live in `src/app/`; screens and state live in `src/features/`. Read [SKILLS.md](SKILLS.md) for the current architecture and integration boundaries.
