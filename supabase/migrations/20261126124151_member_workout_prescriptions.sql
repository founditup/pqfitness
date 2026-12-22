-- A trainer prescribes a published gym workout to an assigned member.
create table public.member_workout_assignments (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references public.gyms(id) on delete cascade,
  member_id uuid not null references auth.users(id) on delete cascade,
  plan_id uuid not null references public.workout_plans(id) on delete cascade,
  assigned_by uuid not null references auth.users(id),
  assigned_at timestamptz not null default now(),
  completed_at timestamptz,
  foreign key(gym_id,member_id) references public.gym_memberships(gym_id,user_id)
);
create unique index member_workout_active_unique on public.member_workout_assignments(gym_id,member_id,plan_id) where completed_at is null;
create index member_workout_member_idx on public.member_workout_assignments(member_id,assigned_at desc);
create index member_workout_plan_idx on public.member_workout_assignments(plan_id);
create index member_workout_assigned_by_idx on public.member_workout_assignments(assigned_by);
alter table public.member_workout_assignments enable row level security;
create policy member_workout_read on public.member_workout_assignments for select to authenticated
using(member_id=(select auth.uid()) or (select private.has_gym_role(gym_id,array['owner'])) or
  ((select private.has_gym_role(gym_id,array['trainer'])) and exists(
    select 1 from public.trainer_assignments a where a.gym_id=member_workout_assignments.gym_id
      and a.trainer_id=(select auth.uid()) and a.member_id=member_workout_assignments.member_id)));
create policy member_workout_staff_insert on public.member_workout_assignments for insert to authenticated
with check(assigned_by=(select auth.uid()) and
  ((select private.has_gym_role(gym_id,array['owner'])) or
   ((select private.has_gym_role(gym_id,array['trainer'])) and exists(
     select 1 from public.trainer_assignments a where a.gym_id=member_workout_assignments.gym_id
       and a.trainer_id=(select auth.uid()) and a.member_id=member_workout_assignments.member_id))));
revoke all on public.member_workout_assignments from anon,authenticated;
grant select,insert(gym_id,member_id,plan_id) on public.member_workout_assignments to authenticated;

create function private.validate_member_workout_assignment() returns trigger
language plpgsql security definer set search_path=''
as $$ begin
  if not exists(select 1 from public.gym_memberships m where m.gym_id=new.gym_id and m.user_id=new.member_id and m.role='member' and m.status='active') then
    raise exception 'An active member is required'; end if;
  if not exists(select 1 from public.workout_plans p where p.id=new.plan_id and p.gym_id=new.gym_id and p.is_published) then
    raise exception 'Choose a published workout from this gym'; end if;
  new.assigned_by:=auth.uid();new.assigned_at:=now();new.completed_at:=null;
  return new;
end $$;
revoke all on function private.validate_member_workout_assignment() from public,anon,authenticated;
create trigger validate_member_workout_assignment before insert on public.member_workout_assignments
for each row execute function private.validate_member_workout_assignment();

create function private.complete_member_workout_assignment() returns trigger
language plpgsql security definer set search_path=''
as $$ begin
  if old.status='in_progress' and new.status='completed' and new.plan_id is not null then
    update public.member_workout_assignments a set completed_at=now()
    where a.gym_id=new.gym_id and a.member_id=new.member_id and a.plan_id=new.plan_id and a.completed_at is null;
  end if;
  return new;
end $$;
revoke all on function private.complete_member_workout_assignment() from public,anon,authenticated;
create trigger complete_member_workout_assignment after update on public.workout_sessions
for each row execute function private.complete_member_workout_assignment();

-- PQ credits and completed workouts are visible to the responsible staff.
drop policy score_events_access on public.score_events;
create policy score_events_access on public.score_events for select to authenticated
using(member_id=(select auth.uid()) or (select private.is_platform_admin()) or
  (select private.has_gym_role(gym_id,array['owner'])) or
  ((select private.has_gym_role(gym_id,array['trainer'])) and exists(
    select 1 from public.trainer_assignments a where a.gym_id=score_events.gym_id
      and a.trainer_id=(select auth.uid()) and a.member_id=score_events.member_id)));
create policy sessions_owner_access on public.workout_sessions for select to authenticated
using((select private.has_gym_role(gym_id,array['owner'])));
