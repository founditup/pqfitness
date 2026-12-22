-- PQ FIT v1: scoring evidence and character evolution are separate systems.
-- Depends on member_fitness_profiles and exercise_instances/exercise_verifications.

-- Staff assign meal expectations; a member photo is evidence, not automatic approval.
create table public.member_meal_assignments (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references public.gyms(id) on delete cascade,
  member_id uuid not null references auth.users(id) on delete cascade,
  scheduled_date date not null,
  meal_type text not null check (meal_type in ('breakfast','lunch','dinner','snack')),
  meal_reference text not null check (char_length(meal_reference) between 2 and 300),
  assigned_by uuid not null references auth.users(id),
  assigned_at timestamptz not null default now(),
  plan_version integer not null default 1 check (plan_version > 0),
  unique (gym_id,member_id,scheduled_date,meal_type),
  foreign key (gym_id,member_id) references public.gym_memberships(gym_id,user_id)
);
create index member_meal_assignments_member_day_idx on public.member_meal_assignments(member_id,scheduled_date);
alter table public.member_meal_assignments enable row level security;
create policy meal_assignment_read on public.member_meal_assignments for select to authenticated
using (
  member_id=(select auth.uid()) or (select private.has_gym_role(gym_id,array['owner'])) or
  ((select private.has_gym_role(gym_id,array['trainer'])) and exists (
    select 1 from public.trainer_assignments a where a.gym_id=member_meal_assignments.gym_id
      and a.member_id=member_meal_assignments.member_id and a.trainer_id=(select auth.uid())))
);
create policy meal_assignment_staff_insert on public.member_meal_assignments for insert to authenticated
with check (
  assigned_by=(select auth.uid()) and
  ((select private.has_gym_role(gym_id,array['owner'])) or
   ((select private.has_gym_role(gym_id,array['trainer'])) and exists (
     select 1 from public.trainer_assignments a where a.gym_id=member_meal_assignments.gym_id
       and a.member_id=member_meal_assignments.member_id and a.trainer_id=(select auth.uid()))))
);
grant select,insert(gym_id,member_id,scheduled_date,meal_type,meal_reference) on public.member_meal_assignments to authenticated;

create function private.stamp_meal_assignment() returns trigger language plpgsql security definer set search_path=''
as $$ begin
  if not exists(select 1 from public.gym_memberships m where m.gym_id=new.gym_id and m.user_id=new.member_id and m.role='member' and m.status='active')
    then raise exception 'Active member required'; end if;
  new.assigned_by:=auth.uid(); new.assigned_at:=clock_timestamp(); return new;
end $$;
revoke all on function private.stamp_meal_assignment() from public,anon,authenticated;
create trigger stamp_meal_assignment before insert on public.member_meal_assignments
for each row execute function private.stamp_meal_assignment();

create table public.member_meal_captures (
  id uuid primary key default gen_random_uuid(),
  assignment_id uuid not null references public.member_meal_assignments(id) on delete cascade,
  gym_id uuid not null references public.gyms(id) on delete cascade,
  member_id uuid not null references auth.users(id) on delete cascade,
  storage_key text not null check (char_length(storage_key) between 3 and 400),
  submission_id uuid not null unique,
  captured_at timestamptz not null,
  received_at timestamptz not null default now(),
  review_status text not null default 'pending' check(review_status in ('pending','accepted','needs_review','rejected')),
  reviewer_id uuid references auth.users(id),
  reviewed_at timestamptz,
  rejection_reason text,
  foreign key (gym_id,member_id) references public.gym_memberships(gym_id,user_id)
);
create unique index member_meal_accepted_unique on public.member_meal_captures(assignment_id) where review_status='accepted';
create index member_meal_captures_member_idx on public.member_meal_captures(member_id,received_at desc);
alter table public.member_meal_captures enable row level security;
create policy meal_capture_read on public.member_meal_captures for select to authenticated
using (
  member_id=(select auth.uid()) or (select private.has_gym_role(gym_id,array['owner'])) or
  ((select private.has_gym_role(gym_id,array['trainer'])) and exists (
    select 1 from public.trainer_assignments a where a.gym_id=member_meal_captures.gym_id
      and a.member_id=member_meal_captures.member_id and a.trainer_id=(select auth.uid())))
);
create policy meal_capture_member_insert on public.member_meal_captures for insert to authenticated
with check(member_id=(select auth.uid()) and (select private.has_gym_role(gym_id,array['member'])) and review_status='pending');
create policy meal_capture_staff_review on public.member_meal_captures for update to authenticated
using((select private.has_gym_role(gym_id,array['owner'])) or
  ((select private.has_gym_role(gym_id,array['trainer'])) and exists (
    select 1 from public.trainer_assignments a where a.gym_id=member_meal_captures.gym_id
      and a.member_id=member_meal_captures.member_id and a.trainer_id=(select auth.uid()))))
with check((select private.has_gym_role(gym_id,array['owner'])) or
  ((select private.has_gym_role(gym_id,array['trainer'])) and exists (
    select 1 from public.trainer_assignments a where a.gym_id=member_meal_captures.gym_id
      and a.member_id=member_meal_captures.member_id and a.trainer_id=(select auth.uid()))));
grant select,insert(assignment_id,gym_id,member_id,storage_key,submission_id,captured_at),update(review_status,rejection_reason) on public.member_meal_captures to authenticated;

create function private.guard_meal_capture() returns trigger language plpgsql security definer set search_path=''
as $$ declare a public.member_meal_assignments%rowtype;
begin
  if tg_op='INSERT' then
    select * into a from public.member_meal_assignments where id=new.assignment_id;
    if not found or a.gym_id<>new.gym_id or a.member_id<>new.member_id then raise exception 'Meal assignment mismatch'; end if;
    if new.review_status<>'pending' then raise exception 'Capture must start pending'; end if;
    new.received_at:=clock_timestamp(); new.reviewer_id:=null; new.reviewed_at:=null; new.rejection_reason:=null;
  else
    if row(new.id,new.assignment_id,new.gym_id,new.member_id,new.storage_key,new.submission_id,new.captured_at,new.received_at)
       is distinct from row(old.id,old.assignment_id,old.gym_id,old.member_id,old.storage_key,old.submission_id,old.captured_at,old.received_at)
       then raise exception 'Capture evidence is immutable'; end if;
    if old.review_status='accepted' then raise exception 'Accepted capture cannot be changed'; end if;
    if new.review_status not in ('accepted','needs_review','rejected') then raise exception 'Invalid review transition'; end if;
    new.reviewer_id:=auth.uid(); new.reviewed_at:=clock_timestamp();
    if new.review_status='rejected' and nullif(trim(new.rejection_reason),'') is null then
      raise exception 'Rejection reason required'; end if;
  end if;
  return new;
end $$;
revoke all on function private.guard_meal_capture() from public,anon,authenticated;
create trigger guard_meal_capture before insert or update on public.member_meal_captures
for each row execute function private.guard_meal_capture();

-- Daily water target is set by a gym owner or assigned trainer.
create table public.member_hydration_targets (
  gym_id uuid not null references public.gyms(id) on delete cascade,
  member_id uuid not null references auth.users(id) on delete cascade,
  target_ml integer not null check(target_ml between 250 and 10000),
  assigned_by uuid not null references auth.users(id),
  assigned_at timestamptz not null default now(),
  primary key(gym_id,member_id),
  foreign key (gym_id,member_id) references public.gym_memberships(gym_id,user_id)
);
alter table public.member_hydration_targets enable row level security;
create policy hydration_target_read on public.member_hydration_targets for select to authenticated
using(member_id=(select auth.uid()) or (select private.has_gym_role(gym_id,array['owner'])) or
  ((select private.has_gym_role(gym_id,array['trainer'])) and exists(
    select 1 from public.trainer_assignments a where a.gym_id=member_hydration_targets.gym_id
      and a.member_id=member_hydration_targets.member_id and a.trainer_id=(select auth.uid()))));
create policy hydration_target_staff_insert on public.member_hydration_targets for insert to authenticated
with check((select private.has_gym_role(gym_id,array['owner'])) or
  ((select private.has_gym_role(gym_id,array['trainer'])) and exists(
    select 1 from public.trainer_assignments a where a.gym_id=member_hydration_targets.gym_id
      and a.member_id=member_hydration_targets.member_id and a.trainer_id=(select auth.uid()))));
create policy hydration_target_staff_update on public.member_hydration_targets for update to authenticated
using((select private.has_gym_role(gym_id,array['owner'])) or
  ((select private.has_gym_role(gym_id,array['trainer'])) and exists(
    select 1 from public.trainer_assignments a where a.gym_id=member_hydration_targets.gym_id
      and a.member_id=member_hydration_targets.member_id and a.trainer_id=(select auth.uid()))))
with check((select private.has_gym_role(gym_id,array['owner'])) or
  ((select private.has_gym_role(gym_id,array['trainer'])) and exists(
    select 1 from public.trainer_assignments a where a.gym_id=member_hydration_targets.gym_id
      and a.member_id=member_hydration_targets.member_id and a.trainer_id=(select auth.uid()))));
grant select,insert(gym_id,member_id,target_ml),update(target_ml) on public.member_hydration_targets to authenticated;
create function private.stamp_hydration_target() returns trigger language plpgsql security definer set search_path=''
as $$ begin new.assigned_by:=auth.uid();new.assigned_at:=clock_timestamp();return new;end $$;
revoke all on function private.stamp_hydration_target() from public,anon,authenticated;
create trigger stamp_hydration_target before insert or update on public.member_hydration_targets
for each row execute function private.stamp_hydration_target();
create table public.member_hydration_target_history (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null,
  member_id uuid not null,
  target_ml integer not null check(target_ml between 250 and 10000),
  effective_from date not null,
  assigned_by uuid not null references auth.users(id),
  assigned_at timestamptz not null default now(),
  foreign key(gym_id,member_id) references public.member_hydration_targets(gym_id,member_id) on delete cascade
);
create index member_hydration_target_history_idx on public.member_hydration_target_history(gym_id,member_id,effective_from desc);
alter table public.member_hydration_target_history enable row level security;
create policy hydration_target_history_read on public.member_hydration_target_history for select to authenticated
using(member_id=(select auth.uid()) or (select private.has_gym_role(gym_id,array['owner'])) or
  ((select private.has_gym_role(gym_id,array['trainer'])) and exists(
    select 1 from public.trainer_assignments a where a.gym_id=member_hydration_target_history.gym_id
      and a.member_id=member_hydration_target_history.member_id and a.trainer_id=(select auth.uid()))));
grant select on public.member_hydration_target_history to authenticated;
create function private.record_hydration_target() returns trigger language plpgsql security definer set search_path=''
as $$ declare gym_tz text;
begin
  select timezone into gym_tz from public.gyms where id=new.gym_id;
  insert into public.member_hydration_target_history(gym_id,member_id,target_ml,effective_from,assigned_by)
  values(new.gym_id,new.member_id,new.target_ml,(clock_timestamp() at time zone gym_tz)::date,new.assigned_by);
  return new;
end $$;
revoke all on function private.record_hydration_target() from public,anon,authenticated;
create trigger record_hydration_target after insert or update on public.member_hydration_targets
for each row execute function private.record_hydration_target();

create table public.member_hydration_entries (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references public.gyms(id) on delete cascade,
  member_id uuid not null references auth.users(id) on delete cascade,
  amount_ml integer not null check(amount_ml between 1 and 2000),
  local_date date not null,
  client_created_at timestamptz not null,
  received_at timestamptz not null default now(),
  idempotency_key uuid not null unique,
  status text not null default 'valid' check(status in ('valid','flagged')),
  foreign key (gym_id,member_id) references public.gym_memberships(gym_id,user_id)
);
create index member_hydration_entries_day_idx on public.member_hydration_entries(member_id,local_date);
alter table public.member_hydration_entries enable row level security;
create policy hydration_entries_read on public.member_hydration_entries for select to authenticated
using(member_id=(select auth.uid()) or (select private.has_gym_role(gym_id,array['owner'])) or
  ((select private.has_gym_role(gym_id,array['trainer'])) and exists(
    select 1 from public.trainer_assignments a where a.gym_id=member_hydration_entries.gym_id
      and a.member_id=member_hydration_entries.member_id and a.trainer_id=(select auth.uid()))));
create policy hydration_entries_member_insert on public.member_hydration_entries for insert to authenticated
with check(member_id=(select auth.uid()) and (select private.has_gym_role(gym_id,array['member'])));
grant select,insert(gym_id,member_id,amount_ml,client_created_at,idempotency_key) on public.member_hydration_entries to authenticated;
create function private.guard_hydration_entry() returns trigger language plpgsql security definer set search_path=''
as $$ declare gym_tz text; prior_ml integer;
begin
  select timezone into gym_tz from public.gyms where id=new.gym_id;
  if gym_tz is null then raise exception 'Gym is required'; end if;
  new.received_at:=clock_timestamp();
  new.local_date:=(new.received_at at time zone gym_tz)::date;
  select coalesce(sum(amount_ml),0) into prior_ml from public.member_hydration_entries
    where gym_id=new.gym_id and member_id=new.member_id and local_date=new.local_date and status='valid';
  new.status:=case when prior_ml+new.amount_ml>12000 then 'flagged' else 'valid' end;
  return new;
end $$;
revoke all on function private.guard_hydration_entry() from public,anon,authenticated;
create trigger guard_hydration_entry before insert on public.member_hydration_entries
for each row execute function private.guard_hydration_entry();

-- Stop the original lifetime credit awards. Their historical rows remain auditable,
-- but the v1 score below is computed from verified source evidence instead.
drop trigger if exists award_workout_score on public.workout_sessions;
drop trigger if exists award_nutrition_score on public.nutrition_logs;
drop trigger if exists award_gym_checkin on public.gym_checkins;

-- Selected workout weekdays (ISO Monday=1..Sunday=7) are the only score days.
-- Component applicability is explicit; a missing assignment is N/A, not zero.
create view public.pq_daily_breakdown with (security_invoker=true) as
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
        and h.local_date=d.local_date and h.status='valid') as water_ml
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
  from evidence e
), totals as (
  select p.*,
    (workout_points+attendance_points+diet_points+hydration_points) as raw_points,
    ((case when workout_applicable then 400 else 0 end)
      +(case when attendance_applicable then 300 else 0 end)
      +(case when diet_applicable then 200 else 0 end)
      +(case when hydration_applicable then 100 else 0 end)) as max_points
  from points p
)
select gym_id,member_id,local_date,timezone,
  workout_applicable,attendance_applicable,diet_applicable,hydration_applicable,
  workout_points,attendance_points,diet_points,hydration_points,
  eligible_exercises,completed_exercises,expected_meals,accepted_meals,
  hydration_target_ml,water_ml,raw_points,max_points,
  case when max_points>0 then least(1000,round(1000.0*raw_points/max_points)::integer) else null end as normalized_daily_pq,
  case when local_date<(now() at time zone timezone)::date then 'finalized'::text else 'provisional'::text end as status,
  'pq_v1_2026_12'::text as formula_version
from totals;
revoke all on public.pq_daily_breakdown from anon,authenticated;
grant select on public.pq_daily_breakdown to authenticated;

-- A numeric main score requires seven finalized selected days in the rolling
-- 28-day window. Today is shown separately as provisional.
create view public.member_pq_summary with (security_invoker=true) as
select f.gym_id,f.member_id,
  max(case when d.local_date=(now() at time zone g.timezone)::date then d.normalized_daily_pq end)::integer as daily_pq,
  round(avg(d.normalized_daily_pq) filter (
    where d.status='finalized' and d.local_date>=(now() at time zone g.timezone)::date-7))::integer as weekly_pq,
  case when count(d.normalized_daily_pq) filter (where d.status='finalized')>=7
    then round(avg(d.normalized_daily_pq) filter (where d.status='finalized'))::integer
    else null end as main_pq,
  count(d.normalized_daily_pq) filter (where d.status='finalized')::integer as eligible_days_28,
  case when count(d.normalized_daily_pq) filter (where d.status='finalized')>=7
    then 'ready'::text else 'building'::text end as status,
  'pq_v1_2026_12'::text as formula_version
from public.member_fitness_profiles f
join public.gyms g on g.id=f.gym_id
left join public.pq_daily_breakdown d on d.gym_id=f.gym_id and d.member_id=f.member_id
group by f.gym_id,f.member_id,g.timezone;
revoke all on public.member_pq_summary from anon,authenticated;
grant select on public.member_pq_summary to authenticated;

-- Append-only calculated snapshots retain revisions after late evidence or a
-- trainer review. The views above remain the authoritative live calculation.
create table public.pq_daily_score_snapshots (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references public.gyms(id) on delete cascade,
  member_id uuid not null references auth.users(id) on delete cascade,
  local_date date not null,
  revision integer not null check(revision>0),
  formula_version text not null,
  raw_points integer not null,
  max_points integer not null,
  normalized_daily_pq integer,
  status text not null check(status in ('provisional','finalized')),
  breakdown jsonb not null,
  calculated_at timestamptz not null default now(),
  unique(gym_id,member_id,local_date,revision)
);
create index pq_daily_score_snapshots_lookup_idx on public.pq_daily_score_snapshots(gym_id,member_id,local_date,revision desc);
alter table public.pq_daily_score_snapshots enable row level security;
create policy pq_snapshot_read on public.pq_daily_score_snapshots for select to authenticated
using(member_id=(select auth.uid()) or (select private.has_gym_role(gym_id,array['owner'])) or
  ((select private.has_gym_role(gym_id,array['trainer'])) and exists(
    select 1 from public.trainer_assignments a where a.gym_id=pq_daily_score_snapshots.gym_id
      and a.member_id=pq_daily_score_snapshots.member_id and a.trainer_id=(select auth.uid()))));
grant select on public.pq_daily_score_snapshots to authenticated;

create function private.record_pq_day(target_gym uuid,target_member uuid,target_day date) returns void
language plpgsql security definer set search_path=''
as $$ declare current_row public.pq_daily_breakdown%rowtype; last_breakdown jsonb; revision_no integer; payload jsonb;
begin
  perform pg_advisory_xact_lock(hashtext(target_gym::text||target_member::text||target_day::text));
  select * into current_row from public.pq_daily_breakdown d
    where d.gym_id=target_gym and d.member_id=target_member and d.local_date=target_day;
  if not found then return; end if;
  payload:=to_jsonb(current_row);
  select s.breakdown,s.revision into last_breakdown,revision_no
    from public.pq_daily_score_snapshots s
    where s.gym_id=target_gym and s.member_id=target_member and s.local_date=target_day
    order by s.revision desc limit 1;
  if last_breakdown is not distinct from payload then return; end if;
  insert into public.pq_daily_score_snapshots
    (gym_id,member_id,local_date,revision,formula_version,raw_points,max_points,normalized_daily_pq,status,breakdown)
  values(target_gym,target_member,target_day,coalesce(revision_no,0)+1,
    current_row.formula_version,current_row.raw_points,current_row.max_points,
    current_row.normalized_daily_pq,current_row.status,payload);
end $$;
revoke all on function private.record_pq_day(uuid,uuid,date) from public,anon,authenticated;

create function private.snapshot_pq_source() returns trigger
language plpgsql security definer set search_path=''
as $$ declare target_day date; gym_tz text; start_day date; today_local date;
begin
  if tg_table_name='member_meal_captures' then
    select scheduled_date into target_day from public.member_meal_assignments where id=new.assignment_id;
  elsif tg_table_name in ('member_meal_assignments','exercise_instances','member_workout_assignments') then
    target_day:=new.scheduled_date;
  elsif tg_table_name='gym_checkins' then target_day:=new.checked_in_on;
  elsif tg_table_name='member_hydration_entries' then target_day:=new.local_date;
  else
    select timezone into gym_tz from public.gyms where id=new.gym_id;
    target_day:=(clock_timestamp() at time zone gym_tz)::date;
  end if;
  if tg_table_name='member_fitness_profiles' then
    select timezone into gym_tz from public.gyms where id=new.gym_id;
    today_local:=(clock_timestamp() at time zone gym_tz)::date;
    for start_day in select generate_series(today_local-27,today_local,interval '1 day')::date loop
      perform private.record_pq_day(new.gym_id,new.member_id,start_day);
    end loop;
  else
    perform private.record_pq_day(new.gym_id,new.member_id,target_day);
  end if;
  return new;
end $$;
revoke all on function private.snapshot_pq_source() from public,anon,authenticated;
create trigger snapshot_pq_fitness_profile after insert or update on public.member_fitness_profiles
for each row execute function private.snapshot_pq_source();
create trigger snapshot_pq_workout_assignment after insert on public.member_workout_assignments
for each row execute function private.snapshot_pq_source();
create trigger snapshot_pq_exercise_instance after insert or update on public.exercise_instances
for each row execute function private.snapshot_pq_source();
create trigger snapshot_pq_checkin after insert on public.gym_checkins
for each row execute function private.snapshot_pq_source();
create trigger snapshot_pq_meal_assignment after insert on public.member_meal_assignments
for each row execute function private.snapshot_pq_source();
create trigger snapshot_pq_meal_capture after insert or update on public.member_meal_captures
for each row execute function private.snapshot_pq_source();
create trigger snapshot_pq_hydration_target after insert or update on public.member_hydration_targets
for each row execute function private.snapshot_pq_source();
create trigger snapshot_pq_hydration_entry after insert on public.member_hydration_entries
for each row execute function private.snapshot_pq_source();

-- An external scheduler may call this trusted maintenance routine daily. It
-- fills finalized no-show snapshots even when no source event is submitted.
create function private.finalize_pq_days() returns integer
language plpgsql security definer set search_path=''
as $$ declare f record; gym_tz text; day_local date; n integer:=0;
begin
  for f in select gym_id,member_id from public.member_fitness_profiles loop
    select timezone into gym_tz from public.gyms where id=f.gym_id;
    day_local:=(clock_timestamp() at time zone gym_tz)::date-1;
    perform private.record_pq_day(f.gym_id,f.member_id,day_local);
    n:=n+1;
  end loop;
  return n;
end $$;
revoke all on function private.finalize_pq_days() from public,anon,authenticated;

-- Character achievements are global to the member account and never derive
-- from PQ. A verified exercise instance contributes exactly one lifetime unit.
update public.character_levels set minimum_score=case level
  when 1 then 0 when 2 then 201 when 3 then 501 when 4 then 1501
  when 5 then 2501 else 3501 end;
alter table public.character_levels rename column minimum_score to minimum_exercises;

create table public.member_character_state (
  member_id uuid primary key references auth.users(id) on delete cascade,
  total_verified_exercises integer not null default 0 check(total_verified_exercises>=0),
  rank_level integer not null default 1 check(rank_level between 1 and 6),
  updated_at timestamptz not null default now(),
  version integer not null default 1
);
create table public.character_unlocks (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references auth.users(id) on delete cascade,
  rank_level integer not null check(rank_level between 1 and 6),
  threshold integer not null check(threshold in (0,201,501,1501,2501,3501)),
  source_event_id uuid references public.exercise_verifications(id),
  unlocked_at timestamptz not null default now(),
  unique(member_id,rank_level)
);
create index character_unlocks_member_idx on public.character_unlocks(member_id,rank_level);
create table public.character_unlock_presentations (
  id uuid primary key default gen_random_uuid(),
  unlock_id uuid not null unique references public.character_unlocks(id) on delete cascade,
  member_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'pending' check(status in ('pending','presented','dismissed')),
  presented_at timestamptz,
  dismissed_at timestamptz,
  created_at timestamptz not null default now()
);
create index character_presentations_pending_idx on public.character_unlock_presentations(member_id,created_at) where status<>'dismissed';
create table public.character_showcase_settings (
  member_id uuid primary key references auth.users(id) on delete cascade,
  is_enabled boolean not null default false,
  audience_scope text not null default 'same_gym' check(audience_scope='same_gym'),
  updated_at timestamptz not null default now()
);
alter table public.member_character_state enable row level security;
alter table public.character_unlocks enable row level security;
alter table public.character_unlock_presentations enable row level security;
alter table public.character_showcase_settings enable row level security;

create function private.can_read_character(target_member uuid) returns boolean
language sql stable security definer set search_path=''
as $$
  select (select auth.uid())=target_member or exists (
    select 1 from public.gym_memberships subject
    join public.gym_memberships viewer on viewer.gym_id=subject.gym_id
    where subject.user_id=target_member and subject.role='member' and subject.status='active'
      and viewer.user_id=(select auth.uid()) and viewer.status='active'
      and (
        viewer.role='owner'
        or (viewer.role='trainer' and exists (
          select 1 from public.trainer_assignments a
          where a.gym_id=subject.gym_id and a.member_id=target_member
            and a.trainer_id=viewer.user_id))
        or (viewer.role='member' and exists(
          select 1 from public.character_showcase_settings s
          where s.member_id=target_member and s.is_enabled))
      )
  )
$$;
revoke all on function private.can_read_character(uuid) from public,anon,authenticated;
grant execute on function private.can_read_character(uuid) to authenticated;

create policy character_state_read on public.member_character_state for select to authenticated
using((select private.can_read_character(member_id)));
create policy character_unlock_read on public.character_unlocks for select to authenticated
using((select private.can_read_character(member_id)));
create policy character_presentation_owner_read on public.character_unlock_presentations for select to authenticated
using(member_id=(select auth.uid()));
create policy character_presentation_owner_update on public.character_unlock_presentations for update to authenticated
using(member_id=(select auth.uid())) with check(member_id=(select auth.uid()));
create policy character_showcase_settings_owner_read on public.character_showcase_settings for select to authenticated
using(member_id=(select auth.uid()));
create policy character_showcase_settings_shared_read on public.character_showcase_settings for select to authenticated
using(is_enabled and exists (
  select 1 from public.gym_memberships subject
  join public.gym_memberships viewer on viewer.gym_id=subject.gym_id
  where subject.user_id=character_showcase_settings.member_id and subject.status='active'
    and viewer.user_id=(select auth.uid()) and viewer.status='active'
));
create policy character_showcase_settings_owner_update on public.character_showcase_settings for update to authenticated
using(member_id=(select auth.uid())) with check(member_id=(select auth.uid()));
grant select on public.member_character_state,public.character_unlocks,
  public.character_unlock_presentations,public.character_showcase_settings to authenticated;
grant update(status) on public.character_unlock_presentations to authenticated;
grant update(is_enabled) on public.character_showcase_settings to authenticated;

create function private.guard_character_presentation() returns trigger
language plpgsql security definer set search_path=''
as $$ begin
  if new.id<>old.id or new.unlock_id<>old.unlock_id or new.member_id<>old.member_id
     or new.created_at<>old.created_at then raise exception 'Unlock event identity cannot change'; end if;
  if old.status='dismissed' and new.status<>'dismissed' then raise exception 'Dismissed event cannot reopen'; end if;
  if old.status='pending' and new.status='presented' then new.presented_at:=clock_timestamp(); end if;
  if new.status='dismissed' and old.status<>'dismissed' then
    new.presented_at:=coalesce(old.presented_at,clock_timestamp());
    new.dismissed_at:=clock_timestamp();
  end if;
  return new;
end $$;
revoke all on function private.guard_character_presentation() from public,anon,authenticated;
create trigger guard_character_presentation before update on public.character_unlock_presentations
for each row execute function private.guard_character_presentation();
create function private.stamp_showcase_setting() returns trigger
language plpgsql security definer set search_path=''
as $$ begin new.updated_at:=clock_timestamp();return new;end $$;
revoke all on function private.stamp_showcase_setting() from public,anon,authenticated;
create trigger stamp_showcase_setting before update on public.character_showcase_settings
for each row execute function private.stamp_showcase_setting();

create function private.init_character_account() returns trigger
language plpgsql security definer set search_path=''
as $$ begin
  insert into public.member_character_state(member_id) values(new.id) on conflict do nothing;
  insert into public.character_unlocks(member_id,rank_level,threshold)
    values(new.id,1,0) on conflict do nothing;
  insert into public.character_showcase_settings(member_id) values(new.id) on conflict do nothing;
  return new;
end $$;
revoke all on function private.init_character_account() from public,anon,authenticated;
create trigger init_character_account after insert on public.profiles
for each row execute function private.init_character_account();
insert into public.member_character_state(member_id)
select id from public.profiles on conflict do nothing;
insert into public.character_unlocks(member_id,rank_level,threshold)
select id,1,0 from public.profiles on conflict do nothing;
insert into public.character_showcase_settings(member_id)
select id from public.profiles on conflict do nothing;

create function private.enqueue_character_unlock() returns trigger
language plpgsql security definer set search_path=''
as $$ begin
  if new.rank_level>1 then
    insert into public.character_unlock_presentations(unlock_id,member_id)
    values(new.id,new.member_id) on conflict do nothing;
  end if;
  return new;
end $$;
revoke all on function private.enqueue_character_unlock() from public,anon,authenticated;
create trigger enqueue_character_unlock after insert on public.character_unlocks
for each row execute function private.enqueue_character_unlock();

create function private.refresh_character_from_verification() returns trigger
language plpgsql security definer set search_path=''
as $$ declare total_count integer; calculated_rank integer; previous_rank integer;
begin
  if new.status<>'verified_completed' then return new; end if;
  select count(distinct exercise_instance_id)::integer into total_count
    from public.exercise_verifications where member_id=new.member_id and status='verified_completed';
  calculated_rank:=case when total_count>=3501 then 6 when total_count>=2501 then 5
    when total_count>=1501 then 4 when total_count>=501 then 3
    when total_count>=201 then 2 else 1 end;
  insert into public.member_character_state(member_id,total_verified_exercises,rank_level)
    values(new.member_id,total_count,calculated_rank)
  on conflict(member_id) do update set total_verified_exercises=excluded.total_verified_exercises,
    rank_level=greatest(public.member_character_state.rank_level,excluded.rank_level),
    updated_at=clock_timestamp(),version=public.member_character_state.version+1;
  select rank_level into previous_rank from public.member_character_state where member_id=new.member_id;
  if previous_rank>=2 then
    insert into public.character_unlocks(member_id,rank_level,threshold,source_event_id)
    values(new.member_id,2,201,new.id) on conflict do nothing; end if;
  if previous_rank>=3 then
    insert into public.character_unlocks(member_id,rank_level,threshold,source_event_id)
    values(new.member_id,3,501,new.id) on conflict do nothing; end if;
  if previous_rank>=4 then
    insert into public.character_unlocks(member_id,rank_level,threshold,source_event_id)
    values(new.member_id,4,1501,new.id) on conflict do nothing; end if;
  if previous_rank>=5 then
    insert into public.character_unlocks(member_id,rank_level,threshold,source_event_id)
    values(new.member_id,5,2501,new.id) on conflict do nothing; end if;
  if previous_rank>=6 then
    insert into public.character_unlocks(member_id,rank_level,threshold,source_event_id)
    values(new.member_id,6,3501,new.id) on conflict do nothing; end if;
  return new;
end $$;
revoke all on function private.refresh_character_from_verification() from public,anon,authenticated;
create trigger refresh_character_from_verification after insert on public.exercise_verifications
for each row execute function private.refresh_character_from_verification();

-- Include any exercise evidence already created before this migration.
with totals as (
  select member_id,count(distinct exercise_instance_id)::integer as n
  from public.exercise_verifications where status='verified_completed' group by member_id
)
update public.member_character_state s
set total_verified_exercises=t.n,
    rank_level=greatest(s.rank_level,case when t.n>=3501 then 6 when t.n>=2501 then 5
      when t.n>=1501 then 4 when t.n>=501 then 3 when t.n>=201 then 2 else 1 end),
    updated_at=clock_timestamp()
from totals t where s.member_id=t.member_id;

create view public.member_character_progress with (security_invoker=true) as
with ranks as (
  select s.member_id,s.total_verified_exercises,s.rank_level,s.updated_at,
    case s.rank_level when 1 then 'Pawn' when 2 then 'Knight' when 3 then 'Bishop'
      when 4 then 'Rook' when 5 then 'Minister' else 'King' end as character_name,
    case s.rank_level when 1 then 0 when 2 then 201 when 3 then 501
      when 4 then 1501 when 5 then 2501 else 3501 end as rank_start,
    case s.rank_level when 1 then 200 when 2 then 500 when 3 then 1500
      when 4 then 2500 when 5 then 3500 else 5000 end as visual_end,
    case s.rank_level when 1 then 201 when 2 then 501 when 3 then 1501
      when 4 then 2501 when 5 then 3501 else null end as next_threshold
  from public.member_character_state s
)
select member_id,total_verified_exercises,rank_level,character_name,
  rank_start,visual_end,next_threshold,
  case when total_verified_exercises=0 then 0
    else least(100,greatest(0,round(100.0*(total_verified_exercises-rank_start+1)/(visual_end-rank_start+1))::integer))
    end as progress_percent,
  case when next_threshold is null then null else greatest(0,next_threshold-total_verified_exercises) end as remaining_exercises,
  updated_at from ranks;
grant select on public.member_character_progress to authenticated;

-- A gym-visible showcase exposes only achievement fields and only after opt-in.
create view public.character_showcase with (security_invoker=true) as
select p.member_id,p.total_verified_exercises,p.rank_level,p.character_name,
  p.progress_percent,p.next_threshold,p.remaining_exercises
from public.member_character_progress p
join public.character_showcase_settings s on s.member_id=p.member_id and s.is_enabled;
grant select on public.character_showcase to authenticated;

-- Keep the existing app contract, but derive chess rank from exercises and PQ
-- from the new 28-day system. A null score means the 7-day gate is still building.
drop view public.member_progress_with_rank;
create view public.member_progress_with_rank with (security_invoker=true) as
select m.gym_id,m.user_id as member_id,q.main_pq as score,
  c.updated_at,c.rank_level as level,c.character_name,
  q.daily_pq,q.weekly_pq,q.eligible_days_28,q.status as score_status,
  c.total_verified_exercises,c.progress_percent,c.next_threshold,c.remaining_exercises
from public.gym_memberships m
left join public.member_pq_summary q on q.gym_id=m.gym_id and q.member_id=m.user_id
left join public.member_character_progress c on c.member_id=m.user_id
where m.role='member' and m.status='active';
grant select on public.member_progress_with_rank to authenticated;
