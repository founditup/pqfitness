alter table public.payment_checkout_intents
  add column if not exists provider_checkout_url text,
  add column if not exists expires_at timestamptz;
alter table public.payment_checkout_intents
  add constraint payment_checkout_url_https check (provider_checkout_url is null or provider_checkout_url ~ '^https://');
create unique index if not exists payment_checkout_one_open_per_plan
  on public.payment_checkout_intents(gym_id,member_id,plan_version_id)
  where status in ('prepared','created');
