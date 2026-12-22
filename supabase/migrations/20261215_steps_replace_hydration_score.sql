-- Steps are self-reported until device Health integration is shipped. Keep evidence separate from hydration.
create table public.member_step_counts (
 gym_id uuid not null references public.gyms(id) on delete cascade,
 member_id uuid not null references auth.users(id) on delete cascade,
 local_date date not null,
 steps integer not null check (steps between 0 and 100000),
 source text not null default 'manual' check (source='manual'),
 updated_at timestamptz not null default now(),
 primary key(gym_id,member_id,local_date),
 foreign key(gym_id,member_id) references public.gym_memberships(gym_id,user_id)
);
alter table public.member_step_counts enable row level security;
create policy member_steps_read on public.member_step_counts for select to authenticated using (member_id=(select auth.uid()) or (select private.has_gym_role(gym_id,array['owner'])) or ((select private.has_gym_role(gym_id,array['trainer'])) and exists(select 1 from public.trainer_assignments a where a.gym_id=member_step_counts.gym_id and a.member_id=member_step_counts.member_id and a.trainer_id=(select auth.uid()))));
create policy member_steps_insert on public.member_step_counts for insert to authenticated with check (member_id=(select auth.uid()) and exists(select 1 from public.gym_memberships m where m.gym_id=member_step_counts.gym_id and m.user_id=(select auth.uid()) and m.role='member' and m.status='active') and local_date=(now() at time zone (select timezone from public.gyms where id=gym_id))::date);
create policy member_steps_update on public.member_step_counts for update to authenticated using (member_id=(select auth.uid())) with check (member_id=(select auth.uid()) and local_date=(now() at time zone (select timezone from public.gyms where id=gym_id))::date);
grant select,insert(gym_id,member_id,local_date,steps),update(steps) on public.member_step_counts to authenticated;
create function private.stamp_member_steps() returns trigger language plpgsql security definer set search_path='' as $$ begin new.source:='manual'; new.updated_at:=clock_timestamp(); return new; end $$;
revoke all on function private.stamp_member_steps() from public,anon,authenticated;
create trigger stamp_member_steps before insert or update on public.member_step_counts for each row execute function private.stamp_member_steps();
create or replace view public.pq_daily_breakdown with (security_invoker=true) as
with eligible_days as (
  select f.gym_id, f.member_id, d.local_date::date as local_date, g.timezone
  from public.member_fitness_profiles f
  join public.gyms g on g.id=f.gym_id
  cross join lateral generate_series(
    greatest(coalesce((select min(h.effective_from) from public.member_schedule_history h
      where h.gym_id=f.gym_id and h.member_id=f.member_id),f.schedule_effective_from),
      ((now() at time zone g.timezone)::date-27)),
    (now() at time zone g.timezone)::date,
    interval '1 day'
  ) as d(local_date)
  cross join lateral (
    select h.workout_weekdays from public.member_schedule_history h
    where h.gym_id=f.gym_id and h.member_id=f.member_id
      and h.effective_from<=d.local_date::date
    order by h.effective_from desc,h.recorded_at desc limit 1
  ) schedule
  where extract(isodow from d.local_date)::integer=any(schedule.workout_weekdays)
), evidence as (
  select d.gym_id,d.member_id,d.local_date,d.timezone,
    greatest(
      (select count(*)::integer from public.exercise_instances x
        where x.gym_id=d.gym_id and x.member_id=d.member_id
          and x.scheduled_date=d.local_date and x.pq_eligible),
      (select coalesce(sum(greatest(1,(
        select count(*)::integer from public.workout_plan_exercises px
        where px.version_id=a.plan_version_id and px.pq_eligible))),0)::integer
        from public.member_workout_assignments a
        where a.gym_id=d.gym_id and a.member_id=d.member_id
          and a.scheduled_date=d.local_date)
    ) as eligible_exercises,
    (select count(*)::integer from public.exercise_instances x
      where x.gym_id=d.gym_id and x.member_id=d.member_id
        and x.scheduled_date=d.local_date and x.pq_eligible
        and x.status='verified_completed') as completed_exercises,
    exists(select 1 from public.gym_checkins c where c.gym_id=d.gym_id
      and c.member_id=d.member_id and c.checked_in_on=d.local_date) as attended,
    (select count(*)::integer from public.member_meal_assignments m
      where m.gym_id=d.gym_id and m.member_id=d.member_id
        and m.scheduled_date=d.local_date) as expected_meals,
    (select count(*)::integer from public.member_meal_assignments m
      where m.gym_id=d.gym_id and m.member_id=d.member_id
        and m.scheduled_date=d.local_date and exists(
          select 1 from public.member_meal_captures c
          where c.assignment_id=m.id and c.review_status='accepted')) as accepted_meals,
    (select h.target_ml from public.member_hydration_target_history h
      where h.gym_id=d.gym_id and h.member_id=d.member_id
        and h.effective_from<=d.local_date
      order by h.effective_from desc,h.assigned_at desc limit 1) as hydration_target_ml,
    (select coalesce(sum(h.amount_ml),0)::integer from public.member_hydration_entries h
      where h.gym_id=d.gym_id and h.member_id=d.member_id
        and h.local_date=d.local_date and h.status='valid') as water_ml,
    (select coalesce(max(s.steps),0)::integer from public.member_step_counts s where s.gym_id=d.gym_id and s.member_id=d.member_id and s.local_date=d.local_date) as steps_count
  from eligible_days d
), points as (
  select e.*,
    (eligible_exercises>0) as workout_applicable,
    true as attendance_applicable,
    (expected_meals>0) as diet_applicable,
    (hydration_target_ml is not null and hydration_target_ml>0) as hydration_applicable,
    case when eligible_exercises>0 then round(400.0*completed_exercises/eligible_exercises)::integer else 0 end as workout_points,
    case when attended then 300 else 0 end as attendance_points,
    case when expected_meals>0 then round(200.0*accepted_meals/expected_meals)::integer else 0 end as diet_points,
    case when hydration_target_ml>0 then least(100,round(100.0*water_ml/hydration_target_ml)::integer) else 0 end as hydration_points
    ,least(100,round(100.0*steps_count/8000)::integer) as steps_points
  from evidence e
), totals as (
  select p.*,
    (workout_points+attendance_points+diet_points+steps_points) as raw_points,
    ((case when workout_applicable then 400 else 0 end)
      +(case when attendance_applicable then 300 else 0 end)
      +(case when diet_applicable then 200 else 0 end)
      +100) as max_points
  from points p
)
select gym_id,member_id,local_date,timezone,
  workout_applicable,attendance_applicable,diet_applicable,hydration_applicable,
  workout_points,attendance_points,diet_points,hydration_points,
  eligible_exercises,completed_exercises,expected_meals,accepted_meals,
  hydration_target_ml,water_ml,raw_points,max_points,
  case when max_points>0 then least(1000,round(1000.0*raw_points/max_points)::integer) else null end as normalized_daily_pq,
  case when local_date<(now() at time zone timezone)::date then 'finalized'::text else 'provisional'::text end as status,
  'pq_v2_steps_2026_12'::text as formula_version, steps_count, steps_points
from totals;

create trigger snapshot_pq_steps after insert or update on public.member_step_counts for each row execute function private.snapshot_pq_source();
