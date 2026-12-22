# Architecture

PQ FIT has two user-facing applications backed by one Supabase project. The Expo app serves members, trainers and gym owners. The Next.js app under `admin/` serves platform administrators and diet-plan operations. Server routes under `api/` handle web payment requests and provider callbacks.

```text
Expo app (iOS, Android, web)       Next.js admin console
              │                             │
              ├──────── Supabase Auth ───────┤
              │                             │
              └──── Postgres + Storage ──────┘
                           │
                server-side payment routes
                           │
                    external provider
```

## Client application

`App.tsx` establishes the theme and routes authenticated identities. `src/screens/AccessScreen.tsx` handles account entry. `src/screens/MemberEntryGate.tsx` checks whether a new member or trainer must complete onboarding before opening the workspace. `src/screens/LiveWorkspaceScreen.tsx` connects the role workspaces and shared screens.

The app uses platform-specific files where a native capability differs from the browser. For example, `src/useAutomaticSteps.native.ts` reads device steps; the web implementation reports that a mobile installation is needed.

The demo client in `src/data/demoClient.ts` stores sample interactions locally. It is intentionally independent from production accounts and payment records.

## Data model

The migrations under `supabase/migrations/` define gym membership, plans, sessions, bookings, nutrition evidence, step totals, community content, score and character progress. They also define row-level security and functions for transitions that cannot be safely trusted to client-side state.

Important identifiers are the signed-in user, their verified gym membership and gym ID. A role selection on the login screen is presentation state; it does not grant data access. The server and database must recheck the user's actual role for every protected operation.

## Server routes

`api/` contains web endpoints that run outside the Expo bundle. Secrets for Supabase service operations and payment providers must be present only in the hosting environment. A client can initiate a request but cannot assert that a payment succeeded. Provider callbacks and verified records determine payment state.

## Admin console

`admin/` is a standalone Next.js project with its own dependencies and public Supabase configuration. Administrator authority is checked against platform access records, not a client-provided role flag. The console is deployed separately from the Expo web app.

## Access and privacy

- Gym operations are scoped to active memberships and approved trainer assignments.
- The community feed is readable by active users across gyms; writing remains tied to the author's gym.
- Public community identity cards expose only display name and avatar URL.
- Media buckets have their own read and write policies.
- Native sensor totals are client-reported. Server validation limits the accepted user, gym, date, source and range; it does not attest sensor hardware.

## Deployment boundaries

The root `vercel.json` exports Expo web. Android and iOS distribution require native builds and device checks. The admin console is a separate web deployment. See [Release](RELEASE.md) for the checks that should accompany a new version.
