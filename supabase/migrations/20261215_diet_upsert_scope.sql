-- PostgREST upsert updates conflict-key columns; permit it while guarding identity.
grant update(id,goal,week_start) on public.diet_weekly_plans to authenticated;
grant update(gym_id,member_id) on public.member_diet_preferences to authenticated;

create or replace function private.validate_diet_week() returns trigger
language plpgsql security definer set search_path=''
as $$ declare day_item jsonb; meal_item jsonb; n integer; seen text[];
begin
  if new.published_by<>auth.uid() then raise exception 'Publisher mismatch'; end if;
  if tg_op='UPDATE' and (new.id,new.goal,new.week_start) is distinct from (old.id,old.goal,old.week_start)
    then raise exception 'Create a new weekly version instead'; end if;
  for n in 0..6 loop
    day_item:=new.days->n;
    if jsonb_typeof(day_item)<>'object' or (day_item->>'weekday')::integer<>n+1 or
       jsonb_typeof(day_item->'meals')<>'array' or jsonb_array_length(day_item->'meals')<>8
       then raise exception 'Each weekday needs eight meals'; end if;
    seen:=array[]::text[];
    for meal_item in select value from jsonb_array_elements(day_item->'meals') loop
      if meal_item->>'slot' not in ('early_morning','breakfast','mid_morning','lunch','pre_workout','post_workout','dinner','bedtime')
         or meal_item->>'slot'=any(seen)
         or char_length(coalesce(meal_item->>'vegetarian','')) not between 2 and 300
         or char_length(coalesce(meal_item->>'non_vegetarian','')) not between 2 and 300
         then raise exception 'Invalid or repeated meal slot'; end if;
      seen:=array_append(seen,meal_item->>'slot');
    end loop;
  end loop;
  new.published_at:=clock_timestamp();
  return new;
end $$;

create function private.guard_diet_preference_identity() returns trigger
language plpgsql security definer set search_path=''
as $$ begin
  if (new.gym_id,new.member_id) is distinct from (old.gym_id,old.member_id)
    then raise exception 'Diet preference identity cannot change'; end if;
  new.updated_at:=clock_timestamp();
  return new;
end $$;
revoke all on function private.guard_diet_preference_identity() from public,anon,authenticated;
create trigger guard_diet_preference_identity before update on public.member_diet_preferences
  for each row execute function private.guard_diet_preference_identity();
