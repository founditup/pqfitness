-- A member can belong to more than one gym; do not duplicate roster rows.
create or replace view public.member_progress_with_rank with (security_invoker=true) as
select m.gym_id,m.user_id as member_id,q.main_pq as score,
  c.updated_at,c.rank_level as level,c.character_name,
  q.daily_pq,q.weekly_pq,q.eligible_days_28,q.status as score_status,
  c.total_verified_exercises,c.progress_percent,c.next_threshold,c.remaining_exercises,c.visual_stage
from public.gym_memberships m
left join public.member_pq_summary q on q.gym_id=m.gym_id and q.member_id=m.user_id
left join public.member_character_progress c on c.gym_id=m.gym_id and c.member_id=m.user_id
where m.role='member' and m.status='active';
