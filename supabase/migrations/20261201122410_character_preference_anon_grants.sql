-- Supabase default privileges can grant exposed public tables to anon.
-- This private preference is available only after authentication and RLS.
revoke all on public.member_character_preferences from public, anon;
grant select on public.member_character_preferences to authenticated;
grant insert(member_id,character_style) on public.member_character_preferences to authenticated;
grant update(character_style) on public.member_character_preferences to authenticated;
