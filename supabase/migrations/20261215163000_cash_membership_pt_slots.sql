-- Cash renewals are owner attested transactions, never provider payments.
create table public.cash_membership_receipts (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null,
  gym_id uuid not null references public.gyms(id) on delete cascade,
  member_id uuid not null references auth.users(id),
  plan_version_id uuid not null references public.membership_plan_versions(id),
  amount_minor bigint not null check (amount_minor > 0),
  receipt_number text not null check (length(receipt_number) between 3 and 80),
  entitlement_id uuid references public.member_entitlements(id),
  recorded_by uuid not null references auth.users(id),
  recorded_at timestamptz not null default now(),
  unique (gym_id, request_id),
  unique (gym_id, receipt_number)
);
create index cash_membership_receipts_gym_date_idx on public.cash_membership_receipts(gym_id, recorded_at desc);
alter table public.cash_membership_receipts enable row level security;
create policy cash_receipts_owner_read on public.cash_membership_receipts for select to authenticated
 using ((select private.has_gym_role(gym_id,array['owner'])));
create policy cash_receipts_member_read on public.cash_membership_receipts for select to authenticated
 using (member_id=(select auth.uid()));
revoke all on public.cash_membership_receipts from anon,authenticated;
grant select on public.cash_membership_receipts to authenticated;

create or replace function public.record_cash_membership(
 p_gym_id uuid, p_member_id uuid, p_plan_version_id uuid,
 p_receipt_number text, p_request_id uuid
) returns uuid
language plpgsql security definer set search_path=public,pg_temp
as $$
declare
 v_existing uuid; v_version public.membership_plan_versions%rowtype;
 v_plan_name text; v_record_id uuid; v_email text; v_name text;
 v_start date; v_expiry date; v_receipt_id uuid;
begin
 if (select auth.uid()) is null or not private.has_gym_role(p_gym_id,array['owner']) then
   raise exception 'Owner access required';
 end if;
 if p_request_id is null or p_receipt_number is null or p_receipt_number !~ '^[A-Za-z0-9][A-Za-z0-9 /_.-]{2,79}$' then
   raise exception 'Valid cash receipt number and request are required';
 end if;
 select id into v_existing from public.cash_membership_receipts
  where gym_id=p_gym_id and request_id=p_request_id;
 if found then return v_existing; end if;
 -- Serialize renewals for one member; a repeated tap uses the same request id.
 perform 1 from public.gym_memberships where gym_id=p_gym_id and user_id=p_member_id
  and role='member' and status='active' for update;
 if not found then raise exception 'Active member required'; end if;
 select id into v_existing from public.cash_membership_receipts
  where gym_id=p_gym_id and request_id=p_request_id;
 if found then return v_existing; end if;
 select * into v_version from public.membership_plan_versions
  where id=p_plan_version_id and gym_id=p_gym_id and price_minor>0;
 if not found then raise exception 'Valid paid plan version required'; end if;
 select name into v_plan_name from public.membership_plans
  where id=v_version.plan_id and gym_id=p_gym_id and status='published'
   and current_version_id=v_version.id;
 if v_plan_name is null then raise exception 'Published current plan required'; end if;
 select id into v_record_id from public.gym_member_records
  where gym_id=p_gym_id and claim_user_id=p_member_id;
 if v_record_id is null then
   select email,coalesce(nullif(trim(raw_user_meta_data->>'full_name'),''),
    nullif(trim(raw_user_meta_data->>'display_name'),''),'PQ FIT Member')
    into v_email,v_name from auth.users where id=p_member_id;
   insert into public.gym_member_records(gym_id,full_name,email,claim_user_id,claim_status,source)
    values(p_gym_id,left(v_name,160),v_email,p_member_id,'claimed','manual')
    returning id into v_record_id;
 end if;
 select greatest(current_date,coalesce(max(expiry_date)+1,current_date)) into v_start
  from public.member_entitlements where gym_id=p_gym_id and gym_member_id=v_record_id
   and status in ('active','scheduled') and expiry_date>=current_date;
 v_expiry:=case v_version.duration_unit
  when 'days' then v_start+v_version.duration_value-1
  when 'months' then (v_start+make_interval(months=>v_version.duration_value))::date-1
  when 'years' then (v_start+make_interval(years=>v_version.duration_value))::date-1 end;
 if v_expiry is null then raise exception 'Invalid duration'; end if;
 v_receipt_id:=gen_random_uuid();
 insert into public.cash_membership_receipts(id,request_id,gym_id,member_id,plan_version_id,
  amount_minor,receipt_number,recorded_by)
  values(v_receipt_id,p_request_id,p_gym_id,p_member_id,p_plan_version_id,
   v_version.price_minor,trim(p_receipt_number),(select auth.uid()));
 insert into public.membership_payments(gym_id,member_id,external_reference,amount_minor,currency,status,paid_at)
  values(p_gym_id,p_member_id,'cash:'||v_receipt_id::text,v_version.price_minor,'INR','paid',now());
 insert into public.member_entitlements(gym_id,gym_member_id,plan_version_id,plan_name_snapshot,
  start_date,expiry_date,status,source,amount_paid_minor,payment_status,source_reference,created_by)
  values(p_gym_id,v_record_id,v_version.id,v_plan_name,v_start,v_expiry,
   case when v_start>current_date then 'scheduled' else 'active' end,
   'external',v_version.price_minor,'paid','cash:'||v_receipt_id::text,(select auth.uid()))
  returning id into v_existing;
 update public.cash_membership_receipts set entitlement_id=v_existing where id=v_receipt_id;
 return v_receipt_id;
end $$;
revoke all on function public.record_cash_membership(uuid,uuid,uuid,text,uuid) from public,anon,authenticated;
grant execute on function public.record_cash_membership(uuid,uuid,uuid,text,uuid) to authenticated;

-- Trainer-controlled recurring weekly capacity and fixed personal-training sessions.
create table public.trainer_weekly_slots (
 id uuid primary key default gen_random_uuid(),
 gym_id uuid not null references public.gyms(id) on delete cascade,
 trainer_id uuid not null references auth.users(id),
 weekday smallint not null check(weekday between 0 and 6),
 starts_local time not null,
 ends_local time not null,
 capacity smallint not null check(capacity between 1 and 25),
 kind text not null check(kind in ('open','pt')),
 pt_member_id uuid references auth.users(id),
 active boolean not null default true,
 created_at timestamptz not null default now(),
 check(ends_local>starts_local),
 check((kind='pt' and capacity=1 and pt_member_id is not null) or (kind='open' and pt_member_id is null)),
 unique(gym_id,trainer_id,weekday,starts_local,ends_local)
);
create index trainer_weekly_slots_gym_day_idx on public.trainer_weekly_slots(gym_id,weekday) where active;
alter table public.trainer_weekly_slots enable row level security;
create policy trainer_weekly_slots_read on public.trainer_weekly_slots for select to authenticated
 using ((select private.has_gym_role(gym_id,array['owner','trainer'])) or
  (kind='open' and (select private.has_gym_role(gym_id,array['member']))) or
  pt_member_id=(select auth.uid()));
create policy trainer_weekly_slots_insert on public.trainer_weekly_slots for insert to authenticated
 with check(trainer_id=(select auth.uid()) and (select private.has_gym_role(gym_id,array['trainer'])));
create policy trainer_weekly_slots_update on public.trainer_weekly_slots for update to authenticated
 using(trainer_id=(select auth.uid()) and (select private.has_gym_role(gym_id,array['trainer'])))
 with check(trainer_id=(select auth.uid()) and (select private.has_gym_role(gym_id,array['trainer'])));
revoke all on public.trainer_weekly_slots from anon,authenticated;
grant select,insert(gym_id,trainer_id,weekday,starts_local,ends_local,capacity,kind,pt_member_id),update(active,capacity) on public.trainer_weekly_slots to authenticated;

create or replace function private.guard_trainer_weekly_slot() returns trigger
language plpgsql security definer set search_path=public,pg_temp
as $$
begin
 perform pg_advisory_xact_lock(hashtextextended(new.gym_id::text||':'||new.trainer_id::text||':'||new.weekday::text,0));
 if new.kind='pt' and not exists(
  select 1 from public.trainer_assignments where gym_id=new.gym_id
   and trainer_id=new.trainer_id and member_id=new.pt_member_id
 ) then raise exception 'PT client must be assigned to this trainer'; end if;
 if tg_op='UPDATE' and (new.gym_id,new.trainer_id,new.weekday,new.starts_local,new.ends_local,new.kind,new.pt_member_id)
    is distinct from (old.gym_id,old.trainer_id,old.weekday,old.starts_local,old.ends_local,old.kind,old.pt_member_id)
 then raise exception 'Create a new weekly slot to change its schedule'; end if;
 if new.active and exists(select 1 from public.trainer_weekly_slots x
  where x.gym_id=new.gym_id and x.trainer_id=new.trainer_id and x.weekday=new.weekday
   and x.id<>new.id and x.active and x.starts_local<new.ends_local
   and x.ends_local>new.starts_local) then raise exception 'Trainer already has an overlapping slot'; end if;
 return new;
end $$;
revoke all on function private.guard_trainer_weekly_slot() from public,anon,authenticated;
create trigger guard_trainer_weekly_slot before insert or update on public.trainer_weekly_slots
 for each row execute function private.guard_trainer_weekly_slot();

create or replace function private.cancel_inactive_trainer_slots() returns trigger
language plpgsql security definer set search_path=public,pg_temp
as $$
begin
 if old.active and not new.active then
  update public.slot_bookings set status='cancelled'
   where slot_id in (select id from public.gym_slots
    where trainer_weekly_slot_id=new.id and starts_at>now()) and status='confirmed';
  update public.gym_slots set status='cancelled'
   where trainer_weekly_slot_id=new.id and starts_at>now();
 end if;
 return new;
end $$;
revoke all on function private.cancel_inactive_trainer_slots() from public,anon,authenticated;
create trigger cancel_inactive_trainer_slots after update of active on public.trainer_weekly_slots
 for each row execute function private.cancel_inactive_trainer_slots();

alter table public.gym_slots add column trainer_id uuid references auth.users(id);
alter table public.gym_slots add column trainer_weekly_slot_id uuid references public.trainer_weekly_slots(id);
alter table public.gym_slots add column pt_member_id uuid references auth.users(id);
create unique index gym_slots_weekly_instance_idx on public.gym_slots(trainer_weekly_slot_id,starts_at)
 where trainer_weekly_slot_id is not null;
drop policy slots_access on public.gym_slots;
create policy slots_access on public.gym_slots for select to authenticated using(
 (pt_member_id is null and (select private.has_gym_role(gym_id,array['member','trainer','owner'])))
 or pt_member_id=(select auth.uid())
 or (select private.has_gym_role(gym_id,array['owner']))
 or trainer_id=(select auth.uid())
 or (select private.is_platform_admin()));

create or replace function private.guard_pt_booking() returns trigger
language plpgsql security definer set search_path=public,pg_temp
as $$ declare expected_member uuid;
begin
 if tg_op='INSERT' then
  select pt_member_id into expected_member from public.gym_slots where id=new.slot_id;
  if expected_member is not null and new.user_id<>expected_member then
   raise exception 'This PT session is reserved for another member';
  end if;
 end if;
 return new;
end $$;
revoke all on function private.guard_pt_booking() from public,anon,authenticated;
create trigger guard_pt_booking before insert on public.slot_bookings
 for each row execute function private.guard_pt_booking();

create or replace function public.publish_trainer_weekly_slots(p_gym_id uuid,p_trainer_id uuid,p_days integer default 28)
returns integer language plpgsql security definer set search_path=public,pg_temp
as $$ declare gym_tz text; gym_day date; item record; slot_id uuid; n integer:=0;
begin
 if (select auth.uid()) is null or p_trainer_id<>(select auth.uid()) or
  not private.has_gym_role(p_gym_id,array['trainer']) then raise exception 'Trainer access required'; end if;
 if p_days<1 or p_days>42 then raise exception 'Publish between 1 and 42 days'; end if;
 select timezone into gym_tz from public.gyms where id=p_gym_id;
 if gym_tz is null then raise exception 'Gym not found'; end if;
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
revoke all on function public.publish_trainer_weekly_slots(uuid,uuid,integer) from public,anon,authenticated;
grant execute on function public.publish_trainer_weekly_slots(uuid,uuid,integer) to authenticated;
