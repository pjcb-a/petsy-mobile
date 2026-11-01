# Petsy

Petsy is an Expo Router mobile app for pet owners, pet sitters, and pet businesses. With backend configuration, Supabase Auth, Supabase Storage, and the Express/PostgreSQL API sync role choice, owner/pet profiles, private owner-only pet photos, sitter listings and schedules, bookings and sitter ratings, business listings with images, and business reviews across accounts. Owners can send requests to another sitter account; the app checks for booking changes every 30 seconds while active and when it returns to the foreground. Manual refresh remains available. Without backend configuration, the existing local-mode flows stay on one device.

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
