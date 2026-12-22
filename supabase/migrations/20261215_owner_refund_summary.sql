create or replace function public.get_gym_owner_summary(p_gym_id uuid)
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
    (select coalesce(sum(case when p.status='refunded' and p.refunded_minor=0 then 0 else p.amount_minor-p.refunded_minor end),0) from public.membership_payments p where p.gym_id=p_gym_id and p.status in ('paid','refunded')),
    (select coalesce(sum(p.amount_minor),0) from public.membership_payments p where p.gym_id=p_gym_id and p.status='pending'),
    (select coalesce(sum(case when p.status='refunded' and p.refunded_minor=0 then p.amount_minor else p.refunded_minor end),0) from public.membership_payments p where p.gym_id=p_gym_id and p.status in ('paid','refunded'));
end $$;
revoke all on function public.get_gym_owner_summary(uuid) from public,anon,authenticated;
grant execute on function public.get_gym_owner_summary(uuid) to authenticated;
