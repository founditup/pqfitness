-- Member actions may start/abandon a workout, but only an assigned trainer may
-- mark exercise-verified sessions complete or partially complete.
alter table public.workout_sessions drop constraint workout_sessions_status_check;
alter table public.workout_sessions add constraint workout_sessions_status_check
  check(status in ('in_progress','completed','partially_completed','abandoned'));

create or replace function private.validate_workout_session() returns trigger
language plpgsql security definer set search_path=''
as $$ begin
  if new.plan_id is not null and not exists (
    select 1 from public.workout_plans p where p.id=new.plan_id and p.gym_id=new.gym_id
  ) then raise exception 'Workout plan is not in this gym'; end if;
  if tg_op='INSERT' then
    if new.status<>'in_progress' or new.completed_at is not null then
      raise exception 'New sessions must start in progress';
    end if;
    new.started_at:=clock_timestamp();
  else
    if new.id<>old.id or new.gym_id<>old.gym_id or new.member_id<>old.member_id
       or new.plan_id is distinct from old.plan_id or new.started_at<>old.started_at
       or new.plan_version_id is distinct from old.plan_version_id
       or new.scheduled_date is distinct from old.scheduled_date then
      raise exception 'Workout session identity cannot change';
    end if;
    if old.status<>'in_progress' then raise exception 'Finished sessions cannot change'; end if;
    if new.status not in ('in_progress','completed','partially_completed','abandoned') then
      raise exception 'Invalid session transition';
    end if;
    if new.status in ('completed','partially_completed') then
      if clock_timestamp()<old.started_at+interval '10 minutes' then
        raise exception 'Workout must run for at least 10 minutes before completion';
      end if;
      new.completed_at:=clock_timestamp();
    else
      new.completed_at:=null;
    end if;
  end if;
  return new;
end $$;

create function private.guard_workout_completion() returns trigger
language plpgsql security definer set search_path=''
as $$
begin
  if new.status in ('completed','partially_completed') and old.status is distinct from new.status then
    if not private.has_gym_role(old.gym_id,array['trainer']) or not exists(
      select 1 from public.trainer_assignments a
      where a.gym_id=old.gym_id and a.member_id=old.member_id and a.trainer_id=auth.uid()
    ) then raise exception 'Assigned trainer verification is required'; end if;
  end if;
  return new;
end $$;
revoke all on function private.guard_workout_completion() from public,anon,authenticated;
create trigger guard_workout_completion before update on public.workout_sessions
for each row execute function private.guard_workout_completion();

create function public.finalize_verified_workout(p_session_id uuid) returns text
language plpgsql security definer set search_path=''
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
  if total_exercises=0 then raise exception 'Session has no prescribed exercise instances'; end if;
  if pending>0 then raise exception 'Verify every exercise before finalizing'; end if;
  result_status:=case when incomplete=0 then 'completed' else 'partially_completed' end;
  update public.workout_sessions set status=result_status where id=s.id;
  return result_status;
end $$;
revoke all on function public.finalize_verified_workout(uuid) from public,anon,authenticated;
grant execute on function public.finalize_verified_workout(uuid) to authenticated;
