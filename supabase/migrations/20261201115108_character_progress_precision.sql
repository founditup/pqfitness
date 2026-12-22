-- Preserve the fractional progress at the first verified exercise of a rank.
drop view public.member_progress_with_rank;
drop view public.character_showcase;
drop view public.member_character_progress;

create view public.member_character_progress with (security_invoker=true) as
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
select p.*,case when p.progress_percent>=100 then 'evolution'
  when p.progress_percent>75 then 'advanced'
  when p.progress_percent>50 then 'athletic'
  when p.progress_percent>25 then 'developing'
  else 'initial' end as visual_stage
from progress p;
grant select on public.member_character_progress to authenticated;

create view public.character_showcase with (security_invoker=true) as
select p.member_id,p.total_verified_exercises,p.rank_level,p.character_name,
  p.progress_percent,p.next_threshold,p.remaining_exercises,p.visual_stage
from public.member_character_progress p
join public.character_showcase_settings s on s.member_id=p.member_id and s.is_enabled;
grant select on public.character_showcase to authenticated;

create view public.member_progress_with_rank with (security_invoker=true) as
select m.gym_id,m.user_id as member_id,q.main_pq as score,
  c.updated_at,c.rank_level as level,c.character_name,
  q.daily_pq,q.weekly_pq,q.eligible_days_28,q.status as score_status,
  c.total_verified_exercises,c.progress_percent,c.next_threshold,c.remaining_exercises,
  c.visual_stage
from public.gym_memberships m
left join public.member_pq_summary q on q.gym_id=m.gym_id and q.member_id=m.user_id
left join public.member_character_progress c on c.member_id=m.user_id
where m.role='member' and m.status='active';
grant select on public.member_progress_with_rank to authenticated;
