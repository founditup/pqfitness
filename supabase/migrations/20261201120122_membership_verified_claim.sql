-- Explicit account claim for imported coverage. Only one unclaimed record in
-- this gym may match the signed-in user's verified email; ambiguous matches
-- require owner review. No new entitlement or payment is created here.
create function private.can_claim_gym_member(p_gym_id uuid,p_email text) returns boolean
language sql stable security definer set search_path=''
as $$
  select exists(
    select 1 from auth.users u
    join public.gym_memberships m on m.user_id=u.id
    where u.id=auth.uid() and u.email_confirmed_at is not null
      and lower(u.email)=lower(p_email)
      and m.gym_id=p_gym_id and m.role='member' and m.status='active'
  ) and (
    select count(*) from public.gym_member_records gm
    where gm.gym_id=p_gym_id and gm.claim_user_id is null
      and gm.claim_status='unclaimed' and lower(gm.email)=lower(p_email)
  )=1
$$;
revoke all on function private.can_claim_gym_member(uuid,text) from public,anon,authenticated;
grant execute on function private.can_claim_gym_member(uuid,text) to authenticated;

create function private.guard_gym_member_claim() returns trigger
language plpgsql security definer set search_path=''
as $$
begin
  if old.claim_user_id is not null or old.claim_status<>'unclaimed' then raise exception 'Already claimed'; end if;
  if new.id<>old.id or new.gym_id<>old.gym_id or
     new.legacy_member_id is distinct from old.legacy_member_id or
     new.full_name<>old.full_name or new.email is distinct from old.email or
     new.phone is distinct from old.phone or new.source<>old.source or
     new.created_at<>old.created_at then raise exception 'Only account claim may change'; end if;
  if new.claim_user_id is distinct from auth.uid() or new.claim_status<>'claimed' or
     not private.can_claim_gym_member(old.gym_id,old.email) then
    raise exception 'Verified unique email and active gym membership required';
  end if;
  new.updated_at:=now();
  return new;
end $$;
revoke all on function private.guard_gym_member_claim() from public,anon,authenticated;
create trigger guard_gym_member_claim before update on public.gym_member_records
for each row execute function private.guard_gym_member_claim();

create policy gym_member_verified_claim_read on public.gym_member_records for select to authenticated
using(claim_user_id is null and claim_status='unclaimed' and private.can_claim_gym_member(gym_id,email));
create policy gym_member_verified_claim_update on public.gym_member_records for update to authenticated
using(claim_user_id is null and claim_status='unclaimed' and private.can_claim_gym_member(gym_id,email))
with check(claim_user_id=(select auth.uid()) and claim_status='claimed' and private.can_claim_gym_member(gym_id,email));
grant update(claim_user_id,claim_status) on public.gym_member_records to authenticated;
