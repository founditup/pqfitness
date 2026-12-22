-- Current truth is the unique verified exercise instance, never a client-supplied progress increment.
create view public.member_challenge_progress with (security_invoker=true) as
select c.id,c.gym_id,c.member_id,c.plan_id,c.title,c.category,c.target_verified_exercises,
  c.starts_on,c.ends_on,c.status,c.approved_at,c.completed_at,c.created_at,
  count(distinct i.id)::integer as verified_exercises,
  least(100,round(count(distinct i.id)::numeric*100/c.target_verified_exercises))::integer as percent_complete,
  case when c.status='active' and count(distinct i.id)>=c.target_verified_exercises then 'completed'
       when c.status='active' and timezone(g.timezone,now())::date>c.ends_on then 'expired'
       else c.status end as effective_status
from public.member_challenges c
join public.gyms g on g.id=c.gym_id
left join public.workout_plan_versions v on v.gym_id=c.gym_id and v.plan_id=c.plan_id
left join public.exercise_instances i on i.gym_id=c.gym_id and i.member_id=c.member_id
  and i.plan_version_id=v.id and i.scheduled_date between c.starts_on and c.ends_on
  and i.status='verified_completed' and i.verified_by is not null and i.verified_at is not null
group by c.id,g.timezone;
revoke all on public.member_challenge_progress from anon,authenticated;
grant select on public.member_challenge_progress to authenticated;

create or replace function private.validate_member_challenge() returns trigger
language plpgsql security definer set search_path=''
as $$ declare verified_count integer; begin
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
    if old.status='active' and new.status not in ('active','paused','cancelled','completed') then raise exception 'Invalid challenge transition'; end if;
    if old.status='paused' and new.status not in ('paused','active','cancelled') then raise exception 'Invalid challenge transition'; end if;
    if old.status<>'draft' and (old.title is distinct from new.title or old.category is distinct from new.category or old.target_verified_exercises is distinct from new.target_verified_exercises or old.starts_on is distinct from new.starts_on or old.ends_on is distinct from new.ends_on) then
      raise exception 'Pause and replace an active challenge to revise its target'; end if;
    if new.status='active' and old.status<>'active' then new.approved_by:=auth.uid();new.approved_at:=now(); end if;
    if new.status='completed' then
      select count(distinct i.id)::integer into verified_count
      from public.exercise_instances i join public.workout_plan_versions v on v.id=i.plan_version_id
      where i.gym_id=new.gym_id and i.member_id=new.member_id and v.plan_id=new.plan_id
        and i.scheduled_date between new.starts_on and new.ends_on
        and i.status='verified_completed' and i.verified_by is not null and i.verified_at is not null;
      if verified_count<new.target_verified_exercises then raise exception 'Challenge target is not verified'; end if;
      new.completed_at:=now();
    end if;
    new.created_by:=old.created_by;
  end if;
  new.updated_at:=now();return new;
end $$;

create function private.complete_challenge_from_exercise() returns trigger
language plpgsql security definer set search_path=''
as $$ begin
  if new.status='verified_completed' and new.verified_by is not null and new.verified_at is not null
     and old.status is distinct from new.status then
    update public.member_challenges c set status='completed'
    where c.gym_id=new.gym_id and c.member_id=new.member_id and c.status='active'
      and new.scheduled_date between c.starts_on and c.ends_on
      and exists(select 1 from public.workout_plan_versions v where v.id=new.plan_version_id and v.plan_id=c.plan_id)
      and (select count(distinct i.id) from public.exercise_instances i
           join public.workout_plan_versions v on v.id=i.plan_version_id
           where i.gym_id=c.gym_id and i.member_id=c.member_id and v.plan_id=c.plan_id
             and i.scheduled_date between c.starts_on and c.ends_on
             and i.status='verified_completed' and i.verified_by is not null and i.verified_at is not null)
          >= c.target_verified_exercises;
  end if;
  return new;
end $$;
revoke all on function private.complete_challenge_from_exercise() from public,anon,authenticated;
create trigger complete_challenge_from_exercise after update of status,verified_at on public.exercise_instances
for each row execute function private.complete_challenge_from_exercise();
