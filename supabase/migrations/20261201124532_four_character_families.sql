-- Preserve existing selections while exposing the two additional art families.
-- Verified exercise thresholds and PQ score calculations are unchanged.
alter table public.member_character_preferences
  drop constraint member_character_preferences_character_style_check;
alter table public.member_character_preferences
  add constraint member_character_preferences_character_style_check
  check (character_style in ('armored','stickman','pq_stickman','reference_chess'));
