-- Aggregate occupancy without exposing other members' booking identities.
create function private.get_slot_availability_impl(p_gym_id uuid)
returns table(slot_id uuid,confirmed_count bigint,capacity integer,available integer)
language plpgsql stable security definer set search_path=''
as $$ begin
  if not (private.has_gym_role(p_gym_id,array['member','trainer','owner'])
      or private.is_platform_admin()) then
    raise exception 'Gym access required';
  end if;
  return query
  select s.id,count(b.id)::bigint,s.capacity,
    greatest(s.capacity-count(b.id)::integer,0)
  from public.gym_slots s
  left join public.slot_bookings b on b.slot_id=s.id and b.status='confirmed'
  where s.gym_id=p_gym_id and s.starts_at>=now()
  group by s.id,s.capacity;
end $$;
revoke all on function private.get_slot_availability_impl(uuid) from public,anon,authenticated;
grant execute on function private.get_slot_availability_impl(uuid) to authenticated;
create function public.get_slot_availability(p_gym_id uuid)
returns table(slot_id uuid,confirmed_count bigint,capacity integer,available integer)
language sql stable security invoker set search_path=''
as $$ select * from private.get_slot_availability_impl($1) $$;
revoke all on function public.get_slot_availability(uuid) from public,anon,authenticated;
grant execute on function public.get_slot_availability(uuid) to authenticated;
