-- Trainers see and check in only the members assigned to them.
drop policy memberships_access on public.gym_memberships;
create policy memberships_access on public.gym_memberships for select to authenticated
using(user_id=(select auth.uid()) or (select private.is_platform_admin()) or
      (select private.has_gym_role(gym_id,array['owner'])) or
      (role='member' and (select private.has_gym_role(gym_id,array['trainer'])) and exists(
        select 1 from public.trainer_assignments a where a.gym_id=gym_memberships.gym_id
          and a.member_id=gym_memberships.user_id and a.trainer_id=(select auth.uid()))));

drop policy gym_checkins_read on public.gym_checkins;
create policy gym_checkins_read on public.gym_checkins for select to authenticated
using(member_id=(select auth.uid()) or (select private.has_gym_role(gym_id,array['owner'])) or
      (select private.is_platform_admin()) or
      ((select private.has_gym_role(gym_id,array['trainer'])) and exists(
        select 1 from public.trainer_assignments a where a.gym_id=gym_checkins.gym_id
          and a.member_id=gym_checkins.member_id and a.trainer_id=(select auth.uid()))));

drop policy gym_checkins_staff_insert on public.gym_checkins;
create policy gym_checkins_staff_insert on public.gym_checkins for insert to authenticated
with check(checked_in_by=(select auth.uid()) and
  ((select private.has_gym_role(gym_id,array['owner'])) or
   ((select private.has_gym_role(gym_id,array['trainer'])) and exists(
     select 1 from public.trainer_assignments a where a.gym_id=gym_checkins.gym_id
       and a.member_id=gym_checkins.member_id and a.trainer_id=(select auth.uid())))));
