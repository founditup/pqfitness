# Progress analytics, challenges, and GROOT — 1 December 2026

## Shipped in this branch

- The Expo progress screen has weekly and month-to-date views based on the gym timezone. Only scheduled sessions through today enter the adherence denominator; rest days and future sessions do not count as missed. Verified exercise instances and set history are shown separately from PQ Score and character rank.
- Set history exposes the entry source, verification state, variation, unit, and loading context. Comparable load records group only matching exercise, variation, unit, loading context, and verification state.
- Trainers can draft challenges against a published plan assigned to their member, then activate them. The member sees active challenges. Progress counts unique trainer-verified completed exercise instances tied to plan versions. The database prevents an unearned completion. Trainers can save progress reviews for their assigned members; gym owners can read those reviews.
- GROOT has a role-aware, rules-based briefing using live role-scoped records. It does not invent absent metrics or alter plans. It handles urgent symptom language with a care-seeking response. The screen explicitly identifies its rules-based nature and the inactive push channel.
- GROOT notification preferences default to opt-out, use gym-local quiet hours and a daily cap, and record opt-in changes. The private notification job table has RLS enabled with no client policy by design; the server-side delivery worker is not present.

## Database changes

`20261201114420_groot_foundation.sql`, `20261201114659_progress_challenges.sql`, `20261201114839_challenge_progress.sql`, and `20261201115251_exercise_performance_views.sql` were applied to the connected Supabase project. Public tables use role-scoped RLS. The derived views use security-invoker semantics. Challenge progress comes from verified exercise instances, not a client-supplied counter.

## Remaining implementation

- No model gateway, prompt safety evaluation, APNs/FCM registration, delivery worker, scheduler, or push receipt pipeline is configured. GROOT is not a generative AI assistant and sends no push notifications.
- The analytics screen currently loads capped recent assignments, sessions, instances, and set history for mobile responsiveness; full historical reporting needs server-side pagination or aggregates. Formal challenge progress events and trainer-visible review reminders remain to build.
- Existing legacy demo workouts lack exercise instances and set records. New workout sessions use published plan snapshots. Analytics must show an empty state rather than fabricate legacy history.
- Supabase Auth leaked-password protection is still reported as a security advisor warning. The private GROOT job queue's no-policy advisor notice is intentional.

## Verification

- `npx tsc --noEmit` passed after integration.
- Date/period calculations were exercised for week boundaries, future sessions, rest days, and verified numerators.
- A live trainer account created and activated a challenge. The member could read its progress. A direct client attempt to mark an unearned challenge completed was rejected by database rules.
- A member could create default opt-out GROOT settings and read their own settings. A client attempt to insert a notification was denied.
