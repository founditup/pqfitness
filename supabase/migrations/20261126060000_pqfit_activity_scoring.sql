-- Client-safe role check; private admin membership remains inaccessible.
create function public.get_my_access() returns table(is_super_admin boolean)
language sql stable security invoker set search_path=''
as $$ select private.is_platform_admin() $$;
revoke all on function public.get_my_access() from public,anon,authenticated;
grant execute on function public.get_my_access() to authenticated;

-- A workout earns points only after an in-progress session for a valid plan is completed.
create function private.validate_workout_session() returns trigger
language plpgsql security definer set search_path=''
as $$ begin
  if new.plan_id is not null and not exists (
    select 1 from public.workout_plans p where p.id=new.plan_id and p.gym_id=new.gym_id
  ) then raise exception 'Workout plan is not in this gym'; end if;
  if tg_op='INSERT' then
    if new.status<>'in_progress' or new.completed_at is not null then
      raise exception 'New sessions must start in progress';
    end if;
  else
    if new.id<>old.id or new.gym_id<>old.gym_id or new.member_id<>old.member_id
       or new.plan_id is distinct from old.plan_id or new.started_at<>old.started_at then
      raise exception 'Workout session identity cannot change';
    end if;
    if old.status<>'in_progress' then raise exception 'Finished sessions cannot change'; end if;
    if new.status not in ('in_progress','completed','abandoned') then
      raise exception 'Invalid session transition';
    end if;
    if new.status='completed' then new.completed_at:=now();
    else new.completed_at:=null; end if;
  end if;
  return new;
end $$;
revoke all on function private.validate_workout_session() from public,anon,authenticated;
create trigger validate_workout_session before insert or update on public.workout_sessions
for each row execute function private.validate_workout_session();

create function private.award_workout_score() returns trigger
language plpgsql security definer set search_path=''
as $$ declare gym_tz text; local_day date;
begin
  if old.status='in_progress' and new.status='completed' and new.plan_id is not null
     and exists(select 1 from public.workout_plans p where p.id=new.plan_id
       and p.gym_id=new.gym_id and p.is_published)
     and exists(select 1 from public.gym_memberships m where m.gym_id=new.gym_id
       and m.user_id=new.member_id and m.role='member' and m.status='active') then
    select timezone into gym_tz from public.gyms where id=new.gym_id;
    local_day:=(now() at time zone gym_tz)::date;
    insert into public.score_events(gym_id,member_id,source,points,idempotency_key,metadata)
    values(new.gym_id,new.member_id,'workout',60,
      'workout:'||new.gym_id||':'||new.member_id||':'||local_day,
      jsonb_build_object('session_id',new.id,'plan_id',new.plan_id))
    on conflict(idempotency_key) do nothing;
  end if;
  return new;
end $$;
revoke all on function private.award_workout_score() from public,anon,authenticated;
create trigger award_workout_score after update on public.workout_sessions
for each row execute function private.award_workout_score();

-- One nutrition award per gym-local day, independent of how many meals are logged.
create function private.award_nutrition_score() returns trigger
language plpgsql security definer set search_path=''
as $$ declare gym_tz text; local_day date;
begin
  select timezone into gym_tz from public.gyms where id=new.gym_id;
  local_day:=(now() at time zone gym_tz)::date;
  if new.logged_on=local_day and exists(
    select 1 from public.gym_memberships m where m.gym_id=new.gym_id
      and m.user_id=new.member_id and m.role='member' and m.status='active'
  ) then
    insert into public.score_events(gym_id,member_id,source,points,idempotency_key,metadata)
    values(new.gym_id,new.member_id,'nutrition',35,
      'nutrition:'||new.gym_id||':'||new.member_id||':'||local_day,
      jsonb_build_object('first_log_id',new.id))
    on conflict(idempotency_key) do nothing;
  end if;
  return new;
end $$;
revoke all on function private.award_nutrition_score() from public,anon,authenticated;
create trigger award_nutrition_score after insert on public.nutrition_logs
for each row execute function private.award_nutrition_score();
