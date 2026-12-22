-- Keep telemetry RPCs under caller RLS; this removes exposed definer privileges.
alter function public.record_app_activity(text,text,text) security invoker;
alter function public.get_admin_analytics() security invoker;
grant insert,update on public.app_activity to authenticated;
create policy app_activity_own_read on public.app_activity for select to authenticated
  using (user_id=(select auth.uid()));
create policy app_activity_own_insert on public.app_activity for insert to authenticated
  with check (user_id=(select auth.uid()));
create policy app_activity_own_update on public.app_activity for update to authenticated
  using (user_id=(select auth.uid())) with check (user_id=(select auth.uid()));
