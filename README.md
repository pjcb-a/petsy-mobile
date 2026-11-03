# Petsy

Petsy is an Expo Router mobile app for pet owners, pet sitters, and pet businesses. With backend configuration, Supabase Auth, Supabase Storage, and the Express/PostgreSQL API sync role choice, owner/pet profiles, private owner-only pet photos, sitter listings and schedules, bookings and sitter ratings, business listings with images, and business reviews across accounts. Owners can send requests to another sitter account; the app checks for booking changes every 30 seconds while active and when it returns to the foreground. Manual refresh remains available. Without backend configuration, the existing local-mode flows stay on one device.

## Supabase configuration

The Expo app uses the project URL, publishable key, and Petsy API address. Copy `.env.example` to the ignored `.env.local` file:

```bash
Copy-Item .env.example .env.local
```

Set `EXPO_PUBLIC_API_URL` to the API address reachable from the device. `localhost` works for a browser on the development computer; a physical phone needs the computer's LAN address or a hosted API URL. The app reads `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. Expo embeds all `EXPO_PUBLIC_` values in the client bundle, so never put a Postgres connection string, database password, or secret/service-role key under that prefix.

Configure the Express server separately in ignored `backend/.env` using `backend/.env.example`. Its `DATABASE_URL` is server only. Apply all eight SQL migrations in `backend/migrations/` before running the API. The API's `/health` endpoint checks its database connection and core tables; it does not check Storage policies. See [backend setup](backend/README.md).

## Run the app

```bash
npm ci
npm start
```

The start script uses port **8082**. Without environment variables, the local frontend runs as before. To use the backend, follow the [API setup](backend/README.md), then copy the root [`.env.example`](.env.example) to `.env.local` and supply your values. The app requires all three `EXPO_PUBLIC_` variables together.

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
