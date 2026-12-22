alter table public.member_fitness_profiles add column onboarding_details jsonb not null default '{}'::jsonb check(jsonb_typeof(onboarding_details)='object');
