create index gym_checkins_booking_idx on public.gym_checkins(booking_id) where booking_id is not null;
create index gym_checkins_staff_idx on public.gym_checkins(checked_in_by);
create index gym_checkins_member_idx on public.gym_checkins(member_id,checked_in_at desc);
create index trainer_notes_trainer_roster_idx on public.trainer_notes(gym_id,trainer_id,created_at desc);
create index trainer_notes_trainer_idx on public.trainer_notes(trainer_id);
create index trainer_notes_member_idx on public.trainer_notes(member_id);
