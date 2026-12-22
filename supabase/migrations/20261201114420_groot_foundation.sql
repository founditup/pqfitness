-- GROOT V1 consent and private in-app inbox foundation. Delivery is not enabled by this schema.
create table public.groot_user_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  master_opt_in boolean not null default false,
  timezone text not null default 'Asia/Kolkata' check (length(timezone) between 3 and 80),
  quiet_hours_start time not null default time '21:00',
  quiet_hours_end time not null default time '08:00',
  daily_cap smallint not null default 4 check (daily_cap between 0 and 4),
  pause_until timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.groot_user_settings enable row level security;
revoke all on public.groot_user_settings from anon, authenticated;
grant select, insert(user_id,master_opt_in,timezone,quiet_hours_start,quiet_hours_end,daily_cap,pause_until), update(master_opt_in,timezone,quiet_hours_start,quiet_hours_end,daily_cap,pause_until) on public.groot_user_settings to authenticated;
create policy groot_settings_own_select on public.groot_user_settings for select to authenticated using (user_id=(select auth.uid()));
create policy groot_settings_own_insert on public.groot_user_settings for insert to authenticated with check (user_id=(select auth.uid()));
create policy groot_settings_own_update on public.groot_user_settings for update to authenticated using (user_id=(select auth.uid())) with check (user_id=(select auth.uid()));

create table public.groot_category_preferences (
  user_id uuid not null references auth.users(id) on delete cascade,
  category text not null check (category in ('workout','meal','hydration','challenge','achievement','progress','membership','operations')),
  enabled boolean not null default false,
  preferred_time time,
  cooldown_minutes integer not null default 120 check (cooldown_minutes between 0 and 10080),
  updated_at timestamptz not null default now(),
  primary key (user_id,category)
);
alter table public.groot_category_preferences enable row level security;
revoke all on public.groot_category_preferences from anon, authenticated;
grant select, insert(user_id,category,enabled,preferred_time,cooldown_minutes), update(enabled,preferred_time,cooldown_minutes) on public.groot_category_preferences to authenticated;
create policy groot_preferences_own_select on public.groot_category_preferences for select to authenticated using (user_id=(select auth.uid()));
create policy groot_preferences_own_insert on public.groot_category_preferences for insert to authenticated with check (user_id=(select auth.uid()));
create policy groot_preferences_own_update on public.groot_category_preferences for update to authenticated using (user_id=(select auth.uid())) with check (user_id=(select auth.uid()));

create table public.groot_consent_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  consent_action text not null check (consent_action in ('opt_in','opt_out')),
  policy_version text not null default 'v1.0',
  channel text not null default 'push' check (channel='push'),
  source text not null default 'in_app',
  occurred_at timestamptz not null default now()
);
create index groot_consent_user_time_idx on public.groot_consent_events(user_id,occurred_at desc);
alter table public.groot_consent_events enable row level security;
revoke all on public.groot_consent_events from anon, authenticated;
grant select on public.groot_consent_events to authenticated;
create policy groot_consent_own_read on public.groot_consent_events for select to authenticated using (user_id=(select auth.uid()));

create table public.groot_notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  gym_id uuid references public.gyms(id) on delete cascade,
  category text not null check (category in ('workout','meal','hydration','challenge','achievement','progress','membership','operations')),
  title text not null check (length(title) between 1 and 120),
  body text not null check (length(body) between 1 and 500),
  source_ref text,
  idempotency_key text not null unique,
  status text not null default 'created' check (status in ('created','sent','failed','expired')),
  created_at timestamptz not null default now(),
  sent_at timestamptz,
  opened_at timestamptz,
  expires_at timestamptz
);
create index groot_notifications_user_time_idx on public.groot_notifications(user_id,created_at desc);
alter table public.groot_notifications enable row level security;
revoke all on public.groot_notifications from anon, authenticated;
grant select, update(opened_at) on public.groot_notifications to authenticated;
create policy groot_notifications_own_read on public.groot_notifications for select to authenticated using (user_id=(select auth.uid()));
create policy groot_notifications_own_open on public.groot_notifications for update to authenticated using (user_id=(select auth.uid())) with check (user_id=(select auth.uid()));

create table private.groot_notification_jobs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  gym_id uuid references public.gyms(id) on delete cascade,
  category text not null,
  source_event_id text not null,
  idempotency_key text not null unique,
  scheduled_for timestamptz not null,
  expires_at timestamptz not null,
  status text not null default 'queued' check (status in ('queued','suppressed','sent','failed','cancelled')),
  suppression_reason text,
  created_at timestamptz not null default now(),
  constraint groot_job_time_order check (expires_at > scheduled_for)
);
create index groot_jobs_due_idx on private.groot_notification_jobs(scheduled_for) where status='queued';
alter table private.groot_notification_jobs enable row level security;
revoke all on private.groot_notification_jobs from public, anon, authenticated;

create function private.groot_settings_audit() returns trigger
language plpgsql security definer set search_path=''
as $$ begin
  new.updated_at := now();
  if tg_op='INSERT' or old.master_opt_in is distinct from new.master_opt_in then
    insert into public.groot_consent_events(user_id,consent_action)
    values(new.user_id,case when new.master_opt_in then 'opt_in' else 'opt_out' end);
  end if;
  return new;
end $$;
revoke all on function private.groot_settings_audit() from public, anon, authenticated;
create trigger groot_settings_audit before insert or update on public.groot_user_settings
for each row execute function private.groot_settings_audit();
