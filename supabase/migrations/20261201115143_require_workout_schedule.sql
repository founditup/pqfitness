-- New prescriptions require selected member training days. Historical rows remain.
create or replace function private.schedule_member_workout_assignment() returns trigger
language plpgsql security definer set search_path=''
as $$
declare gym_tz text; local_day date; weekdays integer[]; offset_days integer;
begin
  select timezone into gym_tz from public.gyms where id=new.gym_id;
  local_day:=(now() at time zone gym_tz)::date;
  select workout_weekdays into weekdays from public.member_fitness_profiles
  where gym_id=new.gym_id and member_id=new.member_id;
  if weekdays is null or cardinality(weekdays)=0 then
    raise exception 'Member must choose training days before a workout is assigned';
  end if;
  if new.scheduled_date is null then
    for offset_days in 0..6 loop
      if extract(isodow from (local_day+offset_days))::integer=any(weekdays) then
        new.scheduled_date:=local_day+offset_days;
        exit;
      end if;
    end loop;
  end if;
  if new.scheduled_date<local_day then raise exception 'Workout assignment cannot be backdated'; end if;
  select v.id into new.plan_version_id from public.workout_plan_versions v
    where v.plan_id=new.plan_id and v.gym_id=new.gym_id and v.status='published'
    order by v.version_no desc limit 1;
  if new.plan_version_id is null then raise exception 'Publish exercise details before assigning this workout'; end if;
  if not extract(isodow from new.scheduled_date)::integer=any(weekdays) then
    raise exception 'Assigned workout date must be a selected training day';
  end if;
  return new;
end $$;
