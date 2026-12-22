create table if not exists public.payment_checkout_intents (
 id uuid primary key default gen_random_uuid(),
 reference_id uuid not null unique,
 provider_link_id text not null unique,
 gym_id uuid not null references public.gyms(id),
 member_id uuid not null references auth.users(id),
 plan_version_id uuid not null references public.membership_plan_versions(id),
 amount_minor bigint not null check(amount_minor>0),
 currency text not null default 'INR' check(currency='INR'),
 status text not null default 'created' check(status in ('created','paid','cancelled','expired','failed')),
 created_at timestamptz not null default now(),
 paid_at timestamptz,
 foreign key(gym_id,member_id) references public.gym_memberships(gym_id,user_id)
);
create index if not exists payment_checkout_intents_member_idx on public.payment_checkout_intents(member_id,created_at desc);
alter table public.payment_checkout_intents enable row level security;
revoke all on public.payment_checkout_intents from anon,authenticated;
grant select on public.payment_checkout_intents to authenticated;
create policy "member or owner reads checkout intents" on public.payment_checkout_intents for select to authenticated using (member_id=(select auth.uid()) or (select private.has_gym_role(gym_id,array['owner'])));
create table if not exists public.payment_webhook_events (event_id text primary key,event_type text not null,received_at timestamptz not null default now(),processed_at timestamptz);
alter table public.payment_webhook_events enable row level security;
revoke all on public.payment_webhook_events from anon,authenticated;
