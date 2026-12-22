-- Keep the shared community's identity surface separate from full account profiles.
create table if not exists public.community_identity_cards (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null,
  avatar_url text,
  updated_at timestamptz not null default now()
);
alter table public.community_identity_cards enable row level security;
grant select on public.community_identity_cards to authenticated;

create policy community_identity_cards_read on public.community_identity_cards for select to authenticated
using (
  exists(select 1 from public.gym_memberships m where m.user_id=(select auth.uid()) and m.status='active')
  and (
    exists(select 1 from public.community_posts p where p.author_id=community_identity_cards.id)
    or exists(select 1 from public.community_comments c where c.author_id=community_identity_cards.id)
  )
);

create or replace function private.sync_community_identity_card()
returns trigger language plpgsql security definer set search_path=''
as $$ begin
  insert into public.community_identity_cards(id,display_name,avatar_url,updated_at)
  values(new.id,new.display_name,new.avatar_url,now())
  on conflict(id) do update set display_name=excluded.display_name,
    avatar_url=excluded.avatar_url,updated_at=excluded.updated_at;
  return new;
end $$;
revoke all on function private.sync_community_identity_card() from public,anon,authenticated;
create trigger sync_community_identity_card_after_profile
after insert or update of display_name,avatar_url on public.profiles
for each row execute function private.sync_community_identity_card();
insert into public.community_identity_cards(id,display_name,avatar_url)
select id,display_name,avatar_url from public.profiles
on conflict(id) do update set display_name=excluded.display_name,avatar_url=excluded.avatar_url,updated_at=now();

drop policy if exists profiles_community_read on public.profiles;
