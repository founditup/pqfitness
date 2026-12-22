-- Append gym_id without changing existing view columns or dependent views.
create or replace view public.member_character_progress with (security_invoker=true) as
with ranks as (
  select s.member_id,s.total_verified_exercises,s.rank_level,s.updated_at,
    case s.rank_level when 1 then 'Pawn' when 2 then 'Knight' when 3 then 'Bishop'
      when 4 then 'Rook' when 5 then 'Minister' else 'King' end as character_name,
    case s.rank_level when 1 then 0 when 2 then 201 when 3 then 501
      when 4 then 1501 when 5 then 2501 else 3501 end as rank_start,
    case s.rank_level when 1 then 200 when 2 then 500 when 3 then 1500
      when 4 then 2500 when 5 then 3500 else 5000 end as visual_end,
    case s.rank_level when 1 then 201 when 2 then 501 when 3 then 1501
      when 4 then 2501 when 5 then 3501 else null end as next_threshold
  from public.member_character_state s
), progress as (
  select member_id,total_verified_exercises,rank_level,character_name,rank_start,visual_end,next_threshold,
    case when total_verified_exercises=0 then 0::numeric
      else least(100::numeric,greatest(0::numeric,
        round(100.0*(total_verified_exercises-rank_start+1)/(visual_end-rank_start+1),2))) end as progress_percent,
    case when next_threshold is null then null
      else greatest(0,next_threshold-total_verified_exercises) end as remaining_exercises,
    updated_at from ranks
)
select p.member_id,p.total_verified_exercises,p.rank_level,p.character_name,p.rank_start,
  p.visual_end,p.next_threshold,p.progress_percent,p.remaining_exercises,p.updated_at,
  case when p.progress_percent>=100 then 'evolution'
    when p.progress_percent>75 then 'advanced'
    when p.progress_percent>50 then 'athletic'
    when p.progress_percent>25 then 'developing'
    else 'initial' end as visual_stage,
  m.gym_id
from progress p
join public.gym_memberships m on m.user_id=p.member_id and m.role='member' and m.status='active';
