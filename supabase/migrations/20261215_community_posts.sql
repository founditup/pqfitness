create table if not exists public.community_posts (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references public.gyms(id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete cascade,
  body text not null default '',
  category text not null default 'progress' check (category in ('progress','tip','milestone')),
  media_path text,
  media_type text check (media_type is null or media_type in ('image','video')),
  created_at timestamptz not null default now(),
  constraint community_post_content check (char_length(body) between 1 and 2000 or media_path is not null),
  constraint community_media_pair check ((media_path is null) = (media_type is null))
);
create index if not exists community_posts_gym_created_idx on public.community_posts(gym_id,created_at desc);
alter table public.community_posts enable row level security;
grant select,insert,delete on public.community_posts to authenticated;
create policy "gym members read community" on public.community_posts for select to authenticated
using (exists (select 1 from public.gym_memberships m where m.gym_id=community_posts.gym_id and m.user_id=(select auth.uid()) and m.status='active'));
create policy "gym members publish own posts" on public.community_posts for insert to authenticated
with check (author_id=(select auth.uid()) and exists (select 1 from public.gym_memberships m where m.gym_id=community_posts.gym_id and m.user_id=(select auth.uid()) and m.status='active') and (media_path is null or split_part(media_path,'/',1)=gym_id::text and split_part(media_path,'/',2)=author_id::text));
create policy "authors delete own posts" on public.community_posts for delete to authenticated
using (author_id=(select auth.uid()));
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('pq-community','pq-community',false,52428800,array['image/jpeg','image/png','image/webp','video/mp4','video/quicktime'])
on conflict(id) do nothing;
create policy "gym members read community media" on storage.objects for select to authenticated
using (bucket_id='pq-community' and exists (select 1 from public.gym_memberships m where m.gym_id=(split_part(name,'/',1))::uuid and m.user_id=(select auth.uid()) and m.status='active'));
create policy "gym members upload own community media" on storage.objects for insert to authenticated
with check (bucket_id='pq-community' and split_part(name,'/',2)=(select auth.uid())::text and exists (select 1 from public.gym_memberships m where m.gym_id=(split_part(name,'/',1))::uuid and m.user_id=(select auth.uid()) and m.status='active'));
