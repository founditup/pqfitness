-- Trainer setup and local-day availability. Existing weekly templates remain the source of bookable sessions.
create table public.trainer_availability_profiles (
 gym_id uuid not null references public.gyms(id) on delete cascade,
 trainer_id uuid not null references auth.users(id) on delete cascade,
 onboarded_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 primary key(gym_id,trainer_id)
);
alter table public.trainer_availability_profiles enable row level security;
create policy trainer_availability_profile_read on public.trainer_availability_profiles for select to authenticated
 using (trainer_id=(select auth.uid()) or (select private.has_gym_role(gym_id,array['owner'])) or (select private.is_platform_admin()));
revoke all on public.trainer_availability_profiles from anon,authenticated;
grant select on public.trainer_availability_profiles to authenticated;

create table public.trainer_day_status (
 gym_id uuid not null references public.gyms(id) on delete cascade,
 trainer_id uuid not null references auth.users(id) on delete cascade,
 local_date date not null,
 is_active boolean not null,
 updated_at timestamptz not null default now(),
 primary key(gym_id,trainer_id,local_date)
);
alter table public.trainer_day_status enable row level security;
create policy trainer_day_status_read on public.trainer_day_status for select to authenticated
 using (trainer_id=(select auth.uid()) or (select private.has_gym_role(gym_id,array['owner'])) or (select private.is_platform_admin()));
revoke all on public.trainer_day_status from anon,authenticated;
grant select on public.trainer_day_status to authenticated;

create function public.complete_trainer_availability_onboarding(p_gym_id uuid,p_slots jsonb,p_active_today boolean)
returns integer language plpgsql security definer set search_path=public,pg_temp
as $$
declare me uuid:=(select auth.uid()); item jsonb; wd integer; start_time time; end_time time; cap integer; gym_tz text; result integer;
begin
 if me is null or not private.has_gym_role(p_gym_id,array['trainer']) then raise exception 'Trainer access required'; end if;
 if coalesce(jsonb_typeof(p_slots),'null')<>'array' then raise exception 'Choose weekly sessions'; end if;
 if jsonb_array_length(p_slots)<1 or jsonb_array_length(p_slots)>28 then
  raise exception 'Choose between 1 and 28 weekly sessions'; end if;
 if exists(select 1 from public.trainer_availability_profiles where gym_id=p_gym_id and trainer_id=me) then
  raise exception 'Availability setup already completed'; end if;
 select timezone into gym_tz from public.gyms where id=p_gym_id;
 if gym_tz is null then raise exception 'Gym not found'; end if;
 for item in select value from jsonb_array_elements(p_slots) loop
  if (item->>'weekday') !~ '^[0-6]$' or (item->>'start') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
    or (item->>'end') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
    or (item->>'capacity') !~ '^([1-9]|1[0-9]|2[0-5])$' then raise exception 'Invalid weekly session'; end if;
  wd:=(item->>'weekday')::integer; start_time:=(item->>'start')::time;
  end_time:=(item->>'end')::time; cap:=(item->>'capacity')::integer;
  if end_time<=start_time then raise exception 'Session end must follow start'; end if;
  insert into public.trainer_weekly_slots(gym_id,trainer_id,weekday,starts_local,ends_local,capacity,kind)
   values(p_gym_id,me,wd,start_time,end_time,cap,'open');
 end loop;
 insert into public.trainer_availability_profiles(gym_id,trainer_id) values(p_gym_id,me);
 insert into public.trainer_day_status(gym_id,trainer_id,local_date,is_active)
  values(p_gym_id,me,(now() at time zone gym_tz)::date,coalesce(p_active_today,false));
 result:=public.publish_trainer_weekly_slots(p_gym_id,me,28);
 return result;
end $$;
revoke all on function public.complete_trainer_availability_onboarding(uuid,jsonb,boolean) from public,anon,authenticated;
grant execute on function public.complete_trainer_availability_onboarding(uuid,jsonb,boolean) to authenticated;

create function public.set_trainer_day_active(p_gym_id uuid,p_active boolean)
returns date language plpgsql security definer set search_path=public,pg_temp
as $$ declare me uuid:=(select auth.uid()); gym_tz text; gym_day date;
begin
 if me is null or not private.has_gym_role(p_gym_id,array['trainer']) then raise exception 'Trainer access required'; end if;
 select timezone into gym_tz from public.gyms where id=p_gym_id;
 if gym_tz is null then raise exception 'Gym not found'; end if;
 gym_day:=(now() at time zone gym_tz)::date;
 insert into public.trainer_day_status(gym_id,trainer_id,local_date,is_active)
 values(p_gym_id,me,gym_day,p_active)
 on conflict(gym_id,trainer_id,local_date) do update set is_active=excluded.is_active,updated_at=now();
 return gym_day;
end $$;
revoke all on function public.set_trainer_day_active(uuid,boolean) from public,anon,authenticated;
grant execute on function public.set_trainer_day_active(uuid,boolean) to authenticated;

create function public.get_trainer_today_status(p_gym_id uuid)
returns boolean language plpgsql stable security definer set search_path=''
as $$ declare me uuid:=(select auth.uid()); gym_tz text; result boolean;
begin
 if me is null or not private.has_gym_role(p_gym_id,array['trainer']) then raise exception 'Trainer access required'; end if;
 select timezone into gym_tz from public.gyms where id=p_gym_id;
 if gym_tz is null then raise exception 'Gym not found'; end if;
 select is_active into result from public.trainer_day_status
  where gym_id=p_gym_id and trainer_id=me and local_date=(now() at time zone gym_tz)::date;
 return coalesce(result,true);
end $$;
revoke all on function public.get_trainer_today_status(uuid) from public,anon,authenticated;
grant execute on function public.get_trainer_today_status(uuid) to authenticated;

-- A day-off blocks new bookings, while preserving existing bookings for staff resolution.
create function private.guard_trainer_day_booking() returns trigger
language plpgsql security definer set search_path=''
as $$ declare slot_row record; gym_tz text;
begin
 select s.gym_id,s.trainer_id,s.starts_at,g.timezone into slot_row
 from public.gym_slots s join public.gyms g on g.id=s.gym_id where s.id=new.slot_id;
 if slot_row.trainer_id is not null and exists (
  select 1 from public.trainer_day_status d where d.gym_id=slot_row.gym_id and d.trainer_id=slot_row.trainer_id
   and d.local_date=(slot_row.starts_at at time zone slot_row.timezone)::date and not d.is_active
 ) then raise exception 'Trainer is unavailable for this session'; end if;
 return new;
end $$;
revoke all on function private.guard_trainer_day_booking() from public,anon,authenticated;
create trigger guard_trainer_day_booking before insert on public.slot_bookings
 for each row execute function private.guard_trainer_day_booking();

create or replace function private.get_slot_availability_impl(p_gym_id uuid)
returns table(slot_id uuid,confirmed_count bigint,capacity integer,available integer)
language plpgsql stable security definer set search_path=''
as $$ begin
 if not (private.has_gym_role(p_gym_id,array['member','trainer','owner']) or private.is_platform_admin()) then
  raise exception 'Gym access required'; end if;
 return query select s.id,count(b.id)::bigint,s.capacity,
  case when s.status<>'open' or exists(
    select 1 from public.trainer_day_status d join public.gyms g on g.id=d.gym_id
    where d.gym_id=s.gym_id and d.trainer_id=s.trainer_id
      and d.local_date=(s.starts_at at time zone g.timezone)::date and not d.is_active)
   then 0 else greatest(s.capacity-count(b.id)::integer,0) end
 from public.gym_slots s left join public.slot_bookings b on b.slot_id=s.id and b.status='confirmed'
 where s.gym_id=p_gym_id and s.starts_at>=now()
 group by s.id,s.capacity,s.status,s.gym_id,s.trainer_id,s.starts_at;
end $$;
