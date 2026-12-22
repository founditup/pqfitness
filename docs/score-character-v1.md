# PQ FIT V1 score and character implementation

Applied to connected Supabase project on 1 December 2026. Source migrations:
`20261201114929_pq_v1_score_character.sql` and
`20261201115108_character_progress_precision.sql`,
`20261201115537_meal_evidence_storage.sql`,
`20261201115558_character_progress_gym_scope.sql`, and
`20261201115832_progress_rank_gym_join.sql`, and
`20261201115935_meal_evidence_path_guard.sql`, and
`20261201121023_pq_daily_finalize_cron.sql`.

## PQ score

The daily backend view `pq_daily_breakdown` includes only weekdays selected in
`member_fitness_profiles`. It uses `member_schedule_history` to preserve the
weekday selection that was effective on each day. Rest days are excluded.
Workout is 400 maximum, staff check-in 300, accepted meal capture 200 and valid
hydration 100. A component is N/A if its assignment or target does not exist;
the applicable component weights are normalized back to 1,000. The workout
numerator counts trainer-verified completed eligible exercise instances, and
the denominator includes assigned eligible exercises even when no session
started. Partial or unverified instances earn zero in this V1 rule.

`member_pq_summary` exposes provisional current-day PQ, finalized 7-day
average, and finalized 28-day average. The main score remains null and its
status is `building` until at least seven finalized selected workout days
exist. `pq_daily_score_snapshots` stores append-only revisions after source
changes. `private.finalize_pq_days()` fills no-show snapshots for the prior
gym-local day; the live calculation view remains accurate even before this
routine runs.

Prior fixed 25/60/35 lifetime credits remain historical in `score_events` but
their award triggers are disabled. New PQ is never a cumulative credit total.
Supabase Cron runs `private.finalize_pq_days()` hourly at minute 15 UTC, so
each gym's prior day becomes final after its own local midnight. The sweep
backfills missed finalized selected days within the rolling 28-day window.
`private.record_pq_day` compares its last snapshot payload and adds no
duplicate revision on repeated runs. The job runs as `postgres`; anonymous
and authenticated roles have no Cron schema usage or finalizer execute grant.

The PQ Score specification says the workout ratio should use verified planned
workload such as sets. The more specific Workout Logic handover says the V1
workout ratio should use completed eligible exercise instances, with partial
instances earning zero. The latter rule is implemented; set records remain
available for performance analytics. The weights 400/300/200/100 come from
the PQ Score PDF. The message's example 200/350/250/150 totals 950 and was
treated as inspiration, not the normative formula.

## Character evolution

`member_character_progress` is a lifetime projection of unique
`exercise_verifications` with `status='verified_completed'`. No score,
attendance, meal, hydration, set or rep value changes rank. Inclusive ranges
are Pawn 0–200, Knight 201–500, Bishop 501–1,500, Rook 1,501–2,500,
Minister 2,501–3,500, and King 3,501+ with visual mastery at 5,000.
`character_unlocks` keeps permanent achievements;
`character_unlock_presentations` queues pending rank celebrations. A
showcase is private by default. After `character_showcase_settings.is_enabled`
is set by the member, `character_showcase` exposes only achievement fields
to an active member in the same gym. It contains no PQ or health records.
Both `member_character_progress` and `member_progress_with_rank` include
`gym_id` for scoped member rosters.

## Fuel workflow

`FuelEvidenceScreen` renders today's assigned meals and hydration target. A
member takes a new camera photo; the JPEG is uploaded to private
`pq-meal-evidence` Storage and a pending capture row is inserted. The server
checks that the uploaded object exists and is under the member's own folder.
`StaffFuelScreen` lets the owner or assigned trainer prescribe meals, set a
daily water target, inspect a short-lived signed image URL, and accept or
reject a capture with a reason. Only accepted captures affect diet PQ.
Storage policies allow member upload and authorized review; evidence updates
and deletes are disabled. The client camera flow prevents gallery selection,
though a client device by itself cannot prove physical meal authenticity.

## Verified database checks

- Pawn 0 = 0%; Pawn 200 = 100%; Knight 201 = 0.33%; King 3,501 = 0.07%;
  King 5,000 = 100%.
- A selected day with 300 attendance points and 2,400/3,000 ml hydration
  scored 380/400 raw, normalized to 950.
- A pending meal capture earned zero; accepting one of two assigned meals
  earned 100 diet points.
- Six finalized selected days kept the main PQ null; seven exposed a numeric
  average. These fixtures were transaction rolled back.
- Private showcase returned zero rows to the owner. Enabling sharing in a
  rolled-back transaction returned one achievement-only row.
- Live member and trainer workout fixture denied member self-verification; a
  trainer-verified completed instance incremented the member's exercise count
  to one while the member remained Pawn.
- Cron job `pq-fit-finalize-daily` is active as `postgres` on `15 * * * *`.
  A rolled-back history fixture generated finalized zero-point no-show days on
  the first sweep and zero new snapshots on the second sweep; the source
  schedule was unchanged afterward. Anonymous and authenticated roles cannot
  use the Cron schema or execute the finalizer.

## Release work

Camera capture and Storage upload still require device QA. The review is a
staff action, not an automated image-classification system. Correction audit
UX and reduced-motion celebration UI remain to be
verified before claiming every PDF acceptance item complete.
