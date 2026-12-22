-- Gym-owned commercial plans and reviewed legacy membership import.
-- No client action in this migration can create a provider-captured payment.
create table public.membership_plans (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references public.gyms(id) on delete cascade,
  name text not null check(length(trim(name)) between 2 and 120),
  description text,
  status text not null default 'draft' check(status in ('draft','published','paused','archived')),
  current_version_id uuid,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index membership_plans_gym_status_idx on public.membership_plans(gym_id,status,name);
create table public.membership_plan_versions (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references public.gyms(id) on delete cascade,
  plan_id uuid not null references public.membership_plans(id) on delete cascade,
  version_no integer not null check(version_no>0),
  price_minor bigint not null check(price_minor>=0),
  currency text not null default 'INR' check(currency='INR'),
  duration_value integer not null check(duration_value between 1 and 1200),
  duration_unit text not null check(duration_unit in ('days','months','years')),
  benefits text[] not null default '{}',
  branch_scope text not null default 'all',
  sale_start date,
  sale_end date,
  renewal_allowed boolean not null default true,
  terms_version text not null default 'v1',
  terms_summary text,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  unique(plan_id,version_no),
  check(sale_end is null or sale_start is null or sale_end>=sale_start)
);
alter table public.membership_plans add constraint membership_plans_current_version_fk
  foreign key(current_version_id) references public.membership_plan_versions(id);
create index membership_plan_versions_plan_idx on public.membership_plan_versions(plan_id,version_no desc);
create function private.stamp_membership_plan_version() returns trigger
language plpgsql security definer set search_path=''
as $$
declare actual_gym uuid;
begin
  select gym_id into actual_gym from public.membership_plans where id=new.plan_id for update;
  if actual_gym is null or actual_gym<>new.gym_id then raise exception 'Membership plan is not in this gym'; end if;
  new.version_no:=coalesce((select max(version_no) from public.membership_plan_versions where plan_id=new.plan_id),0)+1;
  new.created_by:=auth.uid();
  return new;
end $$;
revoke all on function private.stamp_membership_plan_version() from public,anon,authenticated;
create trigger stamp_membership_plan_version before insert on public.membership_plan_versions
for each row execute function private.stamp_membership_plan_version();
create function private.guard_membership_plan() returns trigger
language plpgsql security definer set search_path=''
as $$
declare version_plan uuid; version_gym uuid;
begin
  if tg_op='INSERT' then
    new.created_by:=auth.uid();new.status:='draft';new.current_version_id:=null;
  else
    if new.id<>old.id or new.gym_id<>old.gym_id or new.created_by<>old.created_by or new.created_at<>old.created_at then
      raise exception 'Plan identity cannot change';
    end if;
    if old.status='archived' then raise exception 'Archived plans cannot be edited'; end if;
    if new.current_version_id is not null then
      select plan_id,gym_id into version_plan,version_gym from public.membership_plan_versions where id=new.current_version_id;
      if version_plan is null or version_plan<>new.id or version_gym<>new.gym_id then raise exception 'Version is not in this plan'; end if;
    end if;
    if new.status='published' and new.current_version_id is null then raise exception 'Choose an immutable plan version before publishing'; end if;
  end if;
  new.updated_at:=now();
  return new;
end $$;
revoke all on function private.guard_membership_plan() from public,anon,authenticated;
create trigger guard_membership_plan before insert or update on public.membership_plans
for each row execute function private.guard_membership_plan();

create table public.gym_member_records (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references public.gyms(id) on delete cascade,
  legacy_member_id text,
  full_name text not null check(length(trim(full_name)) between 2 and 160),
  email text,
  phone text,
  claim_user_id uuid references auth.users(id),
  claim_status text not null default 'unclaimed' check(claim_status in ('unclaimed','claimed','conflict')),
  source text not null default 'imported' check(source in ('imported','invited','manual')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check((claim_user_id is null and claim_status<>'claimed') or (claim_user_id is not null and claim_status='claimed'))
);
create unique index gym_member_records_legacy_unique on public.gym_member_records(gym_id,legacy_member_id) where legacy_member_id is not null;
create unique index gym_member_records_claim_unique on public.gym_member_records(gym_id,claim_user_id) where claim_user_id is not null;
create index gym_member_records_gym_idx on public.gym_member_records(gym_id,full_name);
create table public.member_entitlements (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references public.gyms(id) on delete cascade,
  gym_member_id uuid not null references public.gym_member_records(id) on delete cascade,
  plan_version_id uuid references public.membership_plan_versions(id),
  plan_name_snapshot text not null,
  start_date date not null,
  expiry_date date not null,
  status text not null check(status in ('active','scheduled','expired','suspended','cancelled','refunded')),
  source text not null check(source in ('imported','external','provider')),
  amount_paid_minor bigint check(amount_paid_minor>=0),
  payment_status text not null default 'unknown' check(payment_status in ('unknown','paid','unpaid','refunded')),
  source_reference text,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  check(expiry_date>=start_date)
);
create index member_entitlements_member_idx on public.member_entitlements(gym_id,gym_member_id,expiry_date desc);
create table public.membership_import_batches (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references public.gyms(id) on delete cascade,
  file_name text not null,
  file_checksum text not null check(length(file_checksum)=64),
  status text not null default 'staged' check(status in ('staged','confirmed')),
  uploaded_by uuid not null references auth.users(id),
  confirmed_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  confirmed_at timestamptz,
  unique(gym_id,file_checksum)
);
create index membership_import_batches_gym_idx on public.membership_import_batches(gym_id,created_at desc);
create table public.membership_import_rows (
  id uuid primary key default gen_random_uuid(),
  batch_id uuid not null references public.membership_import_batches(id) on delete cascade,
  gym_id uuid not null references public.gyms(id) on delete cascade,
  row_number integer not null check(row_number>0),
  legacy_member_id text,
  full_name text not null,
  email text,
  phone text,
  plan_name text not null,
  start_date date not null,
  expiry_date date not null,
  amount_paid_minor bigint,
  payment_status text not null default 'unknown' check(payment_status in ('unknown','paid','unpaid','refunded')),
  membership_status text not null default 'active' check(membership_status in ('active','scheduled','expired','suspended','cancelled')),
  validation_status text not null default 'valid' check(validation_status in ('valid','error')),
  error_message text,
  resolution text not null default 'import' check(resolution in ('import','skip','link')),
  target_gym_member_id uuid references public.gym_member_records(id),
  created_at timestamptz not null default now(),
  unique(batch_id,row_number),
  check(expiry_date>=start_date),
  check(amount_paid_minor is null or amount_paid_minor>=0)
);
create index membership_import_rows_batch_idx on public.membership_import_rows(batch_id,row_number);

create function private.guard_import_batch() returns trigger
language plpgsql security definer set search_path=''
as $$
declare rec public.membership_import_rows%rowtype; member_record uuid; duplicate_id uuid;
begin
  if tg_op='INSERT' then
    new.uploaded_by:=auth.uid();new.status:='staged';new.confirmed_by:=null;new.confirmed_at:=null;
  else
    if new.id<>old.id or new.gym_id<>old.gym_id or new.file_checksum<>old.file_checksum or new.uploaded_by<>old.uploaded_by then
      raise exception 'Import batch identity is immutable';
    end if;
    if old.status<>'staged' or new.status<>'confirmed' then raise exception 'Only a staged batch can be confirmed once'; end if;
    if not private.has_gym_role(old.gym_id,array['owner']) then raise exception 'Owner confirmation required'; end if;
    if not exists(select 1 from public.membership_import_rows r where r.batch_id=old.id) then raise exception 'Import batch is empty'; end if;
    if exists(select 1 from public.membership_import_rows r where r.batch_id=old.id and r.validation_status='error' and r.resolution<>'skip') then
      raise exception 'Resolve or skip invalid rows before confirming';
    end if;
    for rec in select * from public.membership_import_rows where batch_id=old.id and resolution<>'skip' order by row_number loop
      if rec.gym_id<>old.gym_id then raise exception 'Import row gym mismatch'; end if;
      member_record:=null;
      if rec.resolution='link' then
        member_record:=rec.target_gym_member_id;
        if not exists(select 1 from public.gym_member_records gm where gm.id=member_record and gm.gym_id=old.gym_id) then raise exception 'Linked member must belong to gym'; end if;
      else
        if rec.legacy_member_id is not null then
          select id into duplicate_id from public.gym_member_records where gym_id=old.gym_id and legacy_member_id=rec.legacy_member_id;
          if duplicate_id is not null then raise exception 'Existing legacy ID requires explicit link or skip'; end if;
        end if;
        insert into public.gym_member_records(gym_id,legacy_member_id,full_name,email,phone,source)
        values(old.gym_id,rec.legacy_member_id,trim(rec.full_name),nullif(lower(trim(rec.email)),''),nullif(trim(rec.phone),''),'imported')
        returning id into member_record;
      end if;
      if exists(select 1 from public.member_entitlements e where e.gym_member_id=member_record and e.start_date=rec.start_date and e.expiry_date=rec.expiry_date and e.plan_name_snapshot=rec.plan_name) then
        raise exception 'Duplicate membership coverage requires review';
      end if;
      insert into public.member_entitlements(gym_id,gym_member_id,plan_name_snapshot,start_date,expiry_date,status,source,amount_paid_minor,payment_status,source_reference,created_by)
      values(old.gym_id,member_record,rec.plan_name,rec.start_date,rec.expiry_date,rec.membership_status,'imported',rec.amount_paid_minor,rec.payment_status,old.id||':'||rec.row_number,auth.uid());
    end loop;
    new.confirmed_by:=auth.uid();new.confirmed_at:=now();
  end if;
  return new;
end $$;
revoke all on function private.guard_import_batch() from public,anon,authenticated;
create trigger guard_import_batch before insert or update on public.membership_import_batches
for each row execute function private.guard_import_batch();
create function private.guard_import_row() returns trigger
language plpgsql security definer set search_path=''
as $$
declare batch_gym uuid; batch_status text;
begin
  select gym_id,status into batch_gym,batch_status from public.membership_import_batches where id=new.batch_id;
  if batch_gym is null or batch_gym<>new.gym_id or batch_status<>'staged' then raise exception 'Rows must belong to a staged gym import'; end if;
  if tg_op='UPDATE' and (new.id<>old.id or new.batch_id<>old.batch_id or new.gym_id<>old.gym_id or new.row_number<>old.row_number) then raise exception 'Import row identity cannot change'; end if;
  if coalesce(trim(new.full_name),'')='' or coalesce(trim(new.plan_name),'')='' then
    new.validation_status:='error';new.error_message:='Name and plan are required';
  elsif new.email is null and new.phone is null then
    new.validation_status:='error';new.error_message:='A contact path is required';
  else
    new.validation_status:='valid';new.error_message:=null;
  end if;
  return new;
end $$;
revoke all on function private.guard_import_row() from public,anon,authenticated;
create trigger guard_import_row before insert or update on public.membership_import_rows
for each row execute function private.guard_import_row();

alter table public.membership_plans enable row level security;
alter table public.membership_plan_versions enable row level security;
alter table public.gym_member_records enable row level security;
alter table public.member_entitlements enable row level security;
alter table public.membership_import_batches enable row level security;
alter table public.membership_import_rows enable row level security;
create policy membership_plans_read on public.membership_plans for select to authenticated using(
  (select private.has_gym_role(gym_id,array['owner'])) or
  (status='published' and (select private.has_gym_role(gym_id,array['member','trainer'])))
);
create policy membership_plans_owner_insert on public.membership_plans for insert to authenticated with check((select private.has_gym_role(gym_id,array['owner'])));
create policy membership_plans_owner_update on public.membership_plans for update to authenticated
using((select private.has_gym_role(gym_id,array['owner']))) with check((select private.has_gym_role(gym_id,array['owner'])));
create policy membership_versions_read on public.membership_plan_versions for select to authenticated using(
  (select private.has_gym_role(gym_id,array['owner'])) or
  ((select private.has_gym_role(gym_id,array['member','trainer'])) and exists(select 1 from public.membership_plans p where p.id=membership_plan_versions.plan_id and p.status='published' and p.current_version_id=membership_plan_versions.id))
);
create policy membership_versions_owner_insert on public.membership_plan_versions for insert to authenticated with check((select private.has_gym_role(gym_id,array['owner'])));
create policy gym_member_records_read on public.gym_member_records for select to authenticated using(claim_user_id=(select auth.uid()) or (select private.has_gym_role(gym_id,array['owner'])));
create policy member_entitlements_read on public.member_entitlements for select to authenticated using(
  (select private.has_gym_role(gym_id,array['owner'])) or
  exists(select 1 from public.gym_member_records gm where gm.id=member_entitlements.gym_member_id and gm.claim_user_id=(select auth.uid()))
);
create policy import_batches_owner_read on public.membership_import_batches for select to authenticated using((select private.has_gym_role(gym_id,array['owner'])));
create policy import_batches_owner_insert on public.membership_import_batches for insert to authenticated with check((select private.has_gym_role(gym_id,array['owner'])));
create policy import_batches_owner_update on public.membership_import_batches for update to authenticated using(status='staged' and (select private.has_gym_role(gym_id,array['owner']))) with check(status='confirmed' and (select private.has_gym_role(gym_id,array['owner'])));
create policy import_rows_owner_read on public.membership_import_rows for select to authenticated using((select private.has_gym_role(gym_id,array['owner'])));
create policy import_rows_owner_insert on public.membership_import_rows for insert to authenticated with check((select private.has_gym_role(gym_id,array['owner'])));
create policy import_rows_owner_update on public.membership_import_rows for update to authenticated using((select private.has_gym_role(gym_id,array['owner']))) with check((select private.has_gym_role(gym_id,array['owner'])));
revoke all on public.membership_plans,public.membership_plan_versions,public.gym_member_records,public.member_entitlements,public.membership_import_batches,public.membership_import_rows from anon,authenticated;
grant select,insert(gym_id,name,description,created_by),update(name,description,status,current_version_id) on public.membership_plans to authenticated;
grant select,insert(gym_id,plan_id,price_minor,currency,duration_value,duration_unit,benefits,branch_scope,sale_start,sale_end,renewal_allowed,terms_version,terms_summary) on public.membership_plan_versions to authenticated;
grant select on public.gym_member_records,public.member_entitlements to authenticated;
grant select,insert(gym_id,file_name,file_checksum),update(status) on public.membership_import_batches to authenticated;
grant select,insert(batch_id,gym_id,row_number,legacy_member_id,full_name,email,phone,plan_name,start_date,expiry_date,amount_paid_minor,payment_status,membership_status,resolution,target_gym_member_id),update(resolution,target_gym_member_id) on public.membership_import_rows to authenticated;
