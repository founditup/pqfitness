-- Resolve PL/pgSQL variable/column ambiguity in daily meal assignment.
create or replace function public.prepare_member_meals(p_gym_id uuid) returns integer
language plpgsql security definer set search_path=''
as $$ declare member uuid:=auth.uid(); local_day date; dow integer; goal_key text;
  diet_choice text; meals_for_day jsonb; target_week date; item jsonb; inserted_count integer:=0;
begin
  if member is null or not exists(select 1 from public.gym_memberships m
    where m.gym_id=p_gym_id and m.user_id=member and m.role='member' and m.status='active')
    then raise exception 'Active member required'; end if;
  select (now() at time zone g.timezone)::date into local_day from public.gyms g where g.id=p_gym_id;
  if local_day is null then raise exception 'Gym not found'; end if;
  dow:=extract(isodow from local_day)::integer;
  target_week:=local_day-(dow-1);
  select case when goal in ('muscle_gain','strength') then 'muscle_gain'
              when goal='fat_loss' then 'fat_loss' else 'weight_management' end
    into goal_key from public.member_fitness_profiles
    where gym_id=p_gym_id and member_id=member;
  if goal_key is null then raise exception 'Finish fitness onboarding first'; end if;
  select coalesce(p.diet_type,'vegetarian') into diet_choice from
    (select 1) seed left join public.member_diet_preferences p
    on p.gym_id=p_gym_id and p.member_id=member;
  select d.value->'meals' into meals_for_day from public.diet_weekly_plans w,
    lateral jsonb_array_elements(w.days) d
    where w.goal=goal_key and w.week_start=target_week and (d.value->>'weekday')::integer=dow limit 1;
  if meals_for_day is null then
    select b.meals into meals_for_day from public.diet_baseline_days b
    where b.goal=goal_key and b.weekday=dow;
  end if;
  if meals_for_day is null then raise exception 'Diet template unavailable'; end if;
  for item in select value from jsonb_array_elements(meals_for_day) loop
    insert into public.member_meal_assignments
      (gym_id,member_id,scheduled_date,meal_type,meal_reference,assigned_by)
    values (p_gym_id,member,local_day,item->>'slot',item->>diet_choice,member)
    on conflict(gym_id,member_id,scheduled_date,meal_type) do nothing;
    inserted_count:=inserted_count+1;
  end loop;
  return inserted_count;
end $$;
