-- Targeted indexes and RLS/policy refinements after live advisor review.
create index member_progress_member_idx on public.member_progress(member_id);
create index nutrition_logs_gym_member_idx on public.nutrition_logs(gym_id,member_id);
create index score_events_gym_member_idx on public.score_events(gym_id,member_id);
create index slot_bookings_gym_user_idx on public.slot_bookings(gym_id,user_id);
create index trainer_assignments_gym_member_idx on public.trainer_assignments(gym_id,member_id);
create index trainer_assignments_trainer_idx on public.trainer_assignments(trainer_id);
create index workout_plans_created_by_idx on public.workout_plans(created_by);
create index workout_sessions_gym_member_idx on public.workout_sessions(gym_id,member_id);
create index workout_sessions_plan_idx on public.workout_sessions(plan_id);

-- Preserve the event ledger even when trusted server credentials are used.
create function private.reject_score_event_mutation() returns trigger
language plpgsql security definer set search_path=''
as $$ begin raise exception 'Score events are append-only'; end $$;
revoke all on function private.reject_score_event_mutation() from public,anon,authenticated;
create trigger reject_score_event_mutation before update or delete on public.score_events
for each row execute function private.reject_score_event_mutation();

create function private.can_view_profile(target_user uuid) returns boolean
language sql stable security definer set search_path=''
as $$ select exists (
  select 1 from public.gym_memberships mine
  join public.gym_memberships theirs on theirs.gym_id=mine.gym_id
  where mine.user_id=(select auth.uid()) and mine.status='active'
    and mine.role='owner' and theirs.user_id=target_user and theirs.status='active'
) or exists (
  select 1 from public.trainer_assignments a
  where a.trainer_id=(select auth.uid()) and a.member_id=target_user
    and exists(select 1 from public.gym_memberships m where m.gym_id=a.gym_id
      and m.user_id=a.trainer_id and m.status='active' and m.role='trainer')
) $$;
revoke all on function private.can_view_profile(uuid) from public,anon,authenticated;
grant execute on function private.can_view_profile(uuid) to authenticated;
drop policy profiles_own_select on public.profiles;
create policy profiles_access on public.profiles for select to authenticated
using(id=(select auth.uid()) or (select private.is_platform_admin()) or
      (select private.can_view_profile(id)));

-- FOR ALL policies also participate in SELECT, causing duplicate evaluations.
drop policy gyms_admin_write on public.gyms;
create policy gyms_admin_insert on public.gyms for insert to authenticated
with check((select private.is_platform_admin()));
create policy gyms_admin_update on public.gyms for update to authenticated
using((select private.is_platform_admin())) with check((select private.is_platform_admin()));
create policy gyms_admin_delete on public.gyms for delete to authenticated
using((select private.is_platform_admin()));
drop policy memberships_admin_write on public.gym_memberships;
create policy memberships_admin_insert on public.gym_memberships for insert to authenticated
with check((select private.is_platform_admin()));
create policy memberships_admin_update on public.gym_memberships for update to authenticated
using((select private.is_platform_admin())) with check((select private.is_platform_admin()));
create policy memberships_admin_delete on public.gym_memberships for delete to authenticated
using((select private.is_platform_admin()));
drop policy assignments_owner_write on public.trainer_assignments;
create policy assignments_owner_insert on public.trainer_assignments for insert to authenticated
with check((select private.has_gym_role(gym_id,array['owner'])) or (select private.is_platform_admin()));
create policy assignments_owner_update on public.trainer_assignments for update to authenticated
using((select private.has_gym_role(gym_id,array['owner'])) or (select private.is_platform_admin()))
with check((select private.has_gym_role(gym_id,array['owner'])) or (select private.is_platform_admin()));
create policy assignments_owner_delete on public.trainer_assignments for delete to authenticated
using((select private.has_gym_role(gym_id,array['owner'])) or (select private.is_platform_admin()));
drop policy slots_owner_write on public.gym_slots;
create policy slots_owner_insert on public.gym_slots for insert to authenticated
with check((select private.has_gym_role(gym_id,array['owner'])) or (select private.is_platform_admin()));
create policy slots_owner_update on public.gym_slots for update to authenticated
using((select private.has_gym_role(gym_id,array['owner'])) or (select private.is_platform_admin()))
with check((select private.has_gym_role(gym_id,array['owner'])) or (select private.is_platform_admin()));
create policy slots_owner_delete on public.gym_slots for delete to authenticated
using((select private.has_gym_role(gym_id,array['owner'])) or (select private.is_platform_admin()));
drop policy plans_staff_write on public.workout_plans;
create policy plans_staff_insert on public.workout_plans for insert to authenticated
with check((select private.has_gym_role(gym_id,array['trainer','owner'])) or (select private.is_platform_admin()));
create policy plans_staff_update on public.workout_plans for update to authenticated
using((select private.has_gym_role(gym_id,array['trainer','owner'])) or (select private.is_platform_admin()))
with check((select private.has_gym_role(gym_id,array['trainer','owner'])) or (select private.is_platform_admin()));
create policy plans_staff_delete on public.workout_plans for delete to authenticated
using((select private.has_gym_role(gym_id,array['trainer','owner'])) or (select private.is_platform_admin()));
