alter table public.payment_checkout_intents drop constraint if exists payment_checkout_intents_status_check;
alter table public.payment_checkout_intents add constraint payment_checkout_intents_status_check
  check(status in ('prepared','created','paid','refunded','cancelled','expired','failed'));
alter table public.payment_checkout_intents drop constraint if exists payment_checkout_link_state_check;
alter table public.payment_checkout_intents add constraint payment_checkout_link_state_check
  check((status in ('prepared','failed') and provider_link_id is null) or
        (status in ('created','paid','refunded','cancelled','expired') and provider_link_id is not null));

create or replace function public.apply_razorpay_refund(p_link_id text,p_refunded_minor bigint)
returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare v_intent public.payment_checkout_intents%rowtype;
begin
  select * into v_intent from public.payment_checkout_intents where provider_link_id=p_link_id for update;
  if not found or v_intent.status not in ('paid','refunded') then raise exception 'Paid checkout not found'; end if;
  if p_refunded_minor<0 or p_refunded_minor>v_intent.amount_minor then raise exception 'Refund amount invalid'; end if;
  update public.payment_checkout_intents set refunded_minor=p_refunded_minor,
    status=case when p_refunded_minor=amount_minor then 'refunded' else 'paid' end
    where id=v_intent.id;
  update public.membership_payments set refunded_minor=p_refunded_minor,
    status=case when p_refunded_minor=amount_minor then 'refunded' else 'paid' end
    where external_reference=p_link_id;
  if p_refunded_minor=v_intent.amount_minor then
    update public.member_entitlements set status='refunded',payment_status='refunded'
      where source='provider' and source_reference=p_link_id;
  end if;
end;
$$;
revoke all on function public.apply_razorpay_refund(text,bigint) from public,anon,authenticated;
grant execute on function public.apply_razorpay_refund(text,bigint) to service_role;
