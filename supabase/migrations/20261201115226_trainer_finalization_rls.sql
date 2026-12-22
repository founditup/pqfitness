-- Finalization needs no public SECURITY DEFINER RPC. Trainer RLS grants only
-- terminal status updates; the trigger independently checks verified instances.
create policy sessions_trainer_finalize on public.workout_sessions for update to authenticated
using(status='in_progress' and (select private.has_gym_role(gym_id,array['trainer'])) and exists(
  select 1 from public.trainer_assignments a where a.gym_id=workout_sessions.gym_id
    and a.member_id=workout_sessions.member_id and a.trainer_id=(select auth.uid())
))
with check(status in ('completed','partially_completed') and (select private.has_gym_role(gym_id,array['trainer'])) and exists(
  select 1 from public.trainer_assignments a where a.gym_id=workout_sessions.gym_id
    and a.member_id=workout_sessions.member_id and a.trainer_id=(select auth.uid())
));

create or replace function private.guard_workout_completion() returns trigger
language plpgsql security definer set search_path=''
as $$
declare total_exercises integer; pending integer; incomplete integer;
begin
  if new.status in ('completed','partially_completed') and old.status is distinct from new.status then
    if not private.has_gym_role(old.gym_id,array['trainer']) or not exists(
      select 1 from public.trainer_assignments a
      where a.gym_id=old.gym_id and a.member_id=old.member_id and a.trainer_id=auth.uid()
    ) then raise exception 'Assigned trainer verification is required'; end if;
    select count(*),
      count(*) filter(where status not in ('verified_completed','verified_partial','not_completed','skipped','replaced')),
      count(*) filter(where pq_eligible and status<>'verified_completed')
      into total_exercises,pending,incomplete
    from public.exercise_instances where session_id=old.id;
    if total_exercises=0 or pending>0 then raise exception 'Verify every assigned exercise before finalizing'; end if;
    if new.status='completed' and incomplete>0 then raise exception 'Incomplete eligible exercises require partial status'; end if;
    if new.status='partially_completed' and incomplete=0 then raise exception 'All exercises are complete'; end if;
  end if;
  return new;
end $$;

create or replace function public.finalize_verified_workout(p_session_id uuid) returns text
language plpgsql security invoker set search_path=''
as $$
declare s public.workout_sessions%rowtype; total_exercises integer; pending integer; incomplete integer; result_status text;
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  select * into s from public.workout_sessions where id=p_session_id for update;
  if s.id is null or s.status<>'in_progress' then raise exception 'Active session not found'; end if;
  if not private.has_gym_role(s.gym_id,array['trainer']) or not exists(
    select 1 from public.trainer_assignments a
    where a.gym_id=s.gym_id and a.member_id=s.member_id and a.trainer_id=auth.uid()
  ) then raise exception 'Assigned trainer required'; end if;
  select count(*),
    count(*) filter(where status not in ('verified_completed','verified_partial','not_completed','skipped','replaced')),
    count(*) filter(where pq_eligible and status<>'verified_completed')
  into total_exercises,pending,incomplete
  from public.exercise_instances where session_id=s.id;
  if total_exercises=0 or pending>0 then raise exception 'Verify every exercise before finalizing'; end if;
  result_status:=case when incomplete=0 then 'completed' else 'partially_completed' end;
  update public.workout_sessions set status=result_status where id=s.id;
  return result_status;
end $$;
