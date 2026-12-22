-- Transactional integration test: all fixtures roll back. Runs as authenticated roles.
begin;
create temp table qa_ids as select gen_random_uuid() owner,gen_random_uuid() trainer,gen_random_uuid() member,gen_random_uuid() outsider,gen_random_uuid() gym,gen_random_uuid() slot,gen_random_uuid() plan,gen_random_uuid() version;
grant select on qa_ids to authenticated;
insert into auth.users(id,aud,role,email,raw_user_meta_data) select actor,'authenticated','authenticated',actor::text||'@example.invalid','{"display_name":"PQFit transaction test"}'::jsonb from qa_ids cross join lateral unnest(array[owner,trainer,member,outsider]) actor;
insert into public.gyms(id,name,slug) select gym,'PQFit rollback QA',gym::text from qa_ids;
insert into public.gym_memberships(gym_id,user_id,role) select gym,owner,'owner' from qa_ids union all select gym,trainer,'trainer' from qa_ids union all select gym,member,'member' from qa_ids;
set local role authenticated;
select set_config('request.jwt.claims',jsonb_build_object('sub',owner,'role','authenticated')::text,true) from qa_ids;
insert into public.trainer_assignments(gym_id,trainer_id,member_id) select gym,trainer,member from qa_ids;
insert into public.gym_slots(id,gym_id,starts_at,ends_at,capacity) select slot,gym,now()+interval '1 day',now()+interval '25 hours',1 from qa_ids;
select set_config('request.jwt.claims',jsonb_build_object('sub',member,'role','authenticated')::text,true) from qa_ids;
insert into public.slot_bookings(gym_id,slot_id,user_id) select gym,slot,member from qa_ids;
do $$ begin
 if (select available from public.get_slot_availability((select gym from qa_ids)) where slot_id=(select slot from qa_ids))<>0 then raise exception 'Capacity count failed'; end if;
end $$;
update public.slot_bookings set status='cancelled' where slot_id=(select slot from qa_ids);
update public.slot_bookings set status='confirmed' where slot_id=(select slot from qa_ids);
insert into public.member_fitness_profiles(gym_id,member_id,days_per_week,workout_weekdays,preferred_weekdays,session_minutes) select gym,member,7,array[1,2,3,4,5,6,7],array[1,2,3,4,5,6,7],45 from qa_ids;
select set_config('request.jwt.claims',jsonb_build_object('sub',trainer,'role','authenticated')::text,true) from qa_ids;
insert into public.workout_plans(id,gym_id,title,is_published,created_by) select plan,gym,'QA assigned workout',true,trainer from qa_ids;
insert into public.workout_plan_versions(gym_id,plan_id) select gym,plan from qa_ids;
insert into public.workout_plan_exercises(gym_id,version_id,exercise_id,sequence,sets_target) select gym,(select id from public.workout_plan_versions where plan_id=qa_ids.plan),(select id from public.exercise_library where is_active limit 1),1,1 from qa_ids;
update public.workout_plan_versions set status='published' where plan_id=(select plan from qa_ids);
insert into public.member_workout_assignments(gym_id,member_id,plan_id) select gym,member,plan from qa_ids;
select set_config('request.jwt.claims',jsonb_build_object('sub',member,'role','authenticated')::text,true) from qa_ids;
insert into public.workout_sessions(gym_id,member_id,plan_id) select gym,member,plan from qa_ids;
insert into public.exercise_set_records(gym_id,instance_id,set_number,actual_reps) select gym_id,id,1,10 from public.exercise_instances where gym_id=(select gym from qa_ids);
update public.exercise_instances set status='awaiting_trainer' where gym_id=(select gym from qa_ids);
do $$ begin
 begin
 update public.exercise_instances set status='verified_completed' where gym_id=(select gym from qa_ids);
 raise exception 'TEST FAILED: member self-verified';
 exception when others then if sqlerrm='TEST FAILED: member self-verified' then raise; end if; end;
end $$;
select set_config('request.jwt.claims',jsonb_build_object('sub',trainer,'role','authenticated')::text,true) from qa_ids;
update public.exercise_set_records set verification_status='verified' where gym_id=(select gym from qa_ids);
update public.exercise_instances set status='verified_completed' where gym_id=(select gym from qa_ids);
do $$ begin
 if (select total_verified_exercises from public.member_character_progress where gym_id=(select gym from qa_ids) and member_id=(select member from qa_ids)) is distinct from 1 then raise exception 'Verified exercise did not advance character'; end if;
end $$;
select set_config('request.jwt.claims',jsonb_build_object('sub',owner,'role','authenticated')::text,true) from qa_ids;
do $$ begin
 if (select count(*) from public.slot_bookings where gym_id=(select gym from qa_ids) and status='confirmed')<>1 then raise exception 'Owner cannot see reservation'; end if;
 if (select count(*) from public.exercise_instances where gym_id=(select gym from qa_ids) and status='verified_completed')<>1 then raise exception 'Owner cannot see verified exercise'; end if;
end $$;
select set_config('request.jwt.claims',jsonb_build_object('sub',outsider,'role','authenticated')::text,true) from qa_ids;
do $$ begin
 if exists(select 1 from public.slot_bookings where gym_id=(select gym from qa_ids)) then raise exception 'Outsider can read bookings'; end if;
 if exists(select 1 from public.exercise_instances where gym_id=(select gym from qa_ids)) then raise exception 'Outsider can read exercises'; end if;
end $$;
reset role;
rollback;
select 'PASS: owner slot + trainer assignment, member booking/cancel/rebook + set logging, trainer verification + character credit, owner visibility, outsider isolation. Fixtures rolled back.' as result;
