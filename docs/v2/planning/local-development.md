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

In `supabase/config.jsonc` (or `config.toml` on an older CLI), set the Auth site URL to `http://localhost:8082` and add `http://localhost:8082/auth/callback` to the redirect allow-list. Add `petsy://auth/callback` when testing native authentication. This matches the app's web port and callback path. Start or restart the stack after changing its config.

For a new checkout without a Supabase config, run `npx supabase init` once. Then:

```powershell
npx supabase start
npx supabase status
```

Record the **local** API URL, database URL, publishable key, and secret key shown by `status`. With the repository's default ports, Studio is at `http://127.0.0.1:54323`, the API at `http://127.0.0.1:54321`, PostgreSQL at `127.0.0.1:54322`, and Mailpit at `http://127.0.0.1:54324`. Keep the secret key and database URL out of frontend environment variables.

## 3. Apply the schema to the local database

Open the **local** Studio URL and choose **SQL Editor → New query**. On a fresh local database, run the complete contents of `backend/migrations/0001_*.sql` through `0025_*.sql`, one file at a time in numeric order. Stop on any error and inspect it before continuing. The repository stores these files in `backend/migrations`, so `supabase start` does not apply them through the CLI migration directory. Do not run `db push` or a remote reset as part of local setup. The [migration runbook](supabase-migration-runbook.md) lists `0015`–`0025` and the verification queries.

## 4. Configure the API and frontend

Edit the ignored `backend/.env` and root `.env.local` files. Copy their respective `.env.example` files only if the ignored file does not already exist. The root example contains a hosted Supabase URL and key; replace both with **local** values.

`backend/.env` needs:

```dotenv
DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:54322/postgres
SUPABASE_URL=http://127.0.0.1:54321
SUPABASE_PUBLISHABLE_KEY=<local publishable key>
PORT=3001
CORS_ORIGINS=http://localhost:8082
APP_BASE_URL=http://localhost:8082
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

Open `http://localhost:8082`. Sign in with the local demo accounts and check role-specific access, provider visibility, and the pending applicant restriction. Local Mailpit at `http://127.0.0.1:54324` captures test emails when enabled. For a physical phone, `localhost` points to the phone; configure reachable LAN addresses and Auth redirects for both the API and Supabase before device testing. [Expo development guide](https://docs.expo.dev/get-started/start-developing/).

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
