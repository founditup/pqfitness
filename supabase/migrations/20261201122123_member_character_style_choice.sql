-- The selected art family is a member preference. Rank and verified exercise
-- totals remain exclusively derived from trainer-verified exercise instances.
create table public.member_character_preferences (
  member_id uuid primary key references auth.users(id) on delete cascade,
  character_style text not null default 'armored'
    check (character_style in ('armored','stickman')),
  updated_at timestamptz not null default now()
);

alter table public.member_character_preferences enable row level security;
create policy member_character_preferences_read
  on public.member_character_preferences for select to authenticated
  using ((select auth.uid())=member_id or (select private.can_read_character(member_id)));
create policy member_character_preferences_insert
  on public.member_character_preferences for insert to authenticated
  with check ((select auth.uid())=member_id);
create policy member_character_preferences_update
  on public.member_character_preferences for update to authenticated
  using ((select auth.uid())=member_id)
  with check ((select auth.uid())=member_id);
grant select on public.member_character_preferences to authenticated;
grant insert(member_id,character_style) on public.member_character_preferences to authenticated;
grant update(character_style) on public.member_character_preferences to authenticated;

create function private.stamp_character_preference() returns trigger
language plpgsql set search_path='' as $$
begin
  new.updated_at:=clock_timestamp();
  return new;
end $$;
revoke all on function private.stamp_character_preference() from public,anon,authenticated;
create trigger stamp_character_preference before update
  on public.member_character_preferences for each row
  execute function private.stamp_character_preference();

create function private.create_character_preference() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  insert into public.member_character_preferences(member_id) values(new.id)
    on conflict (member_id) do nothing;
  return new;
end $$;
revoke all on function private.create_character_preference() from public,anon,authenticated;
create trigger create_character_preference after insert on auth.users
  for each row execute function private.create_character_preference();

insert into public.member_character_preferences(member_id)
select id from auth.users on conflict (member_id) do nothing;

-- Opt-in same-gym showcases carry the chosen appearance without altering rank.
create or replace view public.character_showcase with (security_invoker=true) as
select p.member_id,p.total_verified_exercises,p.rank_level,p.character_name,
  p.progress_percent,p.next_threshold,p.remaining_exercises,p.visual_stage,
  coalesce(pref.character_style,'armored') as character_style
from public.member_character_progress p
join public.character_showcase_settings s on s.member_id=p.member_id and s.is_enabled
left join public.member_character_preferences pref on pref.member_id=p.member_id;
