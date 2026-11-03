# Petsy

Petsy is an Expo Router mobile app for pet owners, pet sitters, and pet businesses. With backend configuration, Supabase Auth, Supabase Storage, and the Express/PostgreSQL API sync role choice, owner/pet profiles, private owner-only pet photos, sitter listings and schedules, bookings and sitter ratings, business listings with images, and business reviews across accounts. Owners can send requests to another sitter account; the app checks for booking changes every 30 seconds while active and when it returns to the foreground. Manual refresh remains available. Without backend configuration, the existing local-mode flows stay on one device.

## Supabase configuration

The app includes a Supabase client for the project at `wsokusthgpeslymriegx.supabase.co`. Copy `.env.example` to `.env.local` and replace the placeholder with the project's publishable/anon key from Supabase:

```bash
Copy-Item .env.example .env.local
```

The app uses `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` because Expo embeds these values in the client bundle. Do not put the Postgres connection string, database password, service-role key, or any other private credential in `.env.local` or app code. Direct Postgres access belongs in a trusted server or Supabase Edge Function, and database tables must have Row Level Security policies before the app reads or writes them.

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
