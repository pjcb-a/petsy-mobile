# Petsy

Petsy is an Expo Router mobile app for pet owners, pet sitters, and pet businesses. The current frontend supports profile setup, local sitter availability and booking flows, pet profiles, business listings, and reviews. Records are stored on the device; accounts and cross-device delivery are not connected yet.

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
