# Try PQ FIT

Open http://localhost:8083 and choose **Try the interactive demo** below the live sign-in form. Select a role to fill its credentials, then choose Enter demo.

| Role | Email | Password |
| --- | --- | --- |
| Member | member@demo.pqfit.test | DemoFit!2026 |
| Trainer | trainer@demo.pqfit.test | DemoFit!2026 |
| Gym owner | owner@demo.pqfit.test | DemoFit!2026 |


These are local demonstration identities, not Supabase accounts. The banner always identifies demo mode. Demo records persist on this device. Sign out through Profile to switch roles; use Exit demo for real sign-in. Reset sample data on the demo login restores the initial dataset. New demo profiles use a generated email shown in Profile and the same public demo password. Do not use a personal password in demo mode.

Member: reserve/cancel a gym slot, start/complete a workout, log nutrition, and open Progress. The initial 768 score advances to 828/Bishop on the first completed demo workout. Demo workouts complete immediately; real workouts retain their server-enforced duration. Daily points are idempotent.

Trainer: review assigned athletes and publish a plan. Owner: inspect the roster, manage plans, create slots and sample invites. The super admin preview is a separate Next.js web console at http://localhost:8090 with its own sample credential shown there. Switch roles to see changes on the same device. Sample invitations do not grant real access.

Create demo profile tests local onboarding. Real Create account uses Supabase email verification and verified gym invitations/owner setup. See live-readiness.md for remaining deployment requirements; local demo verification does not establish production readiness.

Appearance: choose Plum & Gold or Ivory & Violet on live sign-in or Profile. Choice persists. Orbitron is used for titles/scores, Poppins for body, Montserrat for actions/labels, DM Sans for captions.
