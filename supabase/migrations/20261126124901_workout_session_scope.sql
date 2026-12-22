-- A trainer loses workout visibility when their gym membership is suspended.
-- Combine owner and member access in one policy to avoid duplicate SELECT checks.
drop policy if exists sessions_access on public.workout_sessions;
drop policy if exists sessions_owner_access on public.workout_sessions;
create policy sessions_access on public.workout_sessions for select to authenticated
using (
  member_id = (select auth.uid())
  or (select private.is_platform_admin())
  or (select private.has_gym_role(gym_id, array['owner']))
  or (
    (select private.has_gym_role(gym_id, array['trainer']))
    and exists (
      select 1 from public.trainer_assignments a
      where a.gym_id = workout_sessions.gym_id
        and a.member_id = workout_sessions.member_id
        and a.trainer_id = (select auth.uid())
    )
  )
);
