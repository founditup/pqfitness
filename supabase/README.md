# PQ FIT database

Project ref: `wpewaoqysreitbwivgqz`. Apply the migrations in order to a new Supabase environment. The gym operations filenames match their connected-project migration history.

## Access and provisioning

Supabase Auth creates `public.profiles` automatically. The live Auth settings checked on 26 November 2026 have email signup enabled, email confirmation required, and anonymous signup disabled. A confirmed user can create one gym and become its owner through `create_my_gym`. An owner can issue expiring member or trainer invites. Clients can read their own `gym_memberships` and call `get_my_access()`; they cannot directly assign themselves a role. The platform super-admin role is separately provisioned. To bootstrap the first platform administrator, first sign up with a verified account, then run this in the Supabase SQL editor with the confirmed email:

```sql
insert into private.platform_admins (user_id)
select id from auth.users where email = '<confirmed-admin-email>'
on conflict (user_id) do nothing;
```

Confirm the insert affected one row. A platform administrator can create gyms and gym memberships. A gym owner can manage members, trainers, assignments, attendance, slots, workout plans and member/trainer invites. `private.platform_admins` has RLS, an explicit deny policy, and no client grants.

### First-run RPCs

- `create_my_gym({p_name,p_slug,p_timezone:'Asia/Kolkata',p_city:null})` returns the gym UUID. The email must be confirmed. The RPC creates the gym and owner membership in one transaction. An account can self-create one gym.
- `create_gym_invite({p_gym_id,p_role:'member'|'trainer',p_max_uses:1,p_expires_hours:72})` returns one row `{invite_id,invite_code,expires_at}`. Only an active owner or platform admin can issue it. Copy the 48-character code immediately; only a SHA-256 hash is stored. At most 20 active invites per gym and 10 new invites per gym per hour are allowed.
- `accept_gym_invite({p_code})` returns a membership UUID for a confirmed account. Invite expiry, use count, revocation and role are checked under a row lock. The client should then requery its memberships.
- `revoke_gym_invite({p_invite_id})` returns `true` for an owner/admin of the invite's gym.
- `list_gym_invites({p_gym_id})` returns up to 100 recent rows `{id,role,max_uses,use_count,expires_at,revoked_at,created_at}` for an owner/admin. Neither raw codes nor hashes are returned.

Invites never confer owner or platform-admin privileges. The first owner no longer depends on a pre-seeded platform admin.

### Auth redirect setup

The Supabase connector does not expose Auth Site URL or redirect allow-list settings, so those settings must be verified in **Supabase Dashboard → Authentication → URL Configuration**. For the Expo native build, configure an app scheme such as `pqfit` and allow the exact `pqfit://auth/callback` redirect. Pass it as `emailRedirectTo` on signup and `redirectTo` on password reset. Handle the incoming PKCE `code` with `exchangeCodeForSession`; on recovery, show a password form and call `updateUser({password})`. Add exact HTTPS web callback URLs for web builds. Set Site URL to the canonical HTTPS app URL when it exists; do not rely on an unverified fallback URL for production email links.

## Client data flow

- Resolve access: `supabase.rpc('get_my_access')` returns one row with `is_super_admin`. Query `gym_memberships` by the signed-in user ID for gym roles.
- Book: insert `slot_bookings` with `slot_id`, `gym_id`, `user_id`. A trigger locks the slot, checks its gym, future time, open state and capacity. Set `status` to `cancelled` to cancel, or back to `confirmed` to rebook.
- Read occupancy: `get_slot_availability({p_gym_id})` returns future slot rows `{slot_id,confirmed_count,capacity,available}` to an active gym member. This is the accurate total; RLS exposes only the current member's own `slot_bookings` rows.
- Start workout: insert `workout_sessions` with `gym_id`, `member_id`, a plan ID, and `status: 'in_progress'`. The database overwrites `started_at` with server time. After ten elapsed minutes, complete with an update to `status: 'completed'`. Before that point the update fails with `Workout must run for at least 10 minutes before completion`; keep the session active and show a remaining-time message in the UI.
- Log meal: insert `nutrition_logs` with gym/member IDs, gym-local `logged_on` date, meal type and title.
- Read score and rank: `member_progress_with_rank`. The event ledger is in `score_events`; both are read-only to clients.

An active trainer can read `member_progress` and its rank view only for active member memberships assigned to that trainer in the same gym. An unassigned trainer sees no member progress rows; suspending the member or trainer ends that access.

Completing a published workout plan after ten elapsed minutes awards 60 points once per gym-local day. The first nutrition log for the current gym-local day awards 35 points. The database uses unique idempotency keys and updates progress in the same transaction. The game thresholds are seeded in `character_levels`. The exact scoring formula can be evolved in a new migration.

`membership_payments` is a read-only client projection for owner revenue metrics. A trusted payment integration must write verified payment records; the UI must not imply that a payment was processed before that integration exists. The connected project contains one isolated QA gym with three test accounts and activity logs for workflow verification; it has no synthetic payment records.

## Gym operations added 26 November 2026

- `get_gym_owner_summary({p_gym_id})` returns exact active member and trainer counts, today's reservations and check-ins in the gym timezone, and paid/pending/refunded payment totals in minor currency units. It is scoped to a verified owner and runs as the caller.
- Owners can change **status only** on member and trainer memberships. They cannot change membership identity, role or another owner's account from the app. The owner roster retains names for suspended users so access can be restored.
- Owners assign and remove trainer/member pairings. Trainers see only assigned members, can record their attendance, publish plans and write private coaching notes. Owners can read the notes; members do not see them.
- `gym_checkins` records one arrival per member per gym-local day. A supplied reservation must belong to that member, gym and day. A server trigger awards 25 attendance PQ once with an idempotency key; client code cannot set the timestamp or award points directly.
- The owner Revenue view reads the last 50 payment rows and uses the exact server aggregate for totals. No payment ingestion/provider is configured, so an empty live gym correctly shows zero. Do not insert synthetic payment rows into production reporting.
- Staff workspaces refresh from Supabase every 45 seconds and after writes. Lists currently cap at 500 memberships and bookings, 100 notes and check-ins, 50 payments and upcoming slots. Add server paging before a gym exceeds these limits.

The operations migrations are `20261126122453_gym_operations.sql`, `20261126122929_gym_operations_hardening.sql`, `20261126123000_gym_operations_indexes.sql`, `20261126123049_trainer_roster_scope.sql`, `20261126124151_member_workout_prescriptions.sql`, and `20261126124901_workout_session_scope.sql`. They were applied to the connected project. The generated `database.types.ts` was refreshed from that project.

## Prescribed training and credit visibility

`member_workout_assignments` links an active member to a published workout in the same gym. An owner can prescribe to any active member; a trainer can prescribe only to an actively assigned athlete. The database stamps `assigned_by` and `assigned_at`, prevents a duplicate active prescription for the same plan/member, and marks it complete when the corresponding valid workout session completes. Members read their own prescriptions. Owners see their gym's prescriptions; trainers see only their assigned athletes' prescriptions, completed workout sessions, and PQ credit events. PQ is awarded by server triggers and remains read-only to app clients.
