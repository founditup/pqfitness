-- Complete booking lifecycle and owner revenue data.
alter table private.platform_admins enable row level security;

create function private.guard_trainer_assignment() returns trigger
language plpgsql security definer set search_path=''
as $$ begin
  if not exists(select 1 from public.gym_memberships
    where gym_id=new.gym_id and user_id=new.trainer_id and role='trainer' and status='active')
  or not exists(select 1 from public.gym_memberships
    where gym_id=new.gym_id and user_id=new.member_id and role='member' and status='active') then
    raise exception 'Active trainer and member roles are required';
  end if;
  return new;
end $$;
revoke all on function private.guard_trainer_assignment() from public,anon,authenticated;
create trigger guard_trainer_assignment before insert or update on public.trainer_assignments
for each row execute function private.guard_trainer_assignment();

create or replace function private.guard_slot_booking() returns trigger
language plpgsql security definer set search_path=''
as $$ declare slot_row public.gym_slots%rowtype; booked integer;
begin
  if tg_op='UPDATE' then
    if new.slot_id<>old.slot_id or new.gym_id<>old.gym_id or new.user_id<>old.user_id then
      raise exception 'Booking identity cannot change';
    end if;
    if old.status='confirmed' and new.status='cancelled' then
      new.cancelled_at:=now();
      return new;
    end if;
    if old.status<>'cancelled' or new.status<>'confirmed' then
      raise exception 'Only cancellation or rebooking is allowed';
    end if;
  elsif new.status<>'confirmed' then
    raise exception 'New bookings must be confirmed';
  end if;
  select * into slot_row from public.gym_slots where id=new.slot_id for update;
  if not found or slot_row.gym_id<>new.gym_id or slot_row.status<>'open' or slot_row.starts_at<=now() then
    raise exception 'Slot is unavailable';
  end if;
  select count(*) into booked from public.slot_bookings where slot_id=new.slot_id and status='confirmed';
  if booked>=slot_row.capacity then raise exception 'Slot is full'; end if;
  new.cancelled_at:=null;
  return new;
end $$;

create table public.membership_payments (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references public.gyms(id) on delete cascade,
  member_id uuid not null references auth.users(id) on delete cascade,
  external_reference text not null unique,
  amount_minor bigint not null check(amount_minor>=0),
  currency text not null default 'INR' check(currency ~ '^[A-Z]{3}$'),
  status text not null check(status in ('pending','paid','refunded','failed')),
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  foreign key (gym_id,member_id) references public.gym_memberships(gym_id,user_id)
);
create index membership_payments_gym_paid_idx on public.membership_payments(gym_id,paid_at desc) where status='paid';
create index membership_payments_gym_member_idx on public.membership_payments(gym_id,member_id);
create index membership_payments_member_idx on public.membership_payments(member_id);
alter table public.membership_payments enable row level security;
create policy membership_payments_access on public.membership_payments for select to authenticated
using(member_id=(select auth.uid()) or
      (select private.has_gym_role(gym_id,array['owner'])) or
      (select private.is_platform_admin()));
revoke all on public.membership_payments from anon,authenticated;
grant select on public.membership_payments to authenticated;
