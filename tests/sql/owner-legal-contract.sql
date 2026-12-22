-- Run against a disposable database or within this rollback-only transaction.
begin;
do $$
declare owner_user uuid; owner_gym uuid; q jsonb; item jsonb; term integer; discount numeric;
begin
 select user_id,gym_id into owner_user,owner_gym from public.gym_memberships where role='owner' and status='active' limit 1;
 if owner_user is null then raise exception 'An existing owner fixture is required'; end if;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',owner_user,'role','authenticated')::text,true);
 foreach term in array array[1,3,6,12] loop
   q:=public.owner_platform_quote(owner_gym,term);
   discount:=case term when 3 then .05 when 6 then .1 when 12 then .15 else 0 end;
   for item in select value from jsonb_array_elements(q->'plans') loop
     if (item->>'payable_rupees')::numeric<>round((item->>'monthly_rupees')::numeric*term*(1-discount)) then raise exception 'Incorrect quote'; end if;
     if (item->>'regular_rupees')::numeric<>(item->>'payable_rupees')::numeric+(item->>'savings_rupees')::numeric then raise exception 'Savings do not reconcile'; end if;
   end loop;
 end loop;
 begin perform public.owner_platform_quote(owner_gym,2); raise exception 'Invalid duration accepted'; exception when others then if sqlerrm='Invalid duration accepted' then raise; end if; end;
 perform set_config('request.jwt.claims','{}',true);
 begin perform public.owner_platform_quote(owner_gym,1); raise exception 'Anonymous quote accepted'; exception when others then if sqlerrm='Anonymous quote accepted' then raise; end if; end;
 begin perform public.accept_member_legal_documents(gen_random_uuid(),gen_random_uuid()); raise exception 'Anonymous acceptance allowed'; exception when others then if sqlerrm='Anonymous acceptance allowed' then raise; end if; end;
end $$;
do $$
declare actor uuid; terms uuid:=gen_random_uuid(); privacy uuid:=gen_random_uuid(); count_before integer;
begin
 select id into actor from auth.users limit 1;
 if actor is null then raise exception 'An auth fixture is required'; end if;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',actor,'role','authenticated')::text,true);
 -- These legal fixtures never commit, are not real publications and use a reserved domain.
 update public.legal_document_versions set is_active=false where is_active;
 insert into public.legal_document_versions(id,document_type,version,document_url,effective_date,is_active,content_sha256)
 values(terms,'member_terms','test-'||terms,'https://example.invalid/terms',current_date,true,repeat('a',64)),
 (privacy,'privacy_notice','test-'||privacy,'https://example.invalid/privacy',current_date,true,repeat('b',64));
 insert into public.member_legal_eligibility(user_id,date_of_birth,verified_at) values(actor,current_date-interval '25 years',now())
 on conflict(user_id) do update set date_of_birth=excluded.date_of_birth,guardian_id=null;
 perform public.accept_member_legal_documents(terms,privacy);
 perform public.accept_member_legal_documents(terms,privacy);
 if (select count(*) from public.user_legal_acceptances where user_id=actor and document_id in(terms,privacy))<>2 then raise exception 'Acceptance not atomic/idempotent'; end if;
 begin update public.user_legal_acceptances set accepted_at=now() where document_id=terms; raise exception 'Acceptance mutable'; exception when others then if sqlerrm='Acceptance mutable' then raise; end if; end;
 update public.member_legal_eligibility set date_of_birth=current_date-interval '15 years',guardian_id=null where user_id=actor;
 begin perform public.accept_member_legal_documents(terms,privacy); raise exception 'Minor without guardian accepted'; exception when others then if sqlerrm='Minor without guardian accepted' then raise; end if; end;
 update public.member_legal_eligibility set date_of_birth=current_date-interval '25 years' where user_id=actor;
 update public.legal_document_versions set is_active=false where id=terms;
 begin perform public.accept_member_legal_documents(terms,privacy); raise exception 'Retired document accepted'; exception when others then if sqlerrm='Retired document accepted' then raise; end if; end;
end $$;
rollback;
