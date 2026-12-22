-- Cover the high-traffic FK and access paths introduced by the workout and
-- membership engines. Keep low-cardinality audit-user FKs unindexed for now.
create index if not exists exercise_instances_member_day_idx on public.exercise_instances(member_id,scheduled_date desc);
create index if not exists exercise_instances_version_idx on public.exercise_instances(plan_version_id);
create index if not exists exercise_instances_plan_exercise_idx on public.exercise_instances(plan_exercise_id);
create index if not exists exercise_set_records_gym_idx on public.exercise_set_records(gym_id);
create index if not exists exercise_set_records_correction_idx on public.exercise_set_records(corrected_from_id) where corrected_from_id is not null;
create index if not exists exercise_verifications_session_idx on public.exercise_verifications(session_id);
create index if not exists member_fitness_profiles_member_idx on public.member_fitness_profiles(member_id);
create index if not exists gym_member_records_claim_idx on public.gym_member_records(claim_user_id) where claim_user_id is not null;
create index if not exists member_entitlements_version_idx on public.member_entitlements(plan_version_id) where plan_version_id is not null;
create index if not exists member_entitlements_member_only_idx on public.member_entitlements(gym_member_id,expiry_date desc);
create index if not exists membership_plan_versions_gym_idx on public.membership_plan_versions(gym_id);
create index if not exists membership_plans_version_idx on public.membership_plans(current_version_id) where current_version_id is not null;
create index if not exists workout_plan_exercises_exercise_idx on public.workout_plan_exercises(exercise_id);
create index if not exists workout_plan_versions_gym_idx on public.workout_plan_versions(gym_id);
