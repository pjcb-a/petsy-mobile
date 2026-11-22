# Petsy

Petsy is an Expo Router mobile app for pet owners, pet sitters, and pet businesses. It opens to a public catalog where visitors can browse published listings and profiles. Sitter requests and business inquiries prompt sign-in at the action and continue with the selected listing afterward. One account can start provider workspaces and return to its saved owner, sitter, or business profile. Supabase Auth, Supabase Storage, and the Express/PostgreSQL API sync the active workspace, owner/pet profiles, private owner-only pet photos, sitter listings and schedules, bookings and sitter ratings, business listings with images, private business inquiries, and business reviews across accounts. Owners can send requests to another sitter account or ask a business about a service; the business inquiry is not a confirmed booking. The app checks for sitter booking changes every 30 seconds while active and when it returns to the foreground. Manual refresh remains available.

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
For a fixed deployed web callback, set `EXPO_PUBLIC_AUTH_CALLBACK_URL=https://your-domain.example/auth/callback` and add that exact URL to Supabase.

Configure the Express server separately in ignored `backend/.env` using `backend/.env.example`. Its `DATABASE_URL` is server only. Apply all nine SQL migrations in `backend/migrations/` before running the API. The API's `/health` endpoint checks its database connection and core tables; it does not check Storage policies. See [backend setup](backend/README.md).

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
