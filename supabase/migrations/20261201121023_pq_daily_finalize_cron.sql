-- Trusted hourly sweep. Each gym's prior local day is finalized at the next
-- hourly run; any missed eligible day in the rolling 28-day window is backfilled.
create extension if not exists pg_cron with schema pg_catalog;
revoke all on schema cron from public, anon, authenticated;
revoke all on all tables in schema cron from public, anon, authenticated;
grant usage on schema cron to postgres;
grant all privileges on all tables in schema cron to postgres;

create or replace function private.finalize_pq_days() returns integer
language plpgsql security definer set search_path=''
as $$ declare item record; n integer:=0;
begin
  for item in
    select d.gym_id,d.member_id,d.local_date
    from public.pq_daily_breakdown d
    where d.status='finalized'
      and not exists (
        select 1 from public.pq_daily_score_snapshots s
        where s.gym_id=d.gym_id and s.member_id=d.member_id
          and s.local_date=d.local_date and s.status='finalized'
      )
  loop
    perform private.record_pq_day(item.gym_id,item.member_id,item.local_date);
    n:=n+1;
  end loop;
  return n;
end $$;
revoke all on function private.finalize_pq_days() from public, anon, authenticated;

select cron.schedule(
  'pq-fit-finalize-daily',
  '15 * * * *',
  'select private.finalize_pq_days();'
);
