-- One row per signed-in user/session/minute. Activity is observed, not inferred from workout data.
create table if not exists public.app_activity (
  user_id uuid not null references auth.users(id) on delete cascade,
  session_id text not null check (length(session_id) between 16 and 64),
  minute_at timestamptz not null,
  screen text not null check (length(screen) between 1 and 40),
  platform text not null check (platform in ('ios','android','web')),
  primary key (user_id,session_id,minute_at)
);
create index if not exists app_activity_minute_user_idx on public.app_activity(minute_at desc,user_id);
create index if not exists app_activity_user_minute_idx on public.app_activity(user_id,minute_at desc);
alter table public.app_activity enable row level security;
revoke all on public.app_activity from anon,authenticated;
grant select on public.app_activity to authenticated;
create policy app_activity_admin_read on public.app_activity for select to authenticated
  using ((select private.is_platform_admin()));

create or replace function public.record_app_activity(p_session_id text,p_screen text,p_platform text)
returns void language plpgsql security definer set search_path=''
as $$
declare u uuid := (select auth.uid());
begin
  if u is null or (select auth.jwt()->>'is_anonymous')='true' then raise exception 'Sign in required'; end if;
  if length(p_session_id) not between 16 and 64 or length(p_screen) not between 1 and 40
    or p_platform not in ('ios','android','web') then raise exception 'Invalid activity'; end if;
  insert into public.app_activity(user_id,session_id,minute_at,screen,platform)
  values(u,p_session_id,date_trunc('minute',now()),p_screen,p_platform)
  on conflict (user_id,session_id,minute_at) do update set screen=excluded.screen;
end $$;
revoke all on function public.record_app_activity(text,text,text) from public,anon;
grant execute on function public.record_app_activity(text,text,text) to authenticated;

create or replace function public.get_admin_analytics()
returns jsonb language plpgsql stable security definer set search_path=''
as $$
declare result jsonb;
begin
  if not (select private.is_platform_admin()) then raise exception 'Admin access required'; end if;
  select jsonb_build_object(
    'hau',(select count(distinct user_id) from public.app_activity where minute_at>=now()-interval '1 hour'),
    'dau',(select count(distinct user_id) from public.app_activity where minute_at>=now()-interval '1 day'),
    'wau',(select count(distinct user_id) from public.app_activity where minute_at>=now()-interval '7 days'),
    'mau',(select count(distinct user_id) from public.app_activity where minute_at>=now()-interval '30 days'),
    'sessions',(select count(distinct session_id) from public.app_activity where minute_at>=now()-interval '30 days'),
    'hourly',(select coalesce(jsonb_agg(jsonb_build_object('bucket',bucket,'users',users) order by bucket),'[]'::jsonb) from
      (select date_trunc('hour',minute_at) bucket,count(distinct user_id) users from public.app_activity where minute_at>=now()-interval '48 hours' group by 1) x),
    'daily',(select coalesce(jsonb_agg(jsonb_build_object('bucket',bucket,'users',users) order by bucket),'[]'::jsonb) from
      (select date_trunc('day',minute_at) bucket,count(distinct user_id) users from public.app_activity where minute_at>=now()-interval '30 days' group by 1) x),
    'top_users',(select coalesce(jsonb_agg(jsonb_build_object('user_id',user_id,'display_name',display_name,'active_minutes',active_minutes,'sessions',sessions,'last_seen',last_seen) order by active_minutes desc),'[]'::jsonb) from
      (select a.user_id,p.display_name,count(*) active_minutes,count(distinct a.session_id) sessions,max(a.minute_at) last_seen
       from public.app_activity a left join public.profiles p on p.id=a.user_id
       where a.minute_at>=now()-interval '30 days' group by a.user_id,p.display_name order by active_minutes desc limit 25) x),
    'roles',(select coalesce(jsonb_agg(jsonb_build_object('role',role,'users',users)),'[]'::jsonb) from
      (select role,count(distinct user_id) users from public.gym_memberships where status='active' group by role) x),
    'users',(select coalesce(jsonb_agg(jsonb_build_object('user_id',user_id,'display_name',display_name,'role',role,'gym',gym,'last_seen',last_seen) order by display_name),'[]'::jsonb) from
      (select m.user_id,p.display_name,m.role,g.name gym,max(a.minute_at) last_seen from public.gym_memberships m
       join public.profiles p on p.id=m.user_id join public.gyms g on g.id=m.gym_id
       left join public.app_activity a on a.user_id=m.user_id
       where m.status='active' group by m.user_id,p.display_name,m.role,g.name order by p.display_name limit 500) x)
  ) into result;
  return result;
end $$;
revoke all on function public.get_admin_analytics() from public,anon;
grant execute on function public.get_admin_analytics() to authenticated;
