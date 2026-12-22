-- Private, immutable meal evidence. A reviewer must accept the capture for PQ credit.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('pq-meal-evidence','pq-meal-evidence',false,6291456,array['image/jpeg'])
on conflict(id) do update set public=false,file_size_limit=6291456,allowed_mime_types=array['image/jpeg'];

create policy meal_evidence_member_upload on storage.objects for insert to authenticated
with check (
  bucket_id='pq-meal-evidence'
  and (storage.foldername(name))[1]=(select auth.uid())::text
  and exists(select 1 from public.gym_memberships m
    where m.user_id=(select auth.uid()) and m.role='member' and m.status='active')
);

create policy meal_evidence_authorized_read on storage.objects for select to authenticated
using (
  bucket_id='pq-meal-evidence'
  and (
    (storage.foldername(name))[1]=(select auth.uid())::text
    or exists (
      select 1 from public.member_meal_captures c where c.storage_key=name
      and ((select private.has_gym_role(c.gym_id,array['owner']))
        or ((select private.has_gym_role(c.gym_id,array['trainer']))
          and exists(select 1 from public.trainer_assignments a
            where a.gym_id=c.gym_id and a.member_id=c.member_id and a.trainer_id=(select auth.uid()))))
    )
  )
);

create unique index member_meal_captures_storage_key_unique on public.member_meal_captures(storage_key);

create or replace function private.guard_meal_capture() returns trigger language plpgsql security definer set search_path=''
as $$ declare a public.member_meal_assignments%rowtype;
begin
  if tg_op='INSERT' then
    select * into a from public.member_meal_assignments where id=new.assignment_id;
    if not found or a.gym_id<>new.gym_id or a.member_id<>new.member_id then raise exception 'Meal assignment mismatch'; end if;
    if new.review_status<>'pending' then raise exception 'Capture must start pending'; end if;
    if new.storage_key !~ ('^'||new.member_id::text||'/[0-9a-f-]{36}\\.jpg$')
      or not exists(select 1 from storage.objects o where o.bucket_id='pq-meal-evidence' and o.name=new.storage_key)
      then raise exception 'Uploaded meal evidence required'; end if;
    new.received_at:=clock_timestamp(); new.reviewer_id:=null; new.reviewed_at:=null; new.rejection_reason:=null;
  else
    if row(new.id,new.assignment_id,new.gym_id,new.member_id,new.storage_key,new.submission_id,new.captured_at,new.received_at)
       is distinct from row(old.id,old.assignment_id,old.gym_id,old.member_id,old.storage_key,old.submission_id,old.captured_at,old.received_at)
       then raise exception 'Capture evidence is immutable'; end if;
    if old.review_status='accepted' then raise exception 'Accepted capture cannot be changed'; end if;
    if new.review_status not in ('accepted','needs_review','rejected') then raise exception 'Invalid review transition'; end if;
    new.reviewer_id:=auth.uid(); new.reviewed_at:=clock_timestamp();
    if new.review_status='rejected' and nullif(trim(new.rejection_reason),'') is null then
      raise exception 'Rejection reason required'; end if;
  end if;
  return new;
end $$;
