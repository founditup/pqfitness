update public.member_character_preferences set character_style='reference_chess' where character_style='armored';
alter table public.member_character_preferences alter column character_style set default 'reference_chess';
alter table public.member_character_preferences drop constraint member_character_preferences_character_style_check;
alter table public.member_character_preferences add constraint member_character_preferences_character_style_check check (character_style in ('reference_chess','stickman','pq_stickman'));
