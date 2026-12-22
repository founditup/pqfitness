-- Keep suspended people visible to their owner and bind a reservation check-in to its gym-local date.
drop policy profiles_gym_staff_read on public.profiles;
create policy profiles_gym_staff_read on public.profiles for select to authenticated
using (
  exists(select 1 from public.gym_memberships m
    where m.user_id=profiles.id and
      ((select private.has_gym_role(m.gym_id,array['owner'])) or
       (m.status='active' and exists(select 1 from public.trainer_assignments a
         where a.gym_id=m.gym_id and a.member_id=profiles.id and a.trainer_id=(select auth.uid())
           and (select private.has_gym_role(a.gym_id,array['trainer']))))))
);

create or replace function private.validate_gym_checkin() returns trigger
language plpgsql security definer set search_path=''
as $$ declare gym_tz text; local_day date;
begin
  if not exists(select 1 from public.gym_memberships m where m.gym_id=new.gym_id and m.user_id=new.member_id and m.role='member' and m.status='active')
    then raise exception 'An active member is required'; end if;
  select timezone into gym_tz from public.gyms where id=new.gym_id;
  local_day:=(now() at time zone gym_tz)::date;
  if new.booking_id is not null and not exists(
    select 1 from public.slot_bookings b join public.gym_slots s on s.id=b.slot_id
    where b.id=new.booking_id and b.gym_id=new.gym_id and b.user_id=new.member_id and b.status='confirmed'
      and (s.starts_at at time zone gym_tz)::date=local_day
  ) then raise exception 'A confirmed booking for today is required'; end if;
  new.checked_in_at:=now();new.checked_in_on:=local_day;new.checked_in_by:=auth.uid();
  return new;
end $$;
