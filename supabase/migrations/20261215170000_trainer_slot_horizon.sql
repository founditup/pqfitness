-- Keep the rolling PT and trainer capacity calendar 28 days ahead.
create or replace function private.publish_trainer_weekly_slots_impl(
 p_gym_id uuid,p_trainer_id uuid,p_days integer
) returns integer language plpgsql security definer set search_path=public,pg_temp
as $$ declare gym_tz text; gym_day date; item record; slot_id uuid; n integer:=0;
begin
 if p_days<1 or p_days>42 then raise exception 'Publish between 1 and 42 days'; end if;
 if not exists(select 1 from public.gym_memberships
  where gym_id=p_gym_id and user_id=p_trainer_id and role='trainer' and status='active')
 then return 0; end if;
 select timezone into gym_tz from public.gyms where id=p_gym_id;
 if gym_tz is null then return 0; end if;
 gym_day:=(now() at time zone gym_tz)::date;
 for item in select w.*,d.day::date as occurrence_day
   from public.trainer_weekly_slots w
   cross join lateral generate_series(gym_day,gym_day+p_days-1,interval '1 day') d(day)
   where w.gym_id=p_gym_id and w.trainer_id=p_trainer_id and w.active
    and w.weekday=extract(dow from d.day)::integer
 loop
  if ((item.occurrence_day+item.starts_local) at time zone gym_tz)<=now() then continue; end if;
  slot_id:=null;
  insert into public.gym_slots(gym_id,starts_at,ends_at,capacity,status,
   trainer_id,trainer_weekly_slot_id,pt_member_id)
   values(p_gym_id,(item.occurrence_day+item.starts_local) at time zone gym_tz,
    (item.occurrence_day+item.ends_local) at time zone gym_tz,item.capacity,
    'open',p_trainer_id,item.id,item.pt_member_id)
   on conflict (gym_id,starts_at,ends_at) do nothing returning id into slot_id;
  if slot_id is not null then
   n:=n+1;
   if item.kind='pt' then
    insert into public.slot_bookings(slot_id,gym_id,user_id,status)
     values(slot_id,p_gym_id,item.pt_member_id,'confirmed')
     on conflict(slot_id,user_id) do nothing;
   end if;
  end if;
 end loop;
 return n;
end $$;
revoke all on function private.publish_trainer_weekly_slots_impl(uuid,uuid,integer)
 from public,anon,authenticated;

create or replace function public.publish_trainer_weekly_slots(
 p_gym_id uuid,p_trainer_id uuid,p_days integer default 28
) returns integer language plpgsql security definer set search_path=public,pg_temp
as $$
begin
 if (select auth.uid()) is null or p_trainer_id<>(select auth.uid()) or
  not private.has_gym_role(p_gym_id,array['trainer']) then
  raise exception 'Trainer access required';
 end if;
 return private.publish_trainer_weekly_slots_impl(p_gym_id,p_trainer_id,p_days);
end $$;
revoke all on function public.publish_trainer_weekly_slots(uuid,uuid,integer)
 from public,anon,authenticated;
grant execute on function public.publish_trainer_weekly_slots(uuid,uuid,integer) to authenticated;

create or replace function private.refresh_trainer_slot_horizon() returns integer
language plpgsql security definer set search_path=public,pg_temp
as $$ declare item record; total integer:=0;
begin
 for item in select distinct w.gym_id,w.trainer_id from public.trainer_weekly_slots w
  where w.active loop
  total:=total+private.publish_trainer_weekly_slots_impl(item.gym_id,item.trainer_id,28);
 end loop;
 return total;
end $$;
revoke all on function private.refresh_trainer_slot_horizon() from public,anon,authenticated;

select cron.schedule('pq-fit-trainer-slots-daily','10 0 * * *',
 'select private.refresh_trainer_slot_horizon();');
