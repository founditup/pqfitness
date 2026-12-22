-- PQ FIT: tenant-scoped member, gym, booking, workout and progression data.
-- Apply through Supabase migrations. No owner or super-admin is self-assignable.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'Member' check (char_length(display_name) between 1 and 100),
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.gyms (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 120),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  timezone text not null default 'Asia/Kolkata',
  city text,
  created_at timestamptz not null default now()
);

create table public.gym_memberships (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references public.gyms(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('member','trainer','owner')),
  status text not null default 'active' check (status in ('active','suspended','ended')),
  joined_at timestamptz not null default now(),
  unique (gym_id,user_id)
);
create index gym_memberships_user_idx on public.gym_memberships (user_id,gym_id) where status='active';
create index gym_memberships_gym_role_idx on public.gym_memberships (gym_id,role) where status='active';

-- A platform administrator is provisioned only by trusted SQL/service credentials.
create table private.platform_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  granted_at timestamptz not null default now()
);

create function private.is_platform_admin() returns boolean
language sql stable security definer set search_path=''
as $$ select exists (select 1 from private.platform_admins where user_id=(select auth.uid())) $$;
create function private.has_gym_role(target_gym uuid, allowed_roles text[]) returns boolean
language sql stable security definer set search_path=''
as $$ select exists (
  select 1 from public.gym_memberships m
  where m.gym_id=target_gym and m.user_id=(select auth.uid())
    and m.status='active' and m.role=any(allowed_roles)
) $$;
revoke all on function private.is_platform_admin() from public, anon, authenticated;
revoke all on function private.has_gym_role(uuid,text[]) from public, anon, authenticated;

create function private.create_profile_for_auth_user() returns trigger
language plpgsql security definer set search_path=''
as $$ begin
  insert into public.profiles(id,display_name)
  values(new.id, coalesce(nullif(left(trim(new.raw_user_meta_data->>'display_name'),100),''),'Member'))
  on conflict (id) do nothing;
  return new;
end $$;
revoke all on function private.create_profile_for_auth_user() from public, anon, authenticated;
create trigger on_auth_user_created after insert on auth.users
for each row execute function private.create_profile_for_auth_user();
insert into public.profiles(id,display_name)
select id, coalesce(nullif(left(trim(raw_user_meta_data->>'display_name'),100),''),'Member') from auth.users
on conflict (id) do nothing;

create table public.trainer_assignments (
  gym_id uuid not null references public.gyms(id) on delete cascade,
  trainer_id uuid not null references auth.users(id) on delete cascade,
  member_id uuid not null references auth.users(id) on delete cascade,
  assigned_at timestamptz not null default now(),
  primary key (gym_id,trainer_id,member_id),
  foreign key (gym_id,trainer_id) references public.gym_memberships(gym_id,user_id) on delete cascade,
  foreign key (gym_id,member_id) references public.gym_memberships(gym_id,user_id) on delete cascade,
  check (trainer_id<>member_id)
);
create index trainer_assignments_member_idx on public.trainer_assignments (member_id,gym_id);

create table public.gym_slots (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references public.gyms(id) on delete cascade,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  capacity integer not null check (capacity between 1 and 10000),
  status text not null default 'open' check (status in ('open','closed','cancelled')),
  created_at timestamptz not null default now(),
  check (ends_at>starts_at),
  unique(gym_id,starts_at,ends_at)
);
create index gym_slots_gym_start_idx on public.gym_slots (gym_id,starts_at);

create table public.slot_bookings (
  id uuid primary key default gen_random_uuid(),
  slot_id uuid not null references public.gym_slots(id) on delete cascade,
  gym_id uuid not null references public.gyms(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'confirmed' check (status in ('confirmed','cancelled')),
  created_at timestamptz not null default now(),
  cancelled_at timestamptz,
  unique(slot_id,user_id),
  foreign key (gym_id,user_id) references public.gym_memberships(gym_id,user_id) on delete cascade
);
create index slot_bookings_slot_confirmed_idx on public.slot_bookings(slot_id) where status='confirmed';
create index slot_bookings_user_idx on public.slot_bookings(user_id,created_at desc);

create function private.guard_slot_booking() returns trigger
language plpgsql security definer set search_path=''
as $$ declare slot_row public.gym_slots%rowtype; booked integer;
begin
  if tg_op='UPDATE' then
    if new.slot_id<>old.slot_id or new.gym_id<>old.gym_id or new.user_id<>old.user_id
       or old.status<>'confirmed' or new.status<>'cancelled' then
      raise exception 'Only cancellation of an active booking is allowed';
    end if;
    new.cancelled_at:=now();
    return new;
  end if;
  select * into slot_row from public.gym_slots where id=new.slot_id for update;
  if not found or slot_row.gym_id<>new.gym_id or slot_row.status<>'open' or slot_row.starts_at<=now() then
    raise exception 'Slot is unavailable';
  end if;
  if new.status<>'confirmed' then raise exception 'New bookings must be confirmed'; end if;
  select count(*) into booked from public.slot_bookings where slot_id=new.slot_id and status='confirmed';
  if booked>=slot_row.capacity then raise exception 'Slot is full'; end if;
  return new;
end $$;
revoke all on function private.guard_slot_booking() from public, anon, authenticated;
create trigger guard_slot_booking before insert or update on public.slot_bookings
for each row execute function private.guard_slot_booking();

create table public.workout_plans (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references public.gyms(id) on delete cascade,
  title text not null check (char_length(title) between 2 and 120),
  description text,
  duration_minutes integer check (duration_minutes between 1 and 480),
  difficulty text check (difficulty in ('beginner','intermediate','advanced')),
  is_published boolean not null default false,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);
create index workout_plans_gym_published_idx on public.workout_plans(gym_id,is_published);

create table public.workout_sessions (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references public.gyms(id) on delete cascade,
  member_id uuid not null references auth.users(id) on delete cascade,
  plan_id uuid references public.workout_plans(id) on delete set null,
  status text not null default 'in_progress' check(status in ('in_progress','completed','abandoned')),
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  notes text,
  foreign key (gym_id,member_id) references public.gym_memberships(gym_id,user_id)
);
create index workout_sessions_member_date_idx on public.workout_sessions(member_id,started_at desc);
create index workout_sessions_gym_date_idx on public.workout_sessions(gym_id,started_at desc);

create table public.nutrition_logs (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references public.gyms(id) on delete cascade,
  member_id uuid not null references auth.users(id) on delete cascade,
  logged_on date not null default current_date,
  meal_type text not null check (meal_type in ('breakfast','lunch','dinner','snack')),
  title text not null check (char_length(title) between 1 and 150),
  calories integer check(calories between 0 and 10000),
  protein_g numeric(7,1) check(protein_g between 0 and 1000),
  created_at timestamptz not null default now(),
  foreign key (gym_id,member_id) references public.gym_memberships(gym_id,user_id)
);
create index nutrition_logs_member_day_idx on public.nutrition_logs(member_id,logged_on desc);

create table public.character_levels (
  level integer primary key check(level between 1 and 6),
  name text not null unique,
  minimum_score integer not null unique check(minimum_score>=0),
  focus text not null
);
insert into public.character_levels(level,name,minimum_score,focus) values
  (1,'Pawn',0,'Consistency & growth'),(2,'Knight',500,'Agility & stamina'),
  (3,'Bishop',800,'Focus & mobility'),(4,'Rook',850,'Endurance & power'),
  (5,'Minister',900,'Strategy & balance'),(6,'King',950,'Leadership & discipline');

create table public.member_progress (
  gym_id uuid not null references public.gyms(id) on delete cascade,
  member_id uuid not null references auth.users(id) on delete cascade,
  score integer not null default 0 check(score>=0),
  updated_at timestamptz not null default now(),
  primary key(gym_id,member_id),
  foreign key (gym_id,member_id) references public.gym_memberships(gym_id,user_id) on delete cascade
);
create index member_progress_score_idx on public.member_progress(gym_id,score desc);

-- Only trusted server jobs may award points. The client can read its ledger.
create table public.score_events (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references public.gyms(id) on delete cascade,
  member_id uuid not null references auth.users(id) on delete cascade,
  source text not null check(source in ('attendance','workout','nutrition','goal','adjustment')),
  points integer not null check(points between -1000 and 1000 and points<>0),
  idempotency_key text not null unique,
  occurred_at timestamptz not null default now(),
  metadata jsonb not null default '{}'::jsonb,
  foreign key (gym_id,member_id) references public.gym_memberships(gym_id,user_id) on delete cascade
);
create index score_events_member_date_idx on public.score_events(member_id,occurred_at desc);

create function private.apply_score_event() returns trigger
language plpgsql security definer set search_path=''
as $$ begin
  insert into public.member_progress(gym_id,member_id,score,updated_at)
  values(new.gym_id,new.member_id,greatest(0,new.points),now())
  on conflict(gym_id,member_id) do update
    set score=greatest(0,public.member_progress.score+new.points),updated_at=now();
  return new;
end $$;
revoke all on function private.apply_score_event() from public, anon, authenticated;
create trigger apply_score_event after insert on public.score_events
for each row execute function private.apply_score_event();

create view public.member_progress_with_rank with (security_invoker=true) as
select p.gym_id,p.member_id,p.score,p.updated_at,
  (select l.level from public.character_levels l where l.minimum_score<=p.score order by l.minimum_score desc limit 1) as level,
  (select l.name from public.character_levels l where l.minimum_score<=p.score order by l.minimum_score desc limit 1) as character_name
from public.member_progress p;

alter table public.profiles enable row level security;
alter table public.gyms enable row level security;
alter table public.gym_memberships enable row level security;
alter table public.trainer_assignments enable row level security;
alter table public.gym_slots enable row level security;
alter table public.slot_bookings enable row level security;
alter table public.workout_plans enable row level security;
alter table public.workout_sessions enable row level security;
alter table public.nutrition_logs enable row level security;
alter table public.character_levels enable row level security;
alter table public.member_progress enable row level security;
alter table public.score_events enable row level security;

create policy profiles_own_select on public.profiles for select to authenticated
  using(id=(select auth.uid()) or (select private.is_platform_admin()));
create policy profiles_own_update on public.profiles for update to authenticated
  using(id=(select auth.uid())) with check(id=(select auth.uid()));
create policy gyms_access on public.gyms for select to authenticated
  using((select private.is_platform_admin()) or (select private.has_gym_role(id,array['member','trainer','owner'])));
create policy gyms_admin_write on public.gyms for all to authenticated
  using((select private.is_platform_admin())) with check((select private.is_platform_admin()));
create policy memberships_access on public.gym_memberships for select to authenticated
  using(user_id=(select auth.uid()) or (select private.is_platform_admin()) or
        (select private.has_gym_role(gym_id,array['owner','trainer'])));
create policy memberships_admin_write on public.gym_memberships for all to authenticated
  using((select private.is_platform_admin())) with check((select private.is_platform_admin()));
create policy assignments_access on public.trainer_assignments for select to authenticated
  using(trainer_id=(select auth.uid()) or member_id=(select auth.uid()) or
        (select private.has_gym_role(gym_id,array['owner'])) or (select private.is_platform_admin()));
create policy assignments_owner_write on public.trainer_assignments for all to authenticated
  using((select private.has_gym_role(gym_id,array['owner'])) or (select private.is_platform_admin()))
  with check((select private.has_gym_role(gym_id,array['owner'])) or (select private.is_platform_admin()));
create policy slots_access on public.gym_slots for select to authenticated
  using((select private.has_gym_role(gym_id,array['member','trainer','owner'])) or (select private.is_platform_admin()));
create policy slots_owner_write on public.gym_slots for all to authenticated
  using((select private.has_gym_role(gym_id,array['owner'])) or (select private.is_platform_admin()))
  with check((select private.has_gym_role(gym_id,array['owner'])) or (select private.is_platform_admin()));
create policy bookings_access on public.slot_bookings for select to authenticated
  using(user_id=(select auth.uid()) or (select private.has_gym_role(gym_id,array['owner'])) or
        (select private.is_platform_admin()));
create policy bookings_member_insert on public.slot_bookings for insert to authenticated
  with check(user_id=(select auth.uid()) and (select private.has_gym_role(gym_id,array['member'])));
create policy bookings_member_cancel on public.slot_bookings for update to authenticated
  using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
create policy plans_access on public.workout_plans for select to authenticated
  using((is_published and (select private.has_gym_role(gym_id,array['member','trainer','owner'])))
        or (select private.has_gym_role(gym_id,array['trainer','owner'])) or (select private.is_platform_admin()));
create policy plans_staff_write on public.workout_plans for all to authenticated
  using((select private.has_gym_role(gym_id,array['trainer','owner'])) or (select private.is_platform_admin()))
  with check((select private.has_gym_role(gym_id,array['trainer','owner'])) or (select private.is_platform_admin()));
create policy sessions_access on public.workout_sessions for select to authenticated
  using(member_id=(select auth.uid()) or (select private.is_platform_admin()) or exists(
    select 1 from public.trainer_assignments a where a.gym_id=workout_sessions.gym_id
      and a.member_id=workout_sessions.member_id and a.trainer_id=(select auth.uid())));
create policy sessions_member_insert on public.workout_sessions for insert to authenticated
  with check(member_id=(select auth.uid()) and (select private.has_gym_role(gym_id,array['member'])));
create policy sessions_member_update on public.workout_sessions for update to authenticated
  using(member_id=(select auth.uid())) with check(member_id=(select auth.uid()));
create policy nutrition_access on public.nutrition_logs for select to authenticated
  using(member_id=(select auth.uid()) or (select private.is_platform_admin()) or exists(
    select 1 from public.trainer_assignments a where a.gym_id=nutrition_logs.gym_id
      and a.member_id=nutrition_logs.member_id and a.trainer_id=(select auth.uid())));
create policy nutrition_member_insert on public.nutrition_logs for insert to authenticated
  with check(member_id=(select auth.uid()) and (select private.has_gym_role(gym_id,array['member'])));
create policy nutrition_member_update on public.nutrition_logs for update to authenticated
  using(member_id=(select auth.uid())) with check(member_id=(select auth.uid()));
create policy nutrition_member_delete on public.nutrition_logs for delete to authenticated
  using(member_id=(select auth.uid()));
create policy levels_read on public.character_levels for select to authenticated using(true);
create policy progress_access on public.member_progress for select to authenticated
  using(member_id=(select auth.uid()) or (select private.is_platform_admin()) or
        (select private.has_gym_role(gym_id,array['owner'])));
create policy score_events_access on public.score_events for select to authenticated
  using(member_id=(select auth.uid()) or (select private.is_platform_admin()));

-- Supabase grants table privileges separately from RLS. Restrict mutation surfaces.
revoke all on all tables in schema public from anon, authenticated;
grant select,update(display_name,avatar_url) on public.profiles to authenticated;
grant select,insert,update,delete on public.gyms to authenticated;
grant select,insert,update,delete on public.gym_memberships to authenticated;
grant select,insert,update,delete on public.trainer_assignments to authenticated;
grant select,insert,update,delete on public.gym_slots to authenticated;
grant select,insert,update on public.slot_bookings to authenticated;
grant select,insert,update,delete on public.workout_plans to authenticated;
grant select,insert,update on public.workout_sessions to authenticated;
grant select,insert,update,delete on public.nutrition_logs to authenticated;
grant select on public.character_levels,public.member_progress,public.score_events,
  public.member_progress_with_rank to authenticated;
grant usage on schema private to authenticated;
grant execute on function private.is_platform_admin(),private.has_gym_role(uuid,text[]) to authenticated;

-- An existing project-level event trigger does not need API execution.
revoke execute on function public.rls_auto_enable() from public,anon,authenticated;
