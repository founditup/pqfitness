# Development guide

## Prerequisites

- Node.js and npm compatible with the checked-in lockfile
- An Expo-capable simulator or phone for native UI checks
- A Supabase project with the repository's migrations applied
- Separate access to the Next.js admin environment when testing administration

## Expo app

From the repository root:

```bash
npm ci
cp .env.example .env
npm start
```

Set `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` in `.env` before testing live data. The publishable key is a public client credential, so database policies remain essential.

Web preview:

```bash
npm run web -- --port 8082
```

Native testing:

```bash
npm run ios
npm run android
```

The Android Health Connect integration needs a custom native build. Expo Go cannot test it. Run tests on a real device when checking permissions, location, step totals, camera evidence or background behavior.

## Admin console

```bash
cd admin
npm ci
cp .env.local.example .env.local
npm run dev
```

The console uses port 8090. A local route rendering successfully does not grant platform-admin access; the signed-in user must have a verified admin record.

## Checks

```bash
npx tsc --noEmit
npm run test:demo
npx expo export --platform web
npx expo export --platform android
```

For the separate console:

```bash
cd admin
npm run typecheck
npm run build
```

Before testing a database migration, use the approved connected database workflow. Do not use the Expo client to perform privileged schema changes. Apply new migrations in order and verify both a permitted and denied role where the change affects access.

## Working with assets

Keep referenced images in `assets/` or `public/`. Do not replace an asset without checking both native and web imports. The app includes a startup film, character assets and a Rive file; the source artwork and runtime integration need separate checks.

## Local files that stay local

`.env`, `.env.local`, `.vercel/`, `node_modules/`, `.expo/`, `.next/` and generated export directories are ignored. Never paste a server key, payment secret or QA password into a source file, screenshot or issue.
