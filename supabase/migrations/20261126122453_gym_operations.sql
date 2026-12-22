-- Live gym operations: scoped people management, attendance and coaching notes.
create policy profiles_gym_staff_read on public.profiles for select to authenticated
using (
  exists(select 1 from public.gym_memberships m
    where m.user_id=profiles.id and m.status='active' and
      ((select private.has_gym_role(m.gym_id,array['owner'])) or
       exists(select 1 from public.trainer_assignments a
         where a.gym_id=m.gym_id and a.member_id=profiles.id and a.trainer_id=(select auth.uid())
           and (select private.has_gym_role(a.gym_id,array['trainer'])))))
);

-- Owners may suspend and restore members or trainers. Role and identity stay immutable.
revoke update on public.gym_memberships from authenticated;
grant update(status) on public.gym_memberships to authenticated;
create policy memberships_owner_status on public.gym_memberships for update to authenticated
using(role in ('member','trainer') and (select private.has_gym_role(gym_id,array['owner'])))
with check(role in ('member','trainer') and (select private.has_gym_role(gym_id,array['owner'])));

create table public.gym_checkins (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references public.gyms(id) on delete cascade,
  member_id uuid not null references auth.users(id) on delete cascade,
  booking_id uuid references public.slot_bookings(id) on delete set null,
  checked_in_by uuid not null references auth.users(id),
  checked_in_at timestamptz not null default now(),
  checked_in_on date not null,
  unique(gym_id,member_id,checked_in_on),
  foreign key(gym_id,member_id) references public.gym_memberships(gym_id,user_id)
);
create index gym_checkins_gym_day_idx on public.gym_checkins(gym_id,checked_in_on desc);
alter table public.gym_checkins enable row level security;
create policy gym_checkins_read on public.gym_checkins for select to authenticated
using(member_id=(select auth.uid()) or (select private.has_gym_role(gym_id,array['owner','trainer'])) or (select private.is_platform_admin()));
create policy gym_checkins_staff_insert on public.gym_checkins for insert to authenticated
with check((select private.has_gym_role(gym_id,array['owner','trainer'])) and checked_in_by=(select auth.uid()));
revoke all on public.gym_checkins from anon,authenticated;
grant select,insert(gym_id,member_id,booking_id) on public.gym_checkins to authenticated;

create function private.validate_gym_checkin() returns trigger
language plpgsql security definer set search_path=''
as $$ declare gym_tz text;
begin
  if not exists(select 1 from public.gym_memberships m where m.gym_id=new.gym_id and m.user_id=new.member_id and m.role='member' and m.status='active')
    then raise exception 'An active member is required'; end if;
  if new.booking_id is not null and not exists(select 1 from public.slot_bookings b where b.id=new.booking_id and b.gym_id=new.gym_id and b.user_id=new.member_id and b.status='confirmed')
    then raise exception 'Booking does not belong to this member'; end if;
  select timezone into gym_tz from public.gyms where id=new.gym_id;
  new.checked_in_at:=now();new.checked_in_on:=(now() at time zone gym_tz)::date;new.checked_in_by:=auth.uid();
  return new;
end $$;
revoke all on function private.validate_gym_checkin() from public,anon,authenticated;
create trigger validate_gym_checkin before insert on public.gym_checkins
for each row execute function private.validate_gym_checkin();

create function private.award_gym_checkin() returns trigger
language plpgsql security definer set search_path=''
as $$ begin
  insert into public.score_events(gym_id,member_id,source,points,idempotency_key,metadata)
  values(new.gym_id,new.member_id,'attendance',25,
    'attendance:'||new.gym_id||':'||new.member_id||':'||new.checked_in_on,
    jsonb_build_object('checkin_id',new.id,'booking_id',new.booking_id))
  on conflict(idempotency_key) do nothing;
  return new;
end $$;
revoke all on function private.award_gym_checkin() from public,anon,authenticated;
create trigger award_gym_checkin after insert on public.gym_checkins
for each row execute function private.award_gym_checkin();

create table public.trainer_notes (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references public.gyms(id) on delete cascade,
  trainer_id uuid not null references auth.users(id) on delete cascade,
  member_id uuid not null references auth.users(id) on delete cascade,
  note text not null check(char_length(note) between 1 and 1000),
  created_at timestamptz not null default now(),
  foreign key(gym_id,trainer_id) references public.gym_memberships(gym_id,user_id),
  foreign key(gym_id,member_id) references public.gym_memberships(gym_id,user_id)
);
create index trainer_notes_client_idx on public.trainer_notes(gym_id,member_id,created_at desc);
alter table public.trainer_notes enable row level security;
create policy trainer_notes_staff_read on public.trainer_notes for select to authenticated
using((trainer_id=(select auth.uid()) and (select private.has_gym_role(gym_id,array['trainer']))) or (select private.has_gym_role(gym_id,array['owner'])));
create policy trainer_notes_assigned_insert on public.trainer_notes for insert to authenticated
with check(trainer_id=(select auth.uid()) and (select private.has_gym_role(gym_id,array['trainer'])) and exists(
  select 1 from public.trainer_assignments a where a.gym_id=trainer_notes.gym_id and a.trainer_id=trainer_notes.trainer_id and a.member_id=trainer_notes.member_id));
revoke all on public.trainer_notes from anon,authenticated;
grant select,insert(gym_id,trainer_id,member_id,note) on public.trainer_notes to authenticated;

create function public.get_gym_owner_summary(p_gym_id uuid)
returns table(active_members bigint,active_trainers bigint,reservations_today bigint,checkins_today bigint,paid_minor numeric,pending_minor numeric,refunded_minor numeric)
language plpgsql stable security invoker set search_path=''
as $$ declare gym_tz text; local_day date;
begin
  if not private.has_gym_role(p_gym_id,array['owner']) then raise exception 'Owner access required'; end if;
  select timezone into gym_tz from public.gyms where id=p_gym_id;
  if gym_tz is null then raise exception 'Gym not found'; end if;
  local_day:=(now() at time zone gym_tz)::date;
  return query select
    (select count(*) from public.gym_memberships m where m.gym_id=p_gym_id and m.role='member' and m.status='active'),
    (select count(*) from public.gym_memberships m where m.gym_id=p_gym_id and m.role='trainer' and m.status='active'),
    (select count(*) from public.slot_bookings b join public.gym_slots s on s.id=b.slot_id where b.gym_id=p_gym_id and b.status='confirmed' and (s.starts_at at time zone gym_tz)::date=local_day),
    (select count(*) from public.gym_checkins c where c.gym_id=p_gym_id and c.checked_in_on=local_day),
    (select coalesce(sum(p.amount_minor),0) from public.membership_payments p where p.gym_id=p_gym_id and p.status='paid'),
    (select coalesce(sum(p.amount_minor),0) from public.membership_payments p where p.gym_id=p_gym_id and p.status='pending'),
    (select coalesce(sum(p.amount_minor),0) from public.membership_payments p where p.gym_id=p_gym_id and p.status='refunded');
end $$;
revoke all on function public.get_gym_owner_summary(uuid) from public,anon,authenticated;
grant execute on function public.get_gym_owner_summary(uuid) to authenticated;
