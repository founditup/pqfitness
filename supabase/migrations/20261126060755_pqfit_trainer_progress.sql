-- Trainers may read progress only for their active assignments in the same gym.
drop policy progress_access on public.member_progress;
create policy progress_access on public.member_progress for select to authenticated
using(
  member_id=(select auth.uid())
  or (select private.is_platform_admin())
  or (select private.has_gym_role(gym_id,array['owner']))
  or (
    (select private.has_gym_role(gym_id,array['trainer']))
    and exists(
      select 1 from public.trainer_assignments a
      where a.gym_id=member_progress.gym_id
        and a.member_id=member_progress.member_id
        and a.trainer_id=(select auth.uid())
    )
  )
);
