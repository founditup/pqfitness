-- Retire art-family preferences without changing scores, ranks or RLS.
-- Pending application to the PQ FIT project (wpewaoqysreitbwivgqz).
alter table public.member_character_preferences
  drop constraint member_character_preferences_character_style_check;
update public.member_character_preferences
  set character_style='pq_stickman' where character_style<>'pq_stickman';
alter table public.member_character_preferences
  alter column character_style set default 'pq_stickman';
alter table public.member_character_preferences
  add constraint member_character_preferences_character_style_check
  check (character_style='pq_stickman');
