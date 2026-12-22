create unique index if not exists member_entitlements_provider_reference_unique
  on public.member_entitlements(source_reference)
  where source='provider' and source_reference is not null;

create or replace function public.finalize_razorpay_membership(p_link_id text)
returns void
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  v_intent public.payment_checkout_intents%rowtype;
  v_version public.membership_plan_versions%rowtype;
  v_plan_name text;
  v_record_id uuid;
  v_email text;
  v_name text;
  v_start date;
  v_expiry date;
begin
  select * into v_intent from public.payment_checkout_intents
    where provider_link_id=p_link_id for update;
  if not found then raise exception 'Unknown checkout intent'; end if;
  if v_intent.status='paid' then return; end if;
  if v_intent.status<>'created' then raise exception 'Checkout is not payable'; end if;

  select * into strict v_version from public.membership_plan_versions
    where id=v_intent.plan_version_id and gym_id=v_intent.gym_id;
  select name into strict v_plan_name from public.membership_plans where id=v_version.plan_id;

  select id into v_record_id from public.gym_member_records
    where gym_id=v_intent.gym_id and claim_user_id=v_intent.member_id limit 1;
  if v_record_id is null then
    select email, coalesce(nullif(trim(raw_user_meta_data->>'full_name'),''),nullif(trim(raw_user_meta_data->>'display_name'),''),'PQ FIT Member')
      into v_email,v_name from auth.users where id=v_intent.member_id;
    insert into public.gym_member_records(gym_id,full_name,email,claim_user_id,claim_status,source)
      values(v_intent.gym_id,left(v_name,160),v_email,v_intent.member_id,'claimed','manual')
      returning id into v_record_id;
  end if;

  select greatest(current_date,coalesce(max(expiry_date)+1,current_date)) into v_start
    from public.member_entitlements
    where gym_id=v_intent.gym_id and gym_member_id=v_record_id
      and status in ('active','scheduled') and expiry_date>=current_date;
  v_expiry := case v_version.duration_unit
    when 'days' then v_start + v_version.duration_value - 1
    when 'months' then (v_start + make_interval(months=>v_version.duration_value))::date - 1
    when 'years' then (v_start + make_interval(years=>v_version.duration_value))::date - 1
  end;
  if v_expiry is null then raise exception 'Invalid plan duration'; end if;

  insert into public.membership_payments(gym_id,member_id,external_reference,amount_minor,currency,status,paid_at)
    values(v_intent.gym_id,v_intent.member_id,p_link_id,v_intent.amount_minor,v_intent.currency,'paid',now())
    on conflict(external_reference) do nothing;
  insert into public.member_entitlements(gym_id,gym_member_id,plan_version_id,plan_name_snapshot,start_date,expiry_date,status,source,amount_paid_minor,payment_status,source_reference)
    values(v_intent.gym_id,v_record_id,v_version.id,v_plan_name,v_start,v_expiry,
      case when v_start>current_date then 'scheduled' else 'active' end,
      'provider',v_intent.amount_minor,'paid',p_link_id)
    on conflict(source_reference) where source='provider' and source_reference is not null do nothing;
  update public.payment_checkout_intents set status='paid',paid_at=now() where id=v_intent.id;
end;
$$;
revoke all on function public.finalize_razorpay_membership(text) from public,anon,authenticated;
grant execute on function public.finalize_razorpay_membership(text) to service_role;
