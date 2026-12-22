alter table public.payment_checkout_intents alter column provider_link_id drop not null;
alter table public.payment_checkout_intents drop constraint if exists payment_checkout_intents_status_check;
alter table public.payment_checkout_intents add constraint payment_checkout_intents_status_check
  check (status in ('prepared','created','paid','cancelled','expired','failed'));
alter table public.payment_checkout_intents add constraint payment_checkout_link_state_check
  check ((status in ('prepared','failed') and provider_link_id is null) or
         (status in ('created','paid','cancelled','expired') and provider_link_id is not null));
