-- Trainer-approved, plan-based challenge definitions. Verified exercise events drive progress in a follow-up view.
create table public.member_challenges (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references public.gyms(id) on delete cascade,
  member_id uuid not null references auth.users(id) on delete cascade,
  plan_id uuid not null references public.workout_plans(id) on delete cascade,
  title text not null check(length(title) between 4 and 120),
  category text not null default 'consistency' check(category in ('consistency','volume','exercise_performance','strength','balance','personal_best')),
  target_verified_exercises integer not null check(target_verified_exercises between 1 and 5000),
  starts_on date not null,
  ends_on date not null,
  status text not null default 'draft' check(status in ('draft','active','paused','completed','expired','cancelled')),
  created_by uuid not null references auth.users(id),
  approved_by uuid references auth.users(id),
  approved_at timestamptz,
  paused_reason text,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint member_challenge_dates check(ends_on >= starts_on),
  foreign key(gym_id,member_id) references public.gym_memberships(gym_id,user_id)
);
create index member_challenge_member_idx on public.member_challenges(member_id,starts_on desc);
create index member_challenge_trainer_idx on public.member_challenges(created_by,created_at desc);
alter table public.member_challenges enable row level security;
revoke all on public.member_challenges from anon,authenticated;
grant select, insert(gym_id,member_id,plan_id,title,category,target_verified_exercises,starts_on,ends_on),
  update(title,category,target_verified_exercises,starts_on,ends_on,status,paused_reason)
  on public.member_challenges to authenticated;
create policy member_challenges_read on public.member_challenges for select to authenticated
using (
  (member_id=(select auth.uid()) and status in ('active','paused','completed','expired'))
  or (select private.has_gym_role(gym_id,array['owner']))
  or ((select private.has_gym_role(gym_id,array['trainer'])) and exists (
    select 1 from public.trainer_assignments a where a.gym_id=member_challenges.gym_id
      and a.member_id=member_challenges.member_id and a.trainer_id=(select auth.uid())
  ))
);
create policy member_challenges_trainer_insert on public.member_challenges for insert to authenticated
with check ((select private.has_gym_role(gym_id,array['trainer'])) and exists (
  select 1 from public.trainer_assignments a where a.gym_id=member_challenges.gym_id
    and a.member_id=member_challenges.member_id and a.trainer_id=(select auth.uid())
));
create policy member_challenges_trainer_update on public.member_challenges for update to authenticated
using ((select private.has_gym_role(gym_id,array['trainer'])) and exists (
  select 1 from public.trainer_assignments a where a.gym_id=member_challenges.gym_id
    and a.member_id=member_challenges.member_id and a.trainer_id=(select auth.uid())
))
with check ((select private.has_gym_role(gym_id,array['trainer'])) and exists (
  select 1 from public.trainer_assignments a where a.gym_id=member_challenges.gym_id
    and a.member_id=member_challenges.member_id and a.trainer_id=(select auth.uid())
));

create function private.validate_member_challenge() returns trigger
language plpgsql security definer set search_path=''
as $$ begin
  if tg_op='INSERT' then
    if not exists(select 1 from public.gym_memberships m where m.gym_id=new.gym_id and m.user_id=new.member_id and m.role='member' and m.status='active') then
      raise exception 'An active member is required'; end if;
    if not exists(select 1 from public.workout_plans p where p.id=new.plan_id and p.gym_id=new.gym_id and p.is_published) then
      raise exception 'Use a published workout plan from this gym'; end if;
    new.created_by:=auth.uid();new.status:='draft';new.approved_by:=null;new.approved_at:=null;new.completed_at:=null;
  else
    if old.gym_id is distinct from new.gym_id or old.member_id is distinct from new.member_id or old.plan_id is distinct from new.plan_id then
      raise exception 'Challenge identity and plan are immutable'; end if;
    if old.status in ('completed','expired','cancelled') then raise exception 'This challenge is final'; end if;
    if old.status='draft' and new.status not in ('draft','active','cancelled') then raise exception 'Invalid challenge transition'; end if;
    if old.status='active' and new.status not in ('active','paused','cancelled') then raise exception 'Invalid challenge transition'; end if;
    if old.status='paused' and new.status not in ('paused','active','cancelled') then raise exception 'Invalid challenge transition'; end if;
    if old.status<>'draft' and (old.title is distinct from new.title or old.category is distinct from new.category or old.target_verified_exercises is distinct from new.target_verified_exercises or old.starts_on is distinct from new.starts_on or old.ends_on is distinct from new.ends_on) then
      raise exception 'Pause and replace an active challenge to revise its target'; end if;
    if new.status='active' and old.status<>'active' then new.approved_by:=auth.uid();new.approved_at:=now(); end if;
    if new.status='paused' and nullif(trim(new.paused_reason),'') is null then raise exception 'A pause reason is required'; end if;
  end if;
  new.updated_at:=now();return new;
end $$;
revoke all on function private.validate_member_challenge() from public,anon,authenticated;
create trigger validate_member_challenge before insert or update on public.member_challenges
for each row execute function private.validate_member_challenge();

create table public.trainer_progress_reviews (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references public.gyms(id) on delete cascade,
  member_id uuid not null references auth.users(id) on delete cascade,
  trainer_id uuid not null references auth.users(id),
  period_start date not null,
  period_end date not null,
  observations text not null check(length(observations) between 3 and 2000),
  recommendations text check(length(recommendations)<=2000),
  next_review_at date,
  created_at timestamptz not null default now(),
  constraint trainer_review_dates check(period_end>=period_start),
  foreign key(gym_id,member_id) references public.gym_memberships(gym_id,user_id)
);
create index trainer_progress_reviews_member_idx on public.trainer_progress_reviews(member_id,created_at desc);
alter table public.trainer_progress_reviews enable row level security;
revoke all on public.trainer_progress_reviews from anon,authenticated;
grant select,insert(gym_id,member_id,trainer_id,period_start,period_end,observations,recommendations,next_review_at) on public.trainer_progress_reviews to authenticated;
create policy trainer_progress_reviews_read on public.trainer_progress_reviews for select to authenticated
using ((select private.has_gym_role(gym_id,array['owner'])) or
  (trainer_id=(select auth.uid()) and (select private.has_gym_role(gym_id,array['trainer']))));
create policy trainer_progress_reviews_insert on public.trainer_progress_reviews for insert to authenticated
with check (trainer_id=(select auth.uid()) and (select private.has_gym_role(gym_id,array['trainer'])) and exists (
  select 1 from public.trainer_assignments a where a.gym_id=trainer_progress_reviews.gym_id
    and a.member_id=trainer_progress_reviews.member_id and a.trainer_id=(select auth.uid())
));
