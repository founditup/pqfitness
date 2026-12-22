-- Daily step totals come from iOS Core Motion or Android Health Connect.
-- The client can report sensor data, but it cannot cryptographically attest it.
alter table public.member_step_counts drop constraint if exists member_step_counts_source_check;
alter table public.member_step_counts add constraint member_step_counts_source_check
  check (source in ('manual','ios_pedometer','android_health_connect'));

revoke insert, update, delete on public.member_step_counts from authenticated;
drop policy if exists member_steps_insert on public.member_step_counts;
drop policy if exists member_steps_update on public.member_step_counts;

create or replace function private.stamp_member_steps() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  new.updated_at := clock_timestamp();
  return new;
end $$;

create or replace function public.record_device_steps(
  p_gym_id uuid, p_local_date date, p_steps integer, p_source text
) returns integer
language plpgsql security definer set search_path='' as $$
declare
  v_member_id uuid := (select auth.uid());
  v_timezone text;
  v_steps integer;
begin
  if v_member_id is null then raise exception 'Authentication required'; end if;
  if p_source not in ('ios_pedometer','android_health_connect') then
    raise exception 'Unsupported step source';
  end if;
  if p_steps is null or p_steps < 0 or p_steps > 100000 then
    raise exception 'Invalid step count';
  end if;
  select g.timezone into v_timezone from public.gyms g where g.id=p_gym_id;
  if v_timezone is null or p_local_date <> (now() at time zone v_timezone)::date then
    raise exception 'Steps may only be recorded for the current gym day';
  end if;
  if not exists (
    select 1 from public.gym_memberships m
    where m.gym_id=p_gym_id and m.user_id=v_member_id
      and m.role='member' and m.status='active'
  ) then raise exception 'Active gym membership required'; end if;
  insert into public.member_step_counts as existing
    (gym_id,member_id,local_date,steps,source)
  values (p_gym_id,v_member_id,p_local_date,p_steps,p_source)
  on conflict (gym_id,member_id,local_date) do update
  set steps=case when existing.source='manual' then excluded.steps
                 else greatest(existing.steps,excluded.steps) end,
      source=excluded.source
  returning steps into v_steps;
  return v_steps;
end $$;

revoke all on function public.record_device_steps(uuid,date,integer,text) from public,anon;
grant execute on function public.record_device_steps(uuid,date,integer,text) to authenticated;
