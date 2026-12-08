# Local development and testing

Use this guide for a fresh **local-only** Petsy V2 stack on Windows. Run commands from the repository root unless a step says otherwise. Local Supabase, the Express API, and Expo web are separate processes. The [Supabase CLI guide](https://supabase.com/docs/guides/local-development/cli/getting-started) covers CLI installation and Docker requirements; the [demo guide](demo-guide.md#local-supabase-test-accounts) lists the local test identities.

## 1. Prerequisites and dependencies

- Node.js 24.x for this repository (above the [Expo SDK 57 minimum](https://docs.expo.dev/versions/v57.0.0/#each-expo-sdk-version-depends-on-a-react-native-version)), npm, Docker Desktop with its Linux engine running, and the Supabase CLI through `npx supabase`.
- Check `docker info` in your own terminal before starting Supabase. If it reports a pipe or permission error, resolve Docker Desktop access first.
- Install both dependency sets:

```powershell
npm ci
Set-Location backend
npm ci
Set-Location ..
```

## 2. Start local Supabase

In `supabase/config.jsonc` (or `config.toml` on an older CLI), set the Auth site URL to `http://localhost:8083` and allow both `http://localhost:8083/auth/callback` and `http://localhost:8082/auth/callback`. Add `petsy://auth/callback` when testing native authentication. Start or restart the stack after changing its config.

For a new checkout without a Supabase config, run `npx supabase init` once. Then:

```powershell
npx supabase start
npx supabase status
```

Record the **local** API URL, database URL, publishable key, and secret key shown by `status`. With the repository's default ports, Studio is at `http://127.0.0.1:54323`, the API at `http://127.0.0.1:54321`, PostgreSQL at `127.0.0.1:54322`, and Mailpit at `http://127.0.0.1:54324`. Keep the secret key and database URL out of frontend environment variables.

## 3. Apply the schema to the local database

Open the **local** Studio URL and choose **SQL Editor → New query**. On a fresh local database, apply every SQL file in `backend/migrations` in filename order, stopping on any error. The current set runs through `0032`; apply both distinct `0031_*.sql` files after `0030` and before `0032`. The repository stores these files outside Supabase CLI’s migration directory, so `supabase start` does not apply them or track their history. On an existing local database, inspect its objects before applying files; do not blindly replay migrations. Do not run `db push` or a remote reset as part of local setup. The [migration runbook](supabase-migration-runbook.md) lists the V2 order and verification queries.

## 4. Configure the API and frontend

Edit the ignored `backend/.env` and root `.env.local` files. Copy their respective `.env.example` files only if the ignored file does not already exist. Replace the root example's placeholders with **local** Supabase values.

`backend/.env` needs:

```dotenv
DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:54322/postgres
SUPABASE_URL=http://127.0.0.1:54321
SUPABASE_PUBLISHABLE_KEY=<local publishable key>
PORT=3001
CORS_ORIGINS=http://localhost:8082,http://localhost:8083
APP_BASE_URL=http://localhost:8083
```

Root `.env.local` needs:

```dotenv
EXPO_PUBLIC_API_URL=http://localhost:3001
EXPO_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<local publishable key>
```

Use the actual database URL printed by `npx supabase status` if it differs from the example. Never place a database password or Supabase secret key under `EXPO_PUBLIC_`.

## 5. Seed local-only test accounts

If needed, copy `backend/local-demo.env.example` to the ignored `backend/.env.demo.local`. Set its local database URL, `LOCAL_SUPABASE_SERVICE_ROLE_KEY` to the **local secret key** shown by the current CLI (or local legacy `service_role` key), and a unique `LOCAL_DEMO_PASSWORD` of at least 12 characters. The variable retains the older service-role name. The seed accepts only the default local API and database ports and refuses existing demo emails.

```powershell
Set-Location backend
npm run seed:local-demo
Set-Location ..
```

Run this once after all 25 migrations succeed. The six emails, roles, and restrictions are in the [demo guide](demo-guide.md#local-supabase-test-accounts). Do not use these credentials against a hosted project. Pet Nanny is an unpublished local mock organization and cannot receive booking requests.

## 6. Run and check the application

Start the API in one terminal from `backend/`:

```powershell
Set-Location backend
npm run dev
```

Check `http://localhost:3001/health`. It should return an OK response after the schema is ready. Start Expo web in a second terminal from the repository root:

```powershell
npm run web
```

Open `http://localhost:8083`. Sign in with the local demo accounts and check role-specific access, provider visibility, and the pending applicant restriction. Local Mailpit at `http://127.0.0.1:54324` captures test emails when enabled. For a physical phone, `localhost` points to the phone; configure reachable LAN addresses and Auth redirects for both the API and Supabase before device testing. [Expo development guide](https://docs.expo.dev/get-started/start-developing/).

For a production-style static web preview, use `npm run web:preview` instead. It exports the configured static routes to `dist/` and serves that build at `http://localhost:8083`; `npm run web:build` creates the same export without starting the server. The preview still needs the API and Supabase services from the local setup above for sign-in and live data.

## Use the main deployment from local web

To browse the same live listings and use the main Supabase Auth project without a local database, set the root `.env.local` to the hosted Supabase URL and publishable key, and set `EXPO_PUBLIC_API_URL=http://localhost:3001`. Start the loopback-only API proxy and Expo web in separate terminals:

```powershell
npm run api:main
npm run web
```

The proxy forwards API requests to the main hosted Petsy API. It does not connect to Docker or PostgreSQL. Requests made from this local app use live deployment data and can create or change live records, so use the local site as you would the main site. Do not start the local Express API for this mode.

## 7. Development checks and shutdown

```powershell
npm run lint
npx tsc --noEmit
Set-Location backend
npm run typecheck
npm test
Set-Location ..
npx supabase stop
```

`supabase stop` preserves local data. Do not claim production authorization or deployment readiness from local tests alone; use the [V2 acceptance criteria](acceptance.md) for release checks.
