alter table public.payment_checkout_intents
  add column if not exists route_account_id text,
  add column if not exists route_amount_minor bigint;
alter table public.payment_checkout_intents
  add constraint payment_checkout_route_amount_valid
  check (route_amount_minor is null or (route_amount_minor > 0 and route_amount_minor <= amount_minor));
