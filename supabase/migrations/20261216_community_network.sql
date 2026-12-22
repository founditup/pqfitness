-- An authenticated member, trainer or owner can participate in the shared PQ FIT community.
-- Publishing remains tied to an active membership at the author's own gym.
drop policy if exists "gym members read community" on public.community_posts;
create policy community_active_users_read_posts on public.community_posts for select to authenticated
using (exists (
  select 1 from public.gym_memberships m
  where m.user_id=(select auth.uid()) and m.status='active'
) or (select private.is_platform_admin()));

create index if not exists community_posts_author_created_idx on public.community_posts(author_id,created_at desc);

create table if not exists public.community_reactions (
  post_id uuid not null references public.community_posts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('like','celebrate','support')),
  created_at timestamptz not null default now(),
  primary key (post_id,user_id)
);
create index if not exists community_reactions_user_idx on public.community_reactions(user_id);
alter table public.community_reactions enable row level security;
grant select,insert,update(kind),delete on public.community_reactions to authenticated;
create policy community_reactions_read on public.community_reactions for select to authenticated
using (exists(select 1 from public.community_posts p where p.id=post_id));
create policy community_reactions_insert on public.community_reactions for insert to authenticated
with check (user_id=(select auth.uid()) and exists(select 1 from public.community_posts p where p.id=post_id));
create policy community_reactions_update on public.community_reactions for update to authenticated
using (user_id=(select auth.uid()) and exists(select 1 from public.community_posts p where p.id=post_id))
with check (user_id=(select auth.uid()) and exists(select 1 from public.community_posts p where p.id=post_id));
create policy community_reactions_delete on public.community_reactions for delete to authenticated
using (user_id=(select auth.uid()));

create table if not exists public.community_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.community_posts(id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(trim(body)) between 1 and 500),
  created_at timestamptz not null default now()
);
create index if not exists community_comments_post_created_idx on public.community_comments(post_id,created_at asc);
create index if not exists community_comments_author_idx on public.community_comments(author_id);
alter table public.community_comments enable row level security;
grant select,insert,delete on public.community_comments to authenticated;
create policy community_comments_read on public.community_comments for select to authenticated
using (exists(select 1 from public.community_posts p where p.id=post_id));
create policy community_comments_insert on public.community_comments for insert to authenticated
with check (author_id=(select auth.uid()) and exists(select 1 from public.community_posts p where p.id=post_id));
create policy community_comments_delete on public.community_comments for delete to authenticated
using (author_id=(select auth.uid()));

-- Profiles contain display_name and avatar_url only; private workout, finance and contact data stay scoped.
create policy profiles_community_read on public.profiles for select to authenticated
using (
  exists(select 1 from public.gym_memberships m where m.user_id=(select auth.uid()) and m.status='active')
  and (
    exists(select 1 from public.community_posts p where p.author_id=profiles.id)
    or exists(select 1 from public.community_comments c where c.author_id=profiles.id)
  )
);

drop policy if exists "gym members read community media" on storage.objects;
create policy community_active_users_read_media on storage.objects for select to authenticated
using (bucket_id='pq-community' and exists (
  select 1 from public.community_posts p where p.media_path=storage.objects.name
));

create or replace function public.community_post_engagement(post_ids uuid[])
returns table(post_id uuid, likes bigint, celebrates bigint, supports bigint, comments bigint, my_reaction text)
language sql stable security invoker set search_path=''
as $$
  select p.id,
    coalesce(r.likes,0),coalesce(r.celebrates,0),coalesce(r.supports,0),
    coalesce(c.comments,0),r.my_reaction
  from public.community_posts p
  left join lateral (
    select count(*) filter(where kind='like') likes,
      count(*) filter(where kind='celebrate') celebrates,
      count(*) filter(where kind='support') supports,
      max(kind) filter(where user_id=(select auth.uid())) my_reaction
    from public.community_reactions where post_id=p.id
  ) r on true
  left join lateral (
    select count(*) comments from public.community_comments where post_id=p.id
  ) c on true
  where p.id=any(post_ids) and cardinality(post_ids)<=50
$$;
revoke all on function public.community_post_engagement(uuid[]) from public,anon;
grant execute on function public.community_post_engagement(uuid[]) to authenticated;
