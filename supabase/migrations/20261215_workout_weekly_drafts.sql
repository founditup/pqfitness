-- Explainable weekly recommendations: members see a draft immediately; an assigned
-- trainer (or owner) must publish it before it can become an executable workout.
insert into public.exercise_library(gym_id,name,exercise_type,primary_muscle,movement_pattern,equipment,difficulty,instructions)
select null,v.name,v.exercise_type,v.muscle,v.pattern,v.equipment,v.difficulty,v.instructions
from (values
 ('Goblet Squat','strength','quadriceps','squat',array['dumbbell'],'beginner','Hold one dumbbell at chest height. Sit between the hips, keep heels down, then stand tall. Stop if your knees or back hurt.'),
 ('Reverse Lunge','strength','quadriceps','lunge',array['bodyweight'],'beginner','Step back and lower under control. Keep the front knee tracking over the foot. Return to standing before switching sides.'),
 ('Romanian Deadlift','strength','hamstrings','hinge',array['dumbbell'],'intermediate','Keep the weights close to the legs, soften the knees and hinge at the hips. Stop when the back can no longer stay neutral.'),
 ('Step-up','strength','glutes','lunge',array['bodyweight'],'beginner','Use a stable low step. Drive through the leading foot and lower slowly. Alternate legs; do not push off the trailing foot.'),
 ('Calf Raise','strength','calves','raise',array['bodyweight'],'beginner','Stand with a hand near support. Rise onto the balls of the feet, pause, and lower with control.'),
 ('Dumbbell Chest Press','strength','chest','push',array['dumbbell'],'beginner','Lie on a stable bench. Keep wrists over elbows and lower the weights to a comfortable depth before pressing up.'),
 ('Incline Push-up','strength','chest','push',array['bodyweight'],'beginner','Place hands on a stable raised surface. Keep body straight and lower chest toward the surface, then press away.'),
 ('Lat Pulldown','strength','back','pull',array['cable'],'beginner','Sit tall and pull the handle toward upper chest by driving elbows down. Avoid swinging or pulling behind the neck.'),
 ('Seated Cable Row','strength','back','pull',array['cable'],'beginner','Brace the torso. Pull the handle toward lower ribs and squeeze shoulder blades without leaning far backward.'),
 ('Band Row','strength','back','pull',array['band'],'beginner','Anchor a band securely. Pull elbows toward ribs, pause, and return slowly while keeping shoulders relaxed.'),
 ('Dumbbell Lateral Raise','strength','shoulders','raise',array['dumbbell'],'intermediate','Raise light dumbbells to shoulder height with soft elbows. Keep the neck relaxed and lower under control.'),
 ('Biceps Curl','strength','biceps','pull',array['dumbbell'],'beginner','Keep elbows near the ribs. Curl without swinging, pause, and lower slowly.'),
 ('Triceps Pressdown','strength','triceps','push',array['cable'],'beginner','Keep elbows by the sides. Straighten the arms without moving the shoulders, then return under control.'),
 ('Dead Bug','mobility','core','brace',array['bodyweight'],'beginner','Lie on your back with knees and arms raised. Extend opposite arm and leg slowly while keeping the lower back comfortable.'),
 ('Bird Dog','mobility','core','brace',array['bodyweight'],'beginner','From hands and knees, reach one arm and the opposite leg. Keep hips level and return slowly.'),
 ('Side Plank','strength','core','brace',array['bodyweight'],'intermediate','Support the body on one forearm and the side of one foot or knee. Keep hips lifted and breathe normally.'),
 ('Stationary Bike','cardio','legs','locomotion',array['bike'],'beginner','Adjust the seat so the knee stays slightly bent at the bottom. Pedal at a pace that allows conversation.'),
 ('Treadmill Walk','cardio','legs','locomotion',array['treadmill'],'beginner','Begin at an easy pace. Walk naturally without gripping the rails; increase speed only if comfortable.'),
 ('Dynamic Warm-up','warmup','full body','mobility',array['bodyweight'],'beginner','Move gently through shoulder circles, hip hinges and marching for five minutes. Do not force a painful range.'),
 ('Easy Cool-down','cooldown','full body','mobility',array['bodyweight'],'beginner','Walk slowly, breathe steadily and use gentle range of motion for three to five minutes.')
) as v(name,exercise_type,muscle,pattern,equipment,difficulty,instructions)
where not exists(select 1 from public.exercise_library e where e.gym_id is null and e.name=v.name);

create table if not exists public.member_workout_recommendations (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references public.gyms(id) on delete cascade,
  member_id uuid not null references auth.users(id) on delete cascade,
  planned_date date not null,
  plan_id uuid not null references public.workout_plans(id) on delete cascade,
  status text not null default 'awaiting_review' check (status in ('awaiting_review','approved','superseded')),
  focus_label text not null,
  created_at timestamptz not null default now(),
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  unique(gym_id,member_id,planned_date),
  foreign key(gym_id,member_id) references public.member_fitness_profiles(gym_id,member_id) on delete cascade
);
create index if not exists member_workout_recommendations_queue_idx on public.member_workout_recommendations(gym_id,status,planned_date);
alter table public.member_workout_recommendations enable row level security;
create policy workout_recommendation_read on public.member_workout_recommendations for select to authenticated using(
 member_id=(select auth.uid()) or (select private.has_gym_role(gym_id,array['owner'])) or
 ((select private.has_gym_role(gym_id,array['trainer'])) and exists(select 1 from public.trainer_assignments a where a.gym_id=member_workout_recommendations.gym_id and a.member_id=member_workout_recommendations.member_id and a.trainer_id=(select auth.uid())))
);
revoke all on public.member_workout_recommendations from anon,authenticated;
grant select on public.member_workout_recommendations to authenticated;

-- A member may read only the draft generated for their own profile. Draft writes
-- remain staff-controlled and publication runs through the guarded RPC below.
create policy generated_draft_plan_read on public.workout_plans for select to authenticated using(
 exists(select 1 from public.member_workout_recommendations r where r.plan_id=workout_plans.id and r.member_id=(select auth.uid()))
);
create policy generated_draft_version_read on public.workout_plan_versions for select to authenticated using(
 exists(select 1 from public.member_workout_recommendations r where r.plan_id=workout_plan_versions.plan_id and r.member_id=(select auth.uid()))
);
create policy generated_draft_exercises_read on public.workout_plan_exercises for select to authenticated using(
 exists(select 1 from public.workout_plan_versions v join public.member_workout_recommendations r on r.plan_id=v.plan_id where v.id=workout_plan_exercises.version_id and r.member_id=(select auth.uid()))
);

create or replace function private.generate_member_workout_week(p_gym_id uuid,p_member_id uuid)
returns integer language plpgsql security definer set search_path=''
as $$
declare f public.member_fitness_profiles%rowtype; gym_tz text; local_day date; training_date date;
 day_no integer; slot_no integer; focus_name text; new_plan uuid; new_version uuid; inserted_count integer; created_count integer:=0;
begin
 if auth.uid() is distinct from p_member_id then raise exception 'Only the member can generate their plan'; end if;
 if not exists(select 1 from public.gym_memberships m where m.gym_id=p_gym_id and m.user_id=p_member_id and m.role='member' and m.status='active') then raise exception 'Active gym membership required'; end if;
 select * into f from public.member_fitness_profiles where gym_id=p_gym_id and member_id=p_member_id;
 if f.member_id is null then return 0; end if;
 select timezone into gym_tz from public.gyms where id=p_gym_id;
 if gym_tz is null then raise exception 'Gym not found'; end if;
 local_day:=(now() at time zone gym_tz)::date;
 perform pg_advisory_xact_lock(hashtextextended(p_gym_id::text||':'||p_member_id::text,0));
 for day_no in 0..6 loop
   training_date:=local_day+day_no;
   if not extract(isodow from training_date)::integer=any(f.workout_weekdays) then continue; end if;
   if exists(select 1 from public.member_workout_recommendations r where r.gym_id=p_gym_id and r.member_id=p_member_id and r.planned_date=training_date)
      or exists(select 1 from public.member_workout_assignments a where a.gym_id=p_gym_id and a.member_id=p_member_id and a.scheduled_date=training_date and a.completed_at is null) then continue; end if;
   select count(*) into slot_no from unnest(f.workout_weekdays) d where d<=extract(isodow from training_date)::integer;
   focus_name:=case
     when f.days_per_week<=3 then 'Full body'
     when f.days_per_week=4 then case when slot_no%2=1 then 'Upper body' else 'Lower body' end
     when f.days_per_week=5 then (array['Push','Pull','Lower body','Upper body','Conditioning'])[slot_no]
     else (array['Push','Pull','Lower body','Upper body','Conditioning','Full body','Mobility'])[least(slot_no,7)] end;
   insert into public.workout_plans(gym_id,title,description,duration_minutes,difficulty,is_published,created_by)
    values(p_gym_id,focus_name||' · '||to_char(training_date,'Dy DD Mon'),'System recommendation based on selected days, goal and body focus. Trainer review required.',f.session_minutes,f.experience,false,p_member_id)
    returning id into new_plan;
   insert into public.workout_plan_versions(gym_id,plan_id) values(p_gym_id,new_plan) returning id into new_version;
   with candidates as (
     select e.id,e.exercise_type,e.primary_muscle,e.instructions,e.name,
       row_number() over(partition by e.primary_muscle order by e.difficulty,e.name) as muscle_rank,
       case when focus_name in ('Upper body','Push') and e.primary_muscle in ('chest','shoulders','triceps','biceps','back') then 0
            when focus_name='Pull' and e.primary_muscle in ('back','biceps','core') then 0
            when focus_name='Lower body' and e.primary_muscle in ('quadriceps','hamstrings','glutes','calves','core') then 0
            when focus_name='Conditioning' and e.exercise_type in ('cardio','mobility') then 0
            when focus_name='Mobility' and e.exercise_type in ('mobility','warmup','cooldown') then 0
            when focus_name='Full body' and e.primary_muscle in ('chest','back','quadriceps','glutes','core','legs') then 0 else 1 end as split_rank,
       case when exists(select 1 from unnest(f.focus_parts) part where lower(part) like '%'||e.primary_muscle||'%') then 0 else 1 end as preference_rank
     from public.exercise_library e
     where e.is_active and (e.gym_id is null or e.gym_id=p_gym_id)
       and (f.experience<>'beginner' or e.difficulty='beginner')
       and (cardinality(f.equipment)=0 or e.equipment<@f.equipment or e.equipment<@array['bodyweight']::text[])
   ), ranked as (
     select c.*,row_number() over(order by c.split_rank,c.preference_rank,c.muscle_rank,md5(c.id::text||training_date::text)) as position
     from candidates c where c.muscle_rank<=2
   )
   insert into public.workout_plan_exercises(gym_id,version_id,exercise_id,sequence,sets_target,reps_target,rest_seconds,instructions,pq_eligible)
    select p_gym_id,new_version,id,position,
      case when exercise_type in ('cardio','warmup','cooldown','mobility') then 1 when f.experience='beginner' then 2 else 3 end,
      case when exercise_type='cardio' then '10 min' when exercise_type in ('warmup','cooldown') then '5 min' when exercise_type='mobility' then '30 sec each side' else '8-12' end,
      case when exercise_type='strength' then 90 else 30 end,
      instructions,exercise_type in ('strength','cardio')
    from ranked where position<=6;
   get diagnostics inserted_count=row_count;
   if inserted_count<5 then raise exception 'Approved exercise library needs at least five compatible exercises'; end if;
   insert into public.member_workout_recommendations(gym_id,member_id,planned_date,plan_id,focus_label)
    values(p_gym_id,p_member_id,training_date,new_plan,focus_name);
   created_count:=created_count+1;
 end loop;
 return created_count;
end $$;
revoke all on function private.generate_member_workout_week(uuid,uuid) from public,anon,authenticated;
create or replace function public.ensure_member_training_week(p_gym_id uuid)
returns integer language plpgsql security definer set search_path=''
as $$ begin return private.generate_member_workout_week(p_gym_id,auth.uid()); end $$;
revoke all on function public.ensure_member_training_week(uuid) from public,anon;
grant execute on function public.ensure_member_training_week(uuid) to authenticated;
create or replace function private.generate_member_workout_on_profile() returns trigger
language plpgsql security definer set search_path=''
as $$ begin perform private.generate_member_workout_week(new.gym_id,new.member_id); return new; end $$;
revoke all on function private.generate_member_workout_on_profile() from public,anon,authenticated;
create trigger generate_member_workout_on_profile after insert on public.member_fitness_profiles
for each row execute function private.generate_member_workout_on_profile();

create or replace function public.approve_member_workout(p_recommendation_id uuid)
returns uuid language plpgsql security definer set search_path=''
as $$
declare rec public.member_workout_recommendations%rowtype; version_id uuid; actor uuid:=auth.uid();
begin
 if actor is null then raise exception 'Sign in required'; end if;
 select * into rec from public.member_workout_recommendations where id=p_recommendation_id for update;
 if rec.id is null or rec.status<>'awaiting_review' then raise exception 'Draft not awaiting review'; end if;
 if not (private.has_gym_role(rec.gym_id,array['owner']) or
  (private.has_gym_role(rec.gym_id,array['trainer']) and exists(select 1 from public.trainer_assignments a where a.gym_id=rec.gym_id and a.trainer_id=actor and a.member_id=rec.member_id))) then raise exception 'Assigned trainer or owner required'; end if;
 if rec.planned_date<(now() at time zone (select timezone from public.gyms where id=rec.gym_id))::date then raise exception 'Past recommendation cannot be assigned'; end if;
 select id into version_id from public.workout_plan_versions where plan_id=rec.plan_id and status='draft' order by version_no desc limit 1;
 if version_id is null then raise exception 'Editable plan version missing'; end if;
 update public.workout_plan_versions set status='published' where id=version_id;
 update public.workout_plans set is_published=true where id=rec.plan_id;
 insert into public.member_workout_assignments(gym_id,member_id,plan_id,scheduled_date)
 values(rec.gym_id,rec.member_id,rec.plan_id,rec.planned_date);
 update public.member_workout_recommendations set status='approved',reviewed_by=actor,reviewed_at=now() where id=rec.id;
 return rec.plan_id;
end $$;
revoke all on function public.approve_member_workout(uuid) from public,anon;
grant execute on function public.approve_member_workout(uuid) to authenticated;
