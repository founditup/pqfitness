-- Also protect booking reactivation if future flows allow a cancelled booking to become confirmed.
create or replace function private.guard_trainer_day_booking() returns trigger
language plpgsql security definer set search_path=''
as $$ declare slot_row record;
begin
 if new.status<>'confirmed' then return new; end if;
 select s.gym_id,s.trainer_id,s.starts_at,g.timezone into slot_row
 from public.gym_slots s join public.gyms g on g.id=s.gym_id where s.id=new.slot_id;
 if slot_row.trainer_id is not null and exists (
  select 1 from public.trainer_day_status d where d.gym_id=slot_row.gym_id and d.trainer_id=slot_row.trainer_id
   and d.local_date=(slot_row.starts_at at time zone slot_row.timezone)::date and not d.is_active
 ) then raise exception 'Trainer is unavailable for this session'; end if;
 return new;
end $$;
drop trigger guard_trainer_day_booking on public.slot_bookings;
create trigger guard_trainer_day_booking before insert or update on public.slot_bookings
 for each row execute function private.guard_trainer_day_booking();
