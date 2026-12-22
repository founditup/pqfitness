-- Set history retains variation, unit, load context and source so unlike performances are never compared.
create view public.exercise_performance_history with (security_invoker=true) as
select r.id as record_id,i.gym_id,i.member_id,i.exercise_id,i.exercise_name_snapshot,
  i.plan_version_id,i.session_id,i.id as exercise_instance_id,i.scheduled_date,
  r.set_number,r.actual_reps,r.actual_load,r.load_unit,r.load_context,
  r.duration_seconds,r.distance_meters,r.variation,r.entry_source,r.verification_status,
  r.corrected_from_id,r.recorded_by,r.verified_by,r.verified_at,r.created_at
from public.exercise_set_records r
join public.exercise_instances i on i.id=r.instance_id and i.gym_id=r.gym_id;
revoke all on public.exercise_performance_history from anon,authenticated;
grant select on public.exercise_performance_history to authenticated;

-- A load record is comparable only within the same exercise, variation, unit,
-- loading convention and verification class. Self-reported records stay distinct.
create view public.exercise_load_records with (security_invoker=true) as
select distinct on (member_id,exercise_id,coalesce(variation,''),coalesce(load_unit,''),coalesce(load_context,''),verification_status)
  record_id,gym_id,member_id,exercise_id,exercise_name_snapshot,plan_version_id,session_id,
  exercise_instance_id,variation,load_unit,load_context,actual_load as best_load,
  actual_reps as reps_at_best_load,entry_source,verification_status,verified_by,verified_at,created_at
from public.exercise_performance_history
where actual_load is not null and verification_status in ('pending','verified')
order by member_id,exercise_id,coalesce(variation,''),coalesce(load_unit,''),coalesce(load_context,''),verification_status,
  actual_load desc,created_at desc;
revoke all on public.exercise_load_records from anon,authenticated;
grant select on public.exercise_load_records to authenticated;
