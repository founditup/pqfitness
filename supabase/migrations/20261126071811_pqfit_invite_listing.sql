-- Owner/admin invite management without disclosing invite secrets or hashes.
create function private.list_gym_invites_impl(p_gym_id uuid)
returns table(id uuid,role text,max_uses integer,use_count integer,
              expires_at timestamptz,revoked_at timestamptz,created_at timestamptz)
language plpgsql stable security definer set search_path=''
as $$ begin
  perform private.require_verified_user();
  if not (private.has_gym_role(p_gym_id,array['owner']) or private.is_platform_admin()) then
    raise exception 'Only an active gym owner can view invites';
  end if;
  return query
  select i.id,i.role,i.max_uses,i.use_count,i.expires_at,i.revoked_at,i.created_at
  from private.gym_invites i where i.gym_id=p_gym_id
  order by i.created_at desc limit 100;
end $$;
revoke all on function private.list_gym_invites_impl(uuid) from public,anon,authenticated;
grant execute on function private.list_gym_invites_impl(uuid) to authenticated;
create function public.list_gym_invites(p_gym_id uuid)
returns table(id uuid,role text,max_uses integer,use_count integer,
              expires_at timestamptz,revoked_at timestamptz,created_at timestamptz)
language sql stable security invoker set search_path=''
as $$ select * from private.list_gym_invites_impl($1) $$;
revoke all on function public.list_gym_invites(uuid) from public,anon,authenticated;
grant execute on function public.list_gym_invites(uuid) to authenticated;
