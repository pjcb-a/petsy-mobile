# Petsy

Petsy is an Expo Router mobile app for pet owners, pet sitters, and pet businesses. The current frontend supports profile setup, local sitter availability and booking flows, pet profiles, business listings, and reviews. Records are stored on the device; accounts and cross-device delivery are not connected yet.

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

The start script uses port **8082**. Open the QR code or URL shown by Expo for Android, iOS, or web.

## Check changes

```bash
npx expo lint
npx tsc --noEmit
```

Routes live in `src/app/`; screens, state, and domain logic live in `src/features/`. Read [SKILLS.md](SKILLS.md) for the current architecture, behavior rules, and frontend work guidance.
