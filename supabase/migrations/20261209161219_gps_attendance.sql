create table public.gym_locations(gym_id uuid primary key references public.gyms(id), latitude double precision not null check(latitude between -90 and 90), longitude double precision not null check(longitude between -180 and 180), updated_at timestamptz not null default now());
alter table public.gym_locations enable row level security;
create policy location_read on public.gym_locations for select to authenticated using(private.has_gym_role(gym_id,array['member','trainer','owner']));
create policy location_owner_insert on public.gym_locations for insert to authenticated with check(private.has_gym_role(gym_id,array['owner']));
create policy location_owner_update on public.gym_locations for update to authenticated using(private.has_gym_role(gym_id,array['owner'])) with check(private.has_gym_role(gym_id,array['owner']));
grant select,insert,update on public.gym_locations to authenticated;
alter table public.gym_checkins add column checked_out_at timestamptz, add column checkout_reason text check(checkout_reason in ('manual','geofence_exit','timeout'));
create function private.gps_distance(a double precision,b double precision,c double precision,d double precision) returns double precision language sql immutable set search_path='' as $$select 6371000 * 2 * asin(sqrt(least(1,power(sin(radians(c-a)/2),2)+cos(radians(a))*cos(radians(c))*power(sin(radians(d-b)/2),2))))$$;
revoke all on function private.gps_distance(double precision,double precision,double precision,double precision) from public,anon;
create function public.gps_check_in(p_gym_id uuid,p_latitude double precision,p_longitude double precision,p_accuracy double precision,p_observed_at timestamptz) returns uuid language plpgsql security definer set search_path='' as $$
declare g public.gym_locations%rowtype; result uuid;
begin
 if auth.uid() is null or not private.has_gym_role(p_gym_id,array['member']) then raise exception 'Active gym membership required'; end if;
 if p_latitude is null or p_longitude is null or p_accuracy is null or p_observed_at is null or not(p_latitude between -90 and 90) or not(p_longitude between -180 and 180) or not(p_accuracy between 0 and 25) or p_observed_at < now()-interval '60 seconds' or p_observed_at > now()+interval '10 seconds' then raise exception 'Fresh precise location required'; end if;
 select * into g from public.gym_locations where gym_id=p_gym_id;
 if not found then raise exception 'Gym location not configured'; end if;
 if private.gps_distance(g.latitude,g.longitude,p_latitude,p_longitude)>50 then raise exception 'Check in within 50 meters of the gym'; end if;
 insert into public.gym_checkins(gym_id,member_id) values(p_gym_id,auth.uid()) on conflict(gym_id,member_id,checked_in_on) do nothing returning id into result;
 if result is null then select id into result from public.gym_checkins where gym_id=p_gym_id and member_id=auth.uid() and checked_in_on=(now() at time zone (select timezone from public.gyms where id=p_gym_id))::date; end if;
 return result;
end $$;
revoke all on function public.gps_check_in(uuid,double precision,double precision,double precision,timestamptz) from public,anon;
grant execute on function public.gps_check_in(uuid,double precision,double precision,double precision,timestamptz) to authenticated;
create function public.gps_check_out(p_checkin_id uuid,p_reason text default 'manual') returns boolean language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or p_reason not in ('manual','geofence_exit') then raise exception 'Invalid checkout'; end if;
 update public.gym_checkins set checked_out_at=least(now(),checked_in_at+interval '2 hours'),checkout_reason=case when now()>=checked_in_at+interval '2 hours' then 'timeout' else p_reason end where id=p_checkin_id and member_id=auth.uid() and checked_out_at is null;
 return found;
end $$;
revoke all on function public.gps_check_out(uuid,text) from public,anon;
grant execute on function public.gps_check_out(uuid,text) to authenticated;
create function private.expire_gym_checkins() returns void language sql security definer set search_path='' as $$update public.gym_checkins set checked_out_at=checked_in_at+interval '2 hours',checkout_reason='timeout' where checked_out_at is null and checked_in_at<=now()-interval '2 hours'$$;
revoke all on function private.expire_gym_checkins() from public,anon,authenticated;
select cron.schedule('pq-fit-checkout-timeout','* * * * *','select private.expire_gym_checkins()');
