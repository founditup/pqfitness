-- Workout engine V1 foundation. Existing flat workouts remain readable while
-- new trainer-authored versions gain immutable exercise-instance snapshots.
create table public.member_fitness_profiles (
  gym_id uuid not null references public.gyms(id) on delete cascade,
  member_id uuid not null references auth.users(id) on delete cascade,
  goal text not null default 'stay_fit' check (goal in ('muscle_gain','fat_loss','stay_fit','strength','endurance','other')),
  experience text not null default 'beginner' check (experience in ('beginner','intermediate','advanced')),
  days_per_week integer not null check (days_per_week between 1 and 7),
  workout_weekdays integer[] not null,
  preferred_weekdays integer[] not null default '{}',
  session_minutes integer not null default 45 check (session_minutes between 15 and 180),
  focus_parts text[] not null default '{}',
  equipment text[] not null default '{}',
  limitations text,
  schedule_effective_from date not null,
  updated_at timestamptz not null default now(),
  primary key (gym_id,member_id),
  foreign key (gym_id,member_id) references public.gym_memberships(gym_id,user_id),
  check (cardinality(workout_weekdays)=days_per_week),
  check (workout_weekdays <@ array[1,2,3,4,5,6,7]::integer[])
);
-- Weekday uniqueness is checked in the trigger because CHECKs cannot use subqueries.
create table public.member_schedule_history (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null,
  member_id uuid not null,
  workout_weekdays integer[] not null,
  effective_from date not null,
  actor_id uuid not null,
  recorded_at timestamptz not null default now(),
  foreign key (gym_id,member_id) references public.member_fitness_profiles(gym_id,member_id) on delete cascade
);
create index member_schedule_history_member_idx on public.member_schedule_history(gym_id,member_id,effective_from desc);

create function private.validate_member_fitness_profile() returns trigger
language plpgsql security definer set search_path=''
as $$
declare gym_tz text; local_day date; actor uuid;
begin
  actor:=auth.uid();
  if actor is null then raise exception 'Sign in required'; end if;
  if not exists(select 1 from public.gym_memberships m where m.gym_id=new.gym_id and m.user_id=new.member_id and m.role='member' and m.status='active') then
    raise exception 'An active gym member is required';
  end if;
  if (select count(distinct d) from unnest(new.workout_weekdays) d)<>new.days_per_week then raise exception 'Choose distinct workout weekdays'; end if;
  select timezone into gym_tz from public.gyms where id=new.gym_id;
  local_day:=(now() at time zone gym_tz)::date;
  if tg_op='UPDATE' then
    if new.gym_id<>old.gym_id or new.member_id<>old.member_id then raise exception 'Profile identity is immutable'; end if;
    if actor=new.member_id and (new.workout_weekdays is distinct from old.workout_weekdays or new.days_per_week<>old.days_per_week or new.schedule_effective_from<>old.schedule_effective_from) then
      raise exception 'Request an assigned schedule change from your trainer';
    end if;
    if new.workout_weekdays is distinct from old.workout_weekdays then new.schedule_effective_from:=local_day; end if;
  else
    new.schedule_effective_from:=local_day;
  end if;
  new.updated_at:=now();
  return new;
end $$;
revoke all on function private.validate_member_fitness_profile() from public,anon,authenticated;
create trigger validate_member_fitness_profile before insert or update on public.member_fitness_profiles
for each row execute function private.validate_member_fitness_profile();
create function private.record_member_schedule() returns trigger
language plpgsql security definer set search_path=''
as $$ begin
  if tg_op='INSERT' or new.workout_weekdays is distinct from old.workout_weekdays then
    insert into public.member_schedule_history(gym_id,member_id,workout_weekdays,effective_from,actor_id)
    values(new.gym_id,new.member_id,new.workout_weekdays,new.schedule_effective_from,auth.uid());
  end if;
  return new;
end $$;
revoke all on function private.record_member_schedule() from public,anon,authenticated;
create trigger record_member_schedule after insert or update on public.member_fitness_profiles
for each row execute function private.record_member_schedule();

create table public.exercise_library (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid references public.gyms(id) on delete cascade,
  name text not null check (length(trim(name)) between 2 and 120),
  exercise_type text not null default 'strength' check (exercise_type in ('strength','cardio','mobility','warmup','cooldown')),
  primary_muscle text not null,
  movement_pattern text not null,
  equipment text[] not null default '{}',
  difficulty text not null default 'beginner' check (difficulty in ('beginner','intermediate','advanced')),
  instructions text,
  demo_url text,
  is_active boolean not null default true,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);
create index exercise_library_gym_idx on public.exercise_library(gym_id,is_active,name);

create table public.workout_plan_versions (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references public.gyms(id) on delete cascade,
  plan_id uuid not null references public.workout_plans(id) on delete cascade,
  version_no integer not null check(version_no>0),
  status text not null default 'draft' check(status in ('draft','published')),
  created_by uuid not null references auth.users(id),
  approved_by uuid references auth.users(id),
  change_summary text,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  unique(plan_id,version_no)
);
create index workout_plan_versions_current_idx on public.workout_plan_versions(plan_id,published_at desc) where status='published';
create table public.workout_plan_exercises (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references public.gyms(id) on delete cascade,
  version_id uuid not null references public.workout_plan_versions(id) on delete cascade,
  exercise_id uuid not null references public.exercise_library(id),
  sequence integer not null check(sequence between 1 and 50),
  sets_target integer not null check(sets_target between 1 and 20),
  reps_target text not null default '8-12',
  load_target text,
  rest_seconds integer not null default 90 check(rest_seconds between 0 and 900),
  instructions text,
  pq_eligible boolean not null default true,
  created_at timestamptz not null default now(),
  unique(version_id,sequence)
);
create index workout_plan_exercises_version_idx on public.workout_plan_exercises(version_id,sequence);
create function private.guard_workout_version() returns trigger
language plpgsql security definer set search_path=''
as $$
declare expected_gym uuid;
begin
  select gym_id into expected_gym from public.workout_plans where id=new.plan_id for update;
  if expected_gym is null or expected_gym<>new.gym_id then raise exception 'Workout plan must belong to this gym'; end if;
  if tg_op='INSERT' then
    new.version_no:=coalesce((select max(v.version_no) from public.workout_plan_versions v where v.plan_id=new.plan_id),0)+1;
    new.created_by:=auth.uid();new.status:='draft';new.approved_by:=null;new.published_at:=null;
  else
    if new.id<>old.id or new.gym_id<>old.gym_id or new.plan_id<>old.plan_id or new.version_no<>old.version_no or new.created_by<>old.created_by or new.created_at<>old.created_at then
      raise exception 'Plan version identity cannot change';
    end if;
    if old.status='published' then raise exception 'Published plan versions are immutable'; end if;
    if new.status='published' then
      if not exists(select 1 from public.workout_plan_exercises e where e.version_id=new.id) then raise exception 'Add an exercise before publishing'; end if;
      new.approved_by:=auth.uid();new.published_at:=now();
    else
      new.approved_by:=null;new.published_at:=null;
    end if;
  end if;
  return new;
end $$;
revoke all on function private.guard_workout_version() from public,anon,authenticated;
create trigger guard_workout_version before insert or update on public.workout_plan_versions
for each row execute function private.guard_workout_version();
create function private.guard_plan_exercise() returns trigger
language plpgsql security definer set search_path=''
as $$
declare v_gym uuid; v_status text; e_gym uuid; e_active boolean;
begin
  select gym_id,status into v_gym,v_status from public.workout_plan_versions where id=new.version_id;
  select gym_id,is_active into e_gym,e_active from public.exercise_library where id=new.exercise_id;
  if v_gym is null or v_gym<>new.gym_id or v_status<>'draft' then raise exception 'Exercises can be changed only in a draft version'; end if;
  if not e_active or (e_gym is not null and e_gym<>new.gym_id) then raise exception 'Exercise is not approved for this gym'; end if;
  if tg_op='UPDATE' and (new.id<>old.id or new.version_id<>old.version_id or new.gym_id<>old.gym_id) then raise exception 'Exercise identity cannot change'; end if;
  return new;
end $$;
revoke all on function private.guard_plan_exercise() from public,anon,authenticated;
create trigger guard_plan_exercise before insert or update on public.workout_plan_exercises
for each row execute function private.guard_plan_exercise();

alter table public.workout_sessions add column scheduled_date date;
alter table public.workout_sessions add column plan_version_id uuid references public.workout_plan_versions(id);
create index workout_sessions_scheduled_idx on public.workout_sessions(gym_id,member_id,scheduled_date);
-- Completed legacy sessions are immutable; leave their scheduled_date null.
-- New sessions receive the gym-local date from the trigger below.
create function private.stamp_workout_session_version() returns trigger
language plpgsql security definer set search_path=''
as $$
declare gym_tz text;
begin
  select timezone into gym_tz from public.gyms where id=new.gym_id;
  new.scheduled_date:=(now() at time zone gym_tz)::date;
  select v.id into new.plan_version_id from public.workout_plan_versions v
  where v.plan_id=new.plan_id and v.gym_id=new.gym_id and v.status='published'
  order by v.version_no desc limit 1;
  return new;
end $$;
revoke all on function private.stamp_workout_session_version() from public,anon,authenticated;
create trigger stamp_workout_session_version before insert on public.workout_sessions
for each row execute function private.stamp_workout_session_version();

alter table public.member_workout_assignments add column scheduled_date date;
alter table public.member_workout_assignments add column plan_version_id uuid references public.workout_plan_versions(id);
update public.member_workout_assignments a set scheduled_date=(a.assigned_at at time zone g.timezone)::date
from public.gyms g where g.id=a.gym_id;
alter table public.member_workout_assignments alter column scheduled_date set not null;
create index member_workout_due_idx on public.member_workout_assignments(gym_id,member_id,scheduled_date) where completed_at is null;
create function private.schedule_member_workout_assignment() returns trigger
language plpgsql security definer set search_path=''
as $$
declare gym_tz text; local_day date; weekdays integer[]; offset_days integer;
begin
  select timezone into gym_tz from public.gyms where id=new.gym_id;
  local_day:=(now() at time zone gym_tz)::date;
  select workout_weekdays into weekdays from public.member_fitness_profiles
  where gym_id=new.gym_id and member_id=new.member_id;
  if new.scheduled_date is null then
    new.scheduled_date:=local_day;
    if weekdays is not null then
      for offset_days in 0..6 loop
        if extract(isodow from (local_day+offset_days))::integer=any(weekdays) then
          new.scheduled_date:=local_day+offset_days;
          exit;
        end if;
      end loop;
    end if;
  end if;
  if new.scheduled_date<local_day then raise exception 'Workout assignment cannot be backdated'; end if;
  select v.id into new.plan_version_id from public.workout_plan_versions v
    where v.plan_id=new.plan_id and v.gym_id=new.gym_id and v.status='published'
    order by v.version_no desc limit 1;
  if weekdays is not null and not extract(isodow from new.scheduled_date)::integer=any(weekdays) then
    raise exception 'Assigned workout date must be a selected training day';
  end if;
  return new;
end $$;
revoke all on function private.schedule_member_workout_assignment() from public,anon,authenticated;
create trigger schedule_member_workout_assignment before insert on public.member_workout_assignments
for each row execute function private.schedule_member_workout_assignment();
grant insert(scheduled_date) on public.member_workout_assignments to authenticated;

create table public.exercise_instances (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references public.gyms(id) on delete cascade,
  member_id uuid not null references auth.users(id) on delete cascade,
  session_id uuid not null references public.workout_sessions(id) on delete cascade,
  plan_version_id uuid not null references public.workout_plan_versions(id),
  plan_exercise_id uuid not null references public.workout_plan_exercises(id),
  exercise_id uuid not null references public.exercise_library(id),
  exercise_name_snapshot text not null,
  sequence integer not null,
  scheduled_date date not null,
  planned_sets integer not null check(planned_sets between 1 and 20),
  verified_sets integer not null default 0 check(verified_sets>=0),
  reps_target text not null,
  load_target text,
  rest_seconds integer not null,
  instructions text,
  pq_eligible boolean not null default true,
  status text not null default 'planned' check(status in ('planned','awaiting_trainer','verified_completed','verified_partial','not_completed','skipped','replaced')),
  member_feedback text,
  verification_reason text,
  verified_by uuid references auth.users(id),
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  unique(session_id,plan_exercise_id)
);
create index exercise_instances_member_date_idx on public.exercise_instances(gym_id,member_id,scheduled_date);
create index exercise_instances_trainer_queue_idx on public.exercise_instances(gym_id,status,created_at) where status='awaiting_trainer';
create table public.exercise_set_records (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references public.gyms(id) on delete cascade,
  instance_id uuid not null references public.exercise_instances(id) on delete cascade,
  set_number integer not null check(set_number between 1 and 30),
  actual_reps integer check(actual_reps between 0 and 10000),
  actual_load numeric(10,2) check(actual_load between 0 and 100000),
  load_unit text check(load_unit in ('kg','lb','machine','band','bodyweight','assisted')),
  load_context text,
  duration_seconds integer check(duration_seconds between 0 and 86400),
  distance_meters numeric(12,2) check(distance_meters between 0 and 10000000),
  variation text,
  entry_source text not null check(entry_source in ('member','trainer')),
  verification_status text not null default 'pending' check(verification_status in ('pending','verified','rejected')),
  corrected_from_id uuid references public.exercise_set_records(id),
  recorded_by uuid not null references auth.users(id),
  verified_by uuid references auth.users(id),
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  unique(instance_id,set_number,created_at)
);
create index exercise_set_records_instance_idx on public.exercise_set_records(instance_id,set_number);
create table public.exercise_verifications (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references public.gyms(id) on delete cascade,
  member_id uuid not null references auth.users(id) on delete cascade,
  session_id uuid not null references public.workout_sessions(id) on delete cascade,
  exercise_instance_id uuid not null unique references public.exercise_instances(id) on delete cascade,
  trainer_id uuid not null references auth.users(id),
  status text not null check(status in ('verified_completed','verified_partial','not_completed','skipped','replaced')),
  pq_eligible boolean not null,
  scheduled_date date not null,
  verified_at timestamptz not null default now(),
  event_version integer not null default 1
);
create index exercise_verifications_member_date_idx on public.exercise_verifications(gym_id,member_id,scheduled_date);
create table private.workout_event_outbox (
  event_id uuid primary key references public.exercise_verifications(id) on delete cascade,
  event_type text not null,
  payload jsonb not null,
  created_at timestamptz not null default now(),
  processed_at timestamptz
);
revoke all on private.workout_event_outbox from public,anon,authenticated;

create function private.snapshot_workout_exercises() returns trigger
language plpgsql security definer set search_path=''
as $$ begin
  if new.plan_version_id is not null then
    insert into public.exercise_instances(gym_id,member_id,session_id,plan_version_id,plan_exercise_id,exercise_id,exercise_name_snapshot,sequence,scheduled_date,planned_sets,reps_target,load_target,rest_seconds,instructions,pq_eligible)
    select new.gym_id,new.member_id,new.id,new.plan_version_id,pe.id,pe.exercise_id,el.name,pe.sequence,new.scheduled_date,pe.sets_target,pe.reps_target,pe.load_target,pe.rest_seconds,coalesce(pe.instructions,el.instructions),pe.pq_eligible
    from public.workout_plan_exercises pe join public.exercise_library el on el.id=pe.exercise_id
    where pe.version_id=new.plan_version_id order by pe.sequence;
  end if;
  return new;
end $$;
revoke all on function private.snapshot_workout_exercises() from public,anon,authenticated;
create trigger snapshot_workout_exercises after insert on public.workout_sessions
for each row execute function private.snapshot_workout_exercises();
create function private.guard_set_record() returns trigger
language plpgsql security definer set search_path=''
as $$
declare e public.exercise_instances%rowtype; actor uuid; coach boolean;
begin
  actor:=auth.uid();
  select * into e from public.exercise_instances where id=new.instance_id;
  if e.id is null or e.gym_id<>new.gym_id then raise exception 'Exercise instance is not in this gym'; end if;
  coach:=private.has_gym_role(e.gym_id,array['trainer']) and exists(select 1 from public.trainer_assignments a where a.gym_id=e.gym_id and a.member_id=e.member_id and a.trainer_id=actor);
  if tg_op='INSERT' then
    if e.status in ('verified_completed','verified_partial','not_completed','skipped','replaced') then raise exception 'Verified exercises cannot accept new sets'; end if;
    if actor<>e.member_id and not coach then raise exception 'Only the member or assigned trainer can record sets'; end if;
    new.recorded_by:=actor;new.entry_source:=case when actor=e.member_id then 'member' else 'trainer' end;
    new.verification_status:='pending';new.verified_by:=null;new.verified_at:=null;
  else
    if not coach then raise exception 'Assigned trainer required to verify sets'; end if;
    if old.verification_status<>'pending' or new.verification_status not in ('verified','rejected') then raise exception 'Set verification is final'; end if;
    if new.id<>old.id or new.instance_id<>old.instance_id or new.gym_id<>old.gym_id
       or new.set_number<>old.set_number or new.actual_reps is distinct from old.actual_reps
       or new.actual_load is distinct from old.actual_load or new.duration_seconds is distinct from old.duration_seconds
       or new.distance_meters is distinct from old.distance_meters or new.recorded_by<>old.recorded_by then
      raise exception 'Recorded performance is immutable; append a correction';
    end if;
    new.verified_by:=actor;new.verified_at:=now();
  end if;
  return new;
end $$;
revoke all on function private.guard_set_record() from public,anon,authenticated;
create trigger guard_set_record before insert or update on public.exercise_set_records
for each row execute function private.guard_set_record();
create function private.guard_exercise_instance() returns trigger
language plpgsql security definer set search_path=''
as $$
declare actor uuid; coach boolean; count_verified integer;
begin
  actor:=auth.uid();
  coach:=private.has_gym_role(old.gym_id,array['trainer']) and exists(select 1 from public.trainer_assignments a where a.gym_id=old.gym_id and a.member_id=old.member_id and a.trainer_id=actor);
  if old.status in ('verified_completed','verified_partial','not_completed','skipped','replaced') then raise exception 'Verified exercise is immutable'; end if;
  if actor=old.member_id then
    if new.status<>'awaiting_trainer' or old.status not in ('planned','awaiting_trainer') or new.verification_reason is distinct from old.verification_reason then raise exception 'Member cannot verify exercises'; end if;
    new.verified_by:=null;new.verified_at:=null;new.verified_sets:=0;
  elsif coach then
    if new.status not in ('verified_completed','verified_partial','not_completed','skipped','replaced') then raise exception 'Trainer must record a verification result'; end if;
    select count(*) into count_verified from public.exercise_set_records sr where sr.instance_id=old.id and sr.verification_status='verified'
      and not exists(select 1 from public.exercise_set_records newer where newer.corrected_from_id=sr.id);
    if new.status='verified_completed' and count_verified<old.planned_sets then raise exception 'Verify all prescribed sets before completing the exercise'; end if;
    if new.status<>'verified_completed' and coalesce(trim(new.verification_reason),'')='' then raise exception 'Reason required for partial or missed exercise'; end if;
    new.verified_by:=actor;new.verified_at:=now();new.verified_sets:=least(old.planned_sets,count_verified);
  else
    raise exception 'Assigned trainer or member required';
  end if;
  return new;
end $$;
revoke all on function private.guard_exercise_instance() from public,anon,authenticated;
create trigger guard_exercise_instance before update on public.exercise_instances
for each row execute function private.guard_exercise_instance();
create function private.emit_exercise_verification() returns trigger
language plpgsql security definer set search_path=''
as $$
declare event_id uuid;
begin
  if old.status not in ('verified_completed','verified_partial','not_completed','skipped','replaced')
     and new.status in ('verified_completed','verified_partial','not_completed','skipped','replaced') then
    insert into public.exercise_verifications(gym_id,member_id,session_id,exercise_instance_id,trainer_id,status,pq_eligible,scheduled_date,verified_at)
    values(new.gym_id,new.member_id,new.session_id,new.id,new.verified_by,new.status,new.pq_eligible,new.scheduled_date,new.verified_at)
    returning id into event_id;
    insert into private.workout_event_outbox(event_id,event_type,payload)
    values(event_id,'ExerciseInstanceVerified',jsonb_build_object('member_id',new.member_id,'exercise_instance_id',new.id,'session_id',new.session_id,'trainer_id',new.verified_by,'status',new.status,'pq_eligible',new.pq_eligible,'scheduled_date',new.scheduled_date,'event_version',1));
  end if;
  return new;
end $$;
revoke all on function private.emit_exercise_verification() from public,anon,authenticated;
create trigger emit_exercise_verification after update on public.exercise_instances
for each row execute function private.emit_exercise_verification();

alter table public.member_fitness_profiles enable row level security;
alter table public.member_schedule_history enable row level security;
alter table public.exercise_library enable row level security;
alter table public.workout_plan_versions enable row level security;
alter table public.workout_plan_exercises enable row level security;
alter table public.exercise_instances enable row level security;
alter table public.exercise_set_records enable row level security;
alter table public.exercise_verifications enable row level security;
create policy fitness_profile_read on public.member_fitness_profiles for select to authenticated using(
  member_id=(select auth.uid()) or (select private.has_gym_role(gym_id,array['owner'])) or
  ((select private.has_gym_role(gym_id,array['trainer'])) and exists(select 1 from public.trainer_assignments a where a.gym_id=member_fitness_profiles.gym_id and a.member_id=member_fitness_profiles.member_id and a.trainer_id=(select auth.uid())))
);
create policy fitness_profile_insert on public.member_fitness_profiles for insert to authenticated with check(member_id=(select auth.uid()) and (select private.has_gym_role(gym_id,array['member'])));
create policy fitness_profile_update on public.member_fitness_profiles for update to authenticated
using(member_id=(select auth.uid()) or (select private.has_gym_role(gym_id,array['owner'])) or ((select private.has_gym_role(gym_id,array['trainer'])) and exists(select 1 from public.trainer_assignments a where a.gym_id=member_fitness_profiles.gym_id and a.member_id=member_fitness_profiles.member_id and a.trainer_id=(select auth.uid()))))
with check(member_id=(select auth.uid()) or (select private.has_gym_role(gym_id,array['owner'])) or ((select private.has_gym_role(gym_id,array['trainer'])) and exists(select 1 from public.trainer_assignments a where a.gym_id=member_fitness_profiles.gym_id and a.member_id=member_fitness_profiles.member_id and a.trainer_id=(select auth.uid()))));
create policy schedule_history_read on public.member_schedule_history for select to authenticated using(member_id=(select auth.uid()) or (select private.has_gym_role(gym_id,array['owner'])) or ((select private.has_gym_role(gym_id,array['trainer'])) and exists(select 1 from public.trainer_assignments a where a.gym_id=member_schedule_history.gym_id and a.member_id=member_schedule_history.member_id and a.trainer_id=(select auth.uid()))));
create policy exercise_library_read on public.exercise_library for select to authenticated using(is_active and (gym_id is null or (select private.has_gym_role(gym_id,array['owner','trainer','member']))));
create policy exercise_library_staff_insert on public.exercise_library for insert to authenticated with check(gym_id is not null and created_by=(select auth.uid()) and (select private.has_gym_role(gym_id,array['owner','trainer'])));
create policy version_read on public.workout_plan_versions for select to authenticated using((select private.has_gym_role(gym_id,array['owner','trainer'])) or (status='published' and (select private.has_gym_role(gym_id,array['member']))));
create policy version_staff_insert on public.workout_plan_versions for insert to authenticated with check(created_by=(select auth.uid()) and (select private.has_gym_role(gym_id,array['owner','trainer'])));
create policy version_staff_update on public.workout_plan_versions for update to authenticated using(status='draft' and (select private.has_gym_role(gym_id,array['owner','trainer']))) with check((select private.has_gym_role(gym_id,array['owner','trainer'])));
create policy plan_exercise_read on public.workout_plan_exercises for select to authenticated using((select private.has_gym_role(gym_id,array['owner','trainer'])) or ((select private.has_gym_role(gym_id,array['member'])) and exists(select 1 from public.workout_plan_versions v where v.id=workout_plan_exercises.version_id and v.status='published')));
create policy plan_exercise_staff_insert on public.workout_plan_exercises for insert to authenticated with check((select private.has_gym_role(gym_id,array['owner','trainer'])));
create policy plan_exercise_staff_update on public.workout_plan_exercises for update to authenticated using((select private.has_gym_role(gym_id,array['owner','trainer']))) with check((select private.has_gym_role(gym_id,array['owner','trainer'])));
create policy plan_exercise_staff_delete on public.workout_plan_exercises for delete to authenticated using((select private.has_gym_role(gym_id,array['owner','trainer'])) and exists(select 1 from public.workout_plan_versions v where v.id=workout_plan_exercises.version_id and v.status='draft'));
create policy exercise_instance_read on public.exercise_instances for select to authenticated using(member_id=(select auth.uid()) or (select private.has_gym_role(gym_id,array['owner'])) or ((select private.has_gym_role(gym_id,array['trainer'])) and exists(select 1 from public.trainer_assignments a where a.gym_id=exercise_instances.gym_id and a.member_id=exercise_instances.member_id and a.trainer_id=(select auth.uid()))));
create policy exercise_instance_update on public.exercise_instances for update to authenticated
using(member_id=(select auth.uid()) or ((select private.has_gym_role(gym_id,array['trainer'])) and exists(select 1 from public.trainer_assignments a where a.gym_id=exercise_instances.gym_id and a.member_id=exercise_instances.member_id and a.trainer_id=(select auth.uid()))))
with check(member_id=(select auth.uid()) or ((select private.has_gym_role(gym_id,array['trainer'])) and exists(select 1 from public.trainer_assignments a where a.gym_id=exercise_instances.gym_id and a.member_id=exercise_instances.member_id and a.trainer_id=(select auth.uid()))));
create policy set_record_read on public.exercise_set_records for select to authenticated using(exists(select 1 from public.exercise_instances e where e.id=exercise_set_records.instance_id));
create policy set_record_insert on public.exercise_set_records for insert to authenticated with check(exists(select 1 from public.exercise_instances e where e.id=exercise_set_records.instance_id and (e.member_id=(select auth.uid()) or ((select private.has_gym_role(e.gym_id,array['trainer'])) and exists(select 1 from public.trainer_assignments a where a.gym_id=e.gym_id and a.member_id=e.member_id and a.trainer_id=(select auth.uid()))))));
create policy set_record_update on public.exercise_set_records for update to authenticated using(exists(select 1 from public.exercise_instances e where e.id=exercise_set_records.instance_id and (select private.has_gym_role(e.gym_id,array['trainer'])) and exists(select 1 from public.trainer_assignments a where a.gym_id=e.gym_id and a.member_id=e.member_id and a.trainer_id=(select auth.uid())))) with check(exists(select 1 from public.exercise_instances e where e.id=exercise_set_records.instance_id and (select private.has_gym_role(e.gym_id,array['trainer'])) and exists(select 1 from public.trainer_assignments a where a.gym_id=e.gym_id and a.member_id=e.member_id and a.trainer_id=(select auth.uid()))));
create policy verification_read on public.exercise_verifications for select to authenticated using(member_id=(select auth.uid()) or (select private.has_gym_role(gym_id,array['owner'])) or ((select private.has_gym_role(gym_id,array['trainer'])) and exists(select 1 from public.trainer_assignments a where a.gym_id=exercise_verifications.gym_id and a.member_id=exercise_verifications.member_id and a.trainer_id=(select auth.uid()))));
revoke all on public.member_fitness_profiles,public.member_schedule_history,public.exercise_library,public.workout_plan_versions,public.workout_plan_exercises,public.exercise_instances,public.exercise_set_records,public.exercise_verifications from anon,authenticated;
grant select,insert,update on public.member_fitness_profiles to authenticated;
grant select on public.member_schedule_history to authenticated;
grant select,insert(gym_id,name,exercise_type,primary_muscle,movement_pattern,equipment,difficulty,instructions,demo_url,is_active,created_by) on public.exercise_library to authenticated;
grant select,insert(gym_id,plan_id),update(status,change_summary) on public.workout_plan_versions to authenticated;
grant select,insert(gym_id,version_id,exercise_id,sequence,sets_target,reps_target,load_target,rest_seconds,instructions,pq_eligible),update(sequence,sets_target,reps_target,load_target,rest_seconds,instructions,pq_eligible),delete on public.workout_plan_exercises to authenticated;
grant select,update(status,member_feedback,verification_reason) on public.exercise_instances to authenticated;
grant select,insert(gym_id,instance_id,set_number,actual_reps,actual_load,load_unit,load_context,duration_seconds,distance_meters,variation,corrected_from_id),update(verification_status) on public.exercise_set_records to authenticated;
grant select on public.exercise_verifications to authenticated;

insert into public.exercise_library(gym_id,name,exercise_type,primary_muscle,movement_pattern,equipment,difficulty,instructions)
values
(null,'Bodyweight Squat','strength','quadriceps','squat',array['bodyweight'],'beginner','Keep the chest tall and move through a comfortable range.'),
(null,'Push-up','strength','chest','push',array['bodyweight'],'beginner','Brace the torso and lower with control.'),
(null,'Dumbbell Row','strength','back','pull',array['dumbbell'],'beginner','Pull the elbow toward the hip without twisting.'),
(null,'Glute Bridge','strength','glutes','hinge',array['bodyweight'],'beginner','Lift the hips under control without arching the lower back.'),
(null,'Plank','strength','core','brace',array['bodyweight'],'beginner','Breathe steadily and keep a neutral torso.'),
(null,'Walking','cardio','legs','locomotion',array['bodyweight'],'beginner','Walk at a comfortable pace.'),
(null,'Dumbbell Shoulder Press','strength','shoulders','push',array['dumbbell'],'intermediate','Press overhead with control and keep ribs down.');
