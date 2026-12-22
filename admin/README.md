# PQ FIT platform console

This Next.js application is the separate web console for platform administration and diet-plan publishing. It is not a mobile Expo screen.

## Local run

```bash
npm ci
cp .env.local.example .env.local
npm run dev
```

Open `http://localhost:8090`. Set the public Supabase URL and publishable key in `.env.local`. A user must also have the appropriate server-side platform access record; changing a client-side role value does not grant permission.

## Checks

```bash
npm run typecheck
npm run build
```

Keep any privileged data operation behind verified policies or a trusted server path. Do not put a Supabase server key or payment secret in a `NEXT_PUBLIC_` variable.

The [root README](../README.md) describes the full product and its release boundaries.
