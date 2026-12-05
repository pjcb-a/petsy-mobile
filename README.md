# Petsy

Petsy is an Expo Router mobile marketplace for pet care. The current app opens to a public catalog where visitors can browse published sitter and business listings. Sitter requests and business inquiries prompt sign-in at the action and resume with the selected listing. The current implementation lets one authenticated account open owner, sitter, and business workspaces. Supabase Auth and Storage plus an Express/PostgreSQL API persist profiles, listings, sitter bookings and ratings, business inquiries, and reviews. Business inquiries are not confirmed bookings. The app checks for sitter booking changes while active and on foreground return; manual refresh is available.

## Petsy V2 target

V2 will give each authenticated account exactly one role: Pet Owner, Pet Sitter, Pet Business Owner, or Admin. Public browsing remains available without an account. Pet Sitters and Pet Business Owners will have separate onboarding and must complete it and receive authorization before using an operational dashboard or appearing publicly. Pet Sitter providers will be classified as independent or organization, with verification and partnership status recorded separately. The long-term marketplace is hybrid.

Pet Nanny is the primary sitting partner for the initial V2 release: one organization-classified Pet Sitter account, one public provider profile, and owner requests directed to that account. Pet Nanny handles individual sitter assignment outside Petsy. These V2 changes are **planned, not implemented**. See the [V2 documentation index](docs/v2/README.md), [business rules](docs/v2/requirements/business-rules.md), and [implementation roadmap](docs/v2/planning/roadmap.md).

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

Configure the Express server separately in ignored `backend/.env` using `backend/.env.example`. Its `DATABASE_URL` is server only. Apply the current application migrations through `0014` in numeric order before running the API; proposed V2 migrations `0015`–`0017` are not deployed. The API's `/health` endpoint checks its database connection and core tables; it does not check Storage policies. See [backend setup](backend/README.md).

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
