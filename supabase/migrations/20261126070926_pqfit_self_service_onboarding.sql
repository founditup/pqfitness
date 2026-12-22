-- Verified, self-service gym onboarding and expiring role-limited invites.
create table private.self_service_gym_claims (
  user_id uuid primary key references auth.users(id) on delete cascade,
  gym_id uuid not null unique references public.gyms(id) on delete cascade deferrable initially deferred,
  created_at timestamptz not null default now()
);
alter table private.self_service_gym_claims enable row level security;
create policy self_service_gym_claims_no_client_access on private.self_service_gym_claims
for all to authenticated using(false) with check(false);

create table private.gym_invites (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references public.gyms(id) on delete cascade,
  created_by uuid not null references auth.users(id),
  role text not null check(role in ('member','trainer')),
  code_hash bytea not null unique,
  max_uses integer not null check(max_uses between 1 and 100),
  use_count integer not null default 0 check(use_count>=0 and use_count<=max_uses),
  expires_at timestamptz not null,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);
create index gym_invites_gym_created_idx on private.gym_invites(gym_id,created_at desc);
create index gym_invites_gym_active_idx on private.gym_invites(gym_id,expires_at)
where revoked_at is null;
alter table private.gym_invites enable row level security;
create policy gym_invites_no_client_access on private.gym_invites
for all to authenticated using(false) with check(false);

create function private.require_verified_user() returns uuid
language plpgsql stable security definer set search_path=''
as $$ declare v_user uuid:=(select auth.uid());
begin
  if v_user is null or not exists (
    select 1 from auth.users u where u.id=v_user and u.email_confirmed_at is not null
  ) then raise exception 'Verify your email before continuing'; end if;
  return v_user;
end $$;
revoke all on function private.require_verified_user() from public,anon,authenticated;

create function private.create_my_gym_impl(p_name text,p_slug text,p_timezone text,p_city text)
returns uuid language plpgsql security definer set search_path=''
as $$ declare v_user uuid; v_gym uuid:=gen_random_uuid(); v_name text; v_slug text;
begin
  v_user:=private.require_verified_user();
  v_name:=trim(p_name);
  v_slug:=lower(trim(p_slug));
  if char_length(v_name) not between 2 and 120
     or char_length(v_slug)>60 or v_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' then
    raise exception 'Enter a valid gym name and slug';
  end if;
  if p_timezone is null or not exists(select 1 from pg_catalog.pg_timezone_names where name=p_timezone) then
    raise exception 'Choose a valid timezone';
  end if;
  if p_city is not null and char_length(p_city)>120 then raise exception 'City is too long'; end if;
  if exists(select 1 from public.gym_memberships m where m.user_id=v_user and m.role='owner' and m.status='active') then
    raise exception 'You already own a gym';
  end if;
  -- Unique claim makes simultaneous owner-creation requests idempotently bounded.
  insert into private.self_service_gym_claims(user_id,gym_id) values(v_user,v_gym);
  insert into public.gyms(id,name,slug,timezone,city)
  values(v_gym,v_name,v_slug,p_timezone,nullif(trim(p_city),''));
  insert into public.gym_memberships(gym_id,user_id,role,status)
  values(v_gym,v_user,'owner','active');
  return v_gym;
end $$;
revoke all on function private.create_my_gym_impl(text,text,text,text) from public,anon,authenticated;
grant execute on function private.create_my_gym_impl(text,text,text,text) to authenticated;
create function public.create_my_gym(p_name text,p_slug text,p_timezone text default 'Asia/Kolkata',p_city text default null)
returns uuid language sql security invoker set search_path=''
as $$ select private.create_my_gym_impl($1,$2,$3,$4) $$;
revoke all on function public.create_my_gym(text,text,text,text) from public,anon,authenticated;
grant execute on function public.create_my_gym(text,text,text,text) to authenticated;

create function private.create_gym_invite_impl(p_gym_id uuid,p_role text,p_max_uses integer,p_expires_hours integer)
returns table(invite_id uuid,invite_code text,expires_at timestamptz)
language plpgsql security definer set search_path=''
as $$ declare v_user uuid; v_code text; v_id uuid:=gen_random_uuid(); v_expires timestamptz;
begin
  v_user:=private.require_verified_user();
  if not (private.has_gym_role(p_gym_id,array['owner']) or private.is_platform_admin()) then
    raise exception 'Only an active gym owner can create invites';
  end if;
  if p_role not in ('member','trainer') or p_max_uses not between 1 and 100
     or p_expires_hours not between 1 and 168 then
    raise exception 'Invalid invite options';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_gym_id::text,1));
  if (select count(*) from private.gym_invites i where i.gym_id=p_gym_id
       and i.revoked_at is null and i.expires_at>now() and i.use_count<i.max_uses)>=20
     or (select count(*) from private.gym_invites i where i.gym_id=p_gym_id
       and i.created_at>now()-interval '1 hour')>=10 then
    raise exception 'Invite limit reached; try again later';
  end if;
  v_code:=pg_catalog.encode(extensions.gen_random_bytes(24),'hex');
  v_expires:=now()+make_interval(hours=>p_expires_hours);
  insert into private.gym_invites(id,gym_id,created_by,role,code_hash,max_uses,expires_at)
  values(v_id,p_gym_id,v_user,p_role,extensions.digest(v_code,'sha256'),p_max_uses,v_expires);
  return query select v_id,v_code,v_expires;
end $$;
revoke all on function private.create_gym_invite_impl(uuid,text,integer,integer) from public,anon,authenticated;
grant execute on function private.create_gym_invite_impl(uuid,text,integer,integer) to authenticated;
create function public.create_gym_invite(p_gym_id uuid,p_role text,p_max_uses integer default 1,p_expires_hours integer default 72)
returns table(invite_id uuid,invite_code text,expires_at timestamptz)
language sql security invoker set search_path=''
as $$ select * from private.create_gym_invite_impl($1,$2,$3,$4) $$;
revoke all on function public.create_gym_invite(uuid,text,integer,integer) from public,anon,authenticated;
grant execute on function public.create_gym_invite(uuid,text,integer,integer) to authenticated;

create function private.accept_gym_invite_impl(p_code text) returns uuid
language plpgsql security definer set search_path=''
as $$ declare v_user uuid; v_invite private.gym_invites%rowtype; v_existing public.gym_memberships%rowtype; v_membership uuid;
begin
  v_user:=private.require_verified_user();
  if p_code is null or p_code !~ '^[0-9a-f]{48}$' then raise exception 'Invalid invite code'; end if;
  select * into v_invite from private.gym_invites
  where code_hash=extensions.digest(p_code,'sha256') for update;
  if not found or v_invite.revoked_at is not null or v_invite.expires_at<=now()
     or v_invite.use_count>=v_invite.max_uses then
    raise exception 'Invite is invalid or expired';
  end if;
  select * into v_existing from public.gym_memberships
  where gym_id=v_invite.gym_id and user_id=v_user;
  if found then
    if v_existing.role=v_invite.role and v_existing.status='active' then return v_existing.id; end if;
    raise exception 'A gym membership already exists; contact the owner';
  end if;
  insert into public.gym_memberships(gym_id,user_id,role,status)
  values(v_invite.gym_id,v_user,v_invite.role,'active') returning id into v_membership;
  update private.gym_invites set use_count=use_count+1 where id=v_invite.id;
  return v_membership;
end $$;
revoke all on function private.accept_gym_invite_impl(text) from public,anon,authenticated;
grant execute on function private.accept_gym_invite_impl(text) to authenticated;
create function public.accept_gym_invite(p_code text) returns uuid
language sql security invoker set search_path=''
as $$ select private.accept_gym_invite_impl($1) $$;
revoke all on function public.accept_gym_invite(text) from public,anon,authenticated;
grant execute on function public.accept_gym_invite(text) to authenticated;

create function private.revoke_gym_invite_impl(p_invite_id uuid) returns boolean
language plpgsql security definer set search_path=''
as $$ declare v_user uuid; v_gym uuid;
begin
  v_user:=private.require_verified_user();
  select gym_id into v_gym from private.gym_invites where id=p_invite_id;
  if v_gym is null or not (private.has_gym_role(v_gym,array['owner']) or private.is_platform_admin()) then
    raise exception 'Invite not found or not authorized';
  end if;
  update private.gym_invites set revoked_at=coalesce(revoked_at,now()) where id=p_invite_id;
  return true;
end $$;
revoke all on function private.revoke_gym_invite_impl(uuid) from public,anon,authenticated;
grant execute on function private.revoke_gym_invite_impl(uuid) to authenticated;
create function public.revoke_gym_invite(p_invite_id uuid) returns boolean
language sql security invoker set search_path=''
as $$ select private.revoke_gym_invite_impl($1) $$;
revoke all on function public.revoke_gym_invite(uuid) from public,anon,authenticated;
grant execute on function public.revoke_gym_invite(uuid) to authenticated;
