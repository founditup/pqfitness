<p align="center">
  <img src="docs/brand/pqfit-mark.jpeg" alt="PQ FIT mark" width="250" />
</p>

<h1 align="center">PQ FIT</h1>

<p align="center"><strong>Train. Track. Transform.</strong></p>

<p align="center">A connected fitness experience for members, trainers, and gym owners.</p>

PQ FIT combines training plans, gym reservations, meal evidence, attendance, progress, chess-inspired character evolution, and a shared fitness community. The member, trainer, and owner experiences run in one React Native / Expo application. A separate Next.js console supports platform administration.

The public web application is available at [www.pqfit.club](https://www.pqfit.club/). The repository contains the application source, Supabase migrations, design assets, server routes, test scripts, and implementation documentation. It does not contain deployment credentials or local environment files.

## Contents

- [What the product does](#what-the-product-does)
- [How the roles connect](#how-the-roles-connect)
- [Architecture](#architecture)
- [Repository map](#repository-map)
- [Get started](#get-started)
- [Environment configuration](#environment-configuration)
- [Development and verification](#development-and-verification)
- [Data and access rules](#data-and-access-rules)
- [Mobile capabilities](#mobile-capabilities)
- [Deployment](#deployment)
- [Current release boundaries](#current-release-boundaries)
- [Documentation](#documentation)

## What the product does

### Member experience

Members create an account, join a gym, complete fitness onboarding, and use an interactive Today screen. The dashboard connects to their workout preview, gym booking, nutrition plan, attendance, PQ score, character progression, GROOT briefing, and community.

- **Train:** A member's selected workout days and body focus inform weekly workout drafts. A trainer reviews a plan before the member starts it. The session records exercises and sets for later verification.
- **Book:** Members reserve available gym sessions. Capacity and trainer availability are checked against live records.
- **Fuel:** Daily meals come from a goal-aligned plan. Members can capture meal evidence for coach review.
- **Progress:** PQ scoring brings together eligible attendance, completed workouts, meal evidence, and steps. Verified exercises advance the Pawn → Knight → Bishop → Rook → Minister → King character path.
- **Move:** The installed mobile app reads steps automatically through iOS Core Motion or Android Health Connect. The Today screen does not ask members to type a step total.
- **Connect:** Active gym users can read the shared PQ FIT feed, publish updates at their own gym, react, comment, and open public member profiles.

The character style and screen motion are part of the app experience. Character rank follows verified exercise history; it is separate from the PQ score. The score and rank screens explain the difference in the UI.

### Trainer experience

At first sign-in, a trainer sets weekly coaching sessions, the number of members they can monitor in each session, and whether they are active today. The trainer workspace connects athlete assignments, plan review, workout verification, meal evidence, and slots. A day-off setting stops new bookings for that trainer's sessions without deleting the weekly pattern.

### Gym owner experience

The owner workspace covers member and trainer rosters, gym sessions and reservations, attendance, memberships, cash renewal records, and operating summaries. Owners can see how activity in the gym relates to members' plans and coaching. Financial records are treated as verified server data; the client is not a source of truth for payments.

### Platform administration

The `admin/` application is a separate Next.js web console. It contains platform views and a diet-plan publishing area. It is intentionally separate from the mobile app, and admin access is determined by server-side role checks.

## How the roles connect

```text
Gym owner sets up a gym, trainers, members and available sessions
          ↓
Trainer sets availability and reviews assigned members' plans
          ↓
Member books, checks in, trains, records meals and moves
          ↓
Trainer verifies work; the member sees score and character progress
          ↓
Members, trainers and owners share updates in the community
```

The database, not a client-selected role label, decides what each signed-in account may read or change. A demo workspace is available for exploration and is kept apart from live gym records.

## Architecture

| Layer | Technology | Responsibility |
| --- | --- | --- |
| Member, trainer and owner app | React Native, Expo, TypeScript | Cross-platform screens, native capabilities and interactive flows |
| Platform console | Next.js, React, TypeScript | Web-only administration and plan publishing |
| Identity and data | Supabase Auth and Postgres | Accounts, memberships, plans, bookings, evidence and score records |
| Access control | Postgres row-level security and scoped functions | Gym and role boundaries; protected writes |
| Media | Supabase Storage | Community and meal evidence assets with access policies |
| Web payment endpoints | Vercel server routes | Server-side payment requests and webhook handling |
| Visual assets | Local image and Rive assets | Brand, character and navigation artwork |

The Expo application uses only the Supabase publishable key. Server-only keys belong in the deployment environment and must never be prefixed with `EXPO_PUBLIC_`.

## Repository map

```text
.
├── App.tsx                 Expo entry and role routing
├── src/
│   ├── screens/            Member, trainer, owner and shared screens
│   ├── data/               Auth, demo and data helpers
│   ├── game/               Motion and quest UI
│   ├── stickman/           Character rendering and motion
│   └── useAutomaticSteps.* Platform-specific step integration
├── api/                    Server-side web endpoints
├── admin/                  Separate Next.js platform console
├── supabase/migrations/    Database changes and access policies
├── assets/                 App illustrations, startup film and Rive asset
├── public/                 Web landing page and public assets
├── data/                   Goal-aligned diet source data
├── scripts/                Local verification helpers
├── tests/                  SQL and workflow checks
├── docs/                   Product, implementation and release notes
└── reports/                Dated verification report source and captures
```

The source is kept in its original Expo root layout so the app can run from the repository root. The separate admin application has its own package manifest under `admin/`.

## Get started

Install the dependencies for the app:

```bash
npm ci
cp .env.example .env
```

Set the public Supabase URL and publishable key in `.env`. Then start the Expo development server:

```bash
npm start
```

For the browser preview:

```bash
npm run web -- --port 8082
```

To run the platform console separately:

```bash
cd admin
npm ci
cp .env.local.example .env.local
npm run dev
```

The console starts on port 8090 by default. Its required role and data policies are supplied by the connected Supabase project. Local source alone does not create an administrator account.

## Environment configuration

The checked-in example files show variable names and placeholders:

- [Expo example](.env.example)
- [Admin example](admin/.env.local.example)

| Variable | Where it belongs | Purpose |
| --- | --- | --- |
| `EXPO_PUBLIC_SUPABASE_URL` | Expo app | Supabase project URL |
| `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Expo app | Public client key; database policies still enforce access |
| `EXPO_PUBLIC_PAYMENT_API_URL` | Expo native app | HTTPS origin of deployed payment endpoints |
| `NEXT_PUBLIC_SUPABASE_URL` | Admin console | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Admin console | Public browser key |
| `SUPABASE_SECRET_KEY` | Server only | Protected payment record operations |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` | Server only | Payment provider integration |

Never commit `.env`, `.env.local`, provider secrets, QA passwords, or exported service credentials. The repository ignores local environment files and generated output.

## Development and verification

Run the app's static check and local demo regression:

```bash
npx tsc --noEmit
npm run test:demo
```

Build a JavaScript bundle for Android or export the web app:

```bash
npx expo export --platform android
npx expo export --platform web
```

Run the admin checks independently:

```bash
cd admin
npm run typecheck
npm run build
```

A successful JavaScript export does not prove that a native sensor, camera, location permission, push or Health Connect integration works on a phone. Device checks are listed in [release guidance](docs/RELEASE.md). The dated [verification report](reports/dec16-client-requests/index.html) includes signed-in UI captures and the scope of the database QA checks.

## Data and access rules

Supabase migrations under `supabase/migrations/` define the relational model, score and character calculations, role checks, and media policies. Important boundaries include:

1. **Gym roles are verified.** A sign-in role selector changes the intended workspace; membership and platform-admin records determine real access.
2. **Membership scopes operations.** Trainers and owners see permitted gym records. Community reading spans active gym accounts, while publishing remains attached to an author's own gym.
3. **Client writes are narrow.** Sensitive score and attendance transitions use database rules and scoped functions. Members cannot write their own PQ total or manually insert step rows.
4. **Public community identity is minimal.** Community profile cards expose display name and avatar rather than entire account records.
5. **Payments are server-mediated.** Client screens do not contain payment secrets or mark a payment successful by themselves.

For the migration order and historical design decisions, start with [Supabase setup](supabase/README.md) and the [documentation index](docs/README.md).

## Mobile capabilities

| Capability | Mobile behavior | Web behavior |
| --- | --- | --- |
| Steps | iOS Core Motion; Android Health Connect in a custom build | Shows the stored value and explains that sensor access needs the installed app |
| Attendance location | Uses the device location for gym check-in eligibility | Browser location may be limited by device and permission support |
| Meal evidence | Uses the camera or supported media capture flow | Depends on browser capture support |
| Character motion | Local interactive artwork and animation | Web-compatible presentation where available |

Android Health Connect requires a newly built native package. Expo Go cannot supply that integration. The latest Android package was blocked by missing EAS project access at the last verification; see [release guidance](docs/RELEASE.md). This is a build-access boundary, not a database setup step.

## Deployment

`vercel.json` exports the Expo web build and rewrites application paths to the web shell. The root application is deployed at [www.pqfit.club](https://www.pqfit.club/). The Next.js admin console is deployed as a separate project, with `admin/` as its application root.

For a new environment:

1. Configure public app variables and server-only payment variables in the hosting environment.
2. Connect the correct Supabase project and apply the migrations using the organization's approved database process.
3. Verify Auth redirect URLs for HTTPS and native scheme callbacks.
4. Build and test native packages on physical devices before distributing them.
5. Verify provider webhooks and payment flows with approved test and live credentials.

Do not infer native release readiness from a successful web deployment.

## Current release boundaries

The source includes working UI and Supabase-backed flows. The following checks or external prerequisites remain explicit:

- A fresh Android build needs EAS access to the PQ FIT project before Health Connect step tracking can be verified on a device.
- Real iOS and Android step totals, motion permission, and score refresh need physical-device testing.
- Community photo and video capture, upload and playback need an authenticated device test.
- Payment collection and payouts depend on provider account approval, live credentials, linked accounts and end-to-end webhook verification. Do not treat a placeholder or QA checkout as a live payout rail.
- Legal text and consent flow require the approved final Terms and Privacy Notice before publication.

The [release checklist](docs/RELEASE.md) separates checks completed in source and Supabase from those that need a device, hosting access or provider approval.

## Documentation

- [Documentation index](docs/README.md) — current guides and dated historical notes
- [Architecture](docs/ARCHITECTURE.md) — application boundaries and data flow
- [Role workflows](docs/ROLE_WORKFLOWS.md) — member, trainer, owner and admin journeys
- [Development guide](docs/DEVELOPMENT.md) — commands and environment setup
- [Release guidance](docs/RELEASE.md) — verification and pending external checks
- [Brand and assets](docs/BRAND_AND_ASSETS.md) — logo, local artwork and attribution notes
- [Supabase setup](supabase/README.md) — database history and policies
- [Interactive verification report](reports/dec16-client-requests/index.html) — dated screenshots and evidence
- [LaTeX report source](reports/dec16-client-requests/pqfit-verification.tex) — editable source for the PDF report

Historical implementation notes in `docs/` record earlier iterations and should be read with their dates. This README and the release guide describe the current repository layout and open checks.
