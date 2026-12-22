-- A member starts only the coach-approved version assigned to today's gym-local date.
create or replace function private.stamp_workout_session_version() returns trigger
language plpgsql security definer set search_path=''
as $$
declare gym_tz text;
begin
  select timezone into gym_tz from public.gyms where id=new.gym_id;
  if gym_tz is null then raise exception 'Gym not found'; end if;
  new.scheduled_date:=(now() at time zone gym_tz)::date;
  select a.plan_version_id into new.plan_version_id
  from public.member_workout_assignments a
  where a.gym_id=new.gym_id and a.member_id=new.member_id
    and a.plan_id=new.plan_id and a.scheduled_date=new.scheduled_date
    and a.completed_at is null
  order by a.assigned_at desc limit 1;
  if new.plan_version_id is null then
    raise exception 'A published, assigned workout is required for today';
  end if;
  if not exists(select 1 from public.workout_plan_exercises e where e.version_id=new.plan_version_id) then
    raise exception 'Assigned workout has no prescribed exercises';
  end if;
  return new;
end $$;
create unique index workout_sessions_assigned_day_unique
on public.workout_sessions(gym_id,member_id,plan_id,scheduled_date)
where plan_version_id is not null;
