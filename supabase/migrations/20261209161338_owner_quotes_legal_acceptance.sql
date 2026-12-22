-- Approved legal publications only. No draft handover is made binding by this migration.
create table public.legal_document_versions (
 id uuid primary key default gen_random_uuid(),
 document_type text not null check(document_type in ('member_terms','privacy_notice')),
 version text not null check(length(version)>0), document_url text not null check(document_url like 'https://%'),
 effective_date date not null, published_at timestamptz not null default now(),
 is_active boolean not null default false, content_sha256 text not null check(content_sha256 ~ '^[a-f0-9]{64}$'),
 unique(document_type,version)
);
create unique index legal_one_active on public.legal_document_versions(document_type) where is_active;
create table public.guardian_consents (
 id uuid primary key default gen_random_uuid(), minor_user_id uuid not null references auth.users(id),
 guardian_name text not null, relationship text not null, contact text not null,
 verification_method text not null, status text not null check(status in ('pending','verified','withdrawn')),
 consent_version text not null, verified_at timestamptz, withdrawal_timestamp timestamptz,
 created_at timestamptz not null default now()
);
create index guardian_minor_idx on public.guardian_consents(minor_user_id);
-- Eligibility must be verified in the trusted registration/guardian workflow, not self-certified in the acceptance checkbox.
create table public.member_legal_eligibility (
 user_id uuid primary key references auth.users(id), date_of_birth date not null,
 verified_at timestamptz not null, guardian_id uuid references public.guardian_consents(id)
);
create table public.user_legal_acceptances (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id),
 document_id uuid not null references public.legal_document_versions(id), document_type text not null,
 document_version text not null, accepted boolean not null default true check(accepted),
 accepted_at timestamptz not null default now(), acceptance_method text not null default 'explicit_checkbox',
 account_type text not null default 'member', guardian_id uuid references public.guardian_consents(id),
 session_reference text, unique(user_id,document_id)
);
create index legal_acceptances_user_idx on public.user_legal_acceptances(user_id,accepted_at desc);
create function private.guard_legal_immutability() returns trigger language plpgsql set search_path='' as $$
begin
 if tg_table_name='legal_document_versions' and tg_op='UPDATE' and
 (to_jsonb(new)-'is_active')=(to_jsonb(old)-'is_active') then return new; end if;
 raise exception 'Published legal versions and acceptance history are immutable';
end $$;
create trigger legal_document_immutable before update or delete on public.legal_document_versions for each row execute function private.guard_legal_immutability();
create trigger legal_acceptance_immutable before update or delete on public.user_legal_acceptances for each row execute function private.guard_legal_immutability();
alter table public.legal_document_versions enable row level security;
alter table public.guardian_consents enable row level security;
alter table public.member_legal_eligibility enable row level security;
alter table public.user_legal_acceptances enable row level security;
revoke all on public.legal_document_versions,public.guardian_consents,public.member_legal_eligibility,public.user_legal_acceptances from anon,authenticated;
grant select on public.legal_document_versions,public.user_legal_acceptances,public.member_legal_eligibility to authenticated;
create policy legal_documents_read on public.legal_document_versions for select to authenticated using (true);
create policy legal_acceptance_self on public.user_legal_acceptances for select to authenticated using (user_id=(select auth.uid()));
create policy legal_eligibility_self on public.member_legal_eligibility for select to authenticated using (user_id=(select auth.uid()));
create function public.accept_member_legal_documents(p_terms_id uuid,p_privacy_id uuid) returns void
language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); eligibility public.member_legal_eligibility; guardian uuid; doc public.legal_document_versions;
begin
 if actor is null then raise exception 'Sign in before accepting legal documents'; end if;
 select * into eligibility from public.member_legal_eligibility where user_id=actor;
 if not found then raise exception 'Registration age verification is required before acceptance'; end if;
 if eligibility.date_of_birth>current_date-interval '18 years' then
   select id into guardian from public.guardian_consents where id=eligibility.guardian_id and minor_user_id=actor
     and status='verified' and verified_at is not null and withdrawal_timestamp is null;
   if guardian is null then raise exception 'Verified guardian consent is required'; end if;
 end if;
 -- Lock both publications so a concurrent publication cannot accept a retired version.
 perform id from public.legal_document_versions where id in (p_terms_id,p_privacy_id) for share;
 if not exists(select 1 from public.legal_document_versions where id=p_terms_id and document_type='member_terms' and is_active and effective_date<=current_date)
 or not exists(select 1 from public.legal_document_versions where id=p_privacy_id and document_type='privacy_notice' and is_active and effective_date<=current_date)
 then raise exception 'The published documents changed or are unavailable. Reload and review them.'; end if;
 for doc in select * from public.legal_document_versions where id in (p_terms_id,p_privacy_id) loop
   insert into public.user_legal_acceptances(user_id,document_id,document_type,document_version,guardian_id,session_reference)
   values(actor,doc.id,doc.document_type,doc.version,guardian,auth.jwt()->>'session_id') on conflict(user_id,document_id) do nothing;
 end loop;
end $$;
revoke all on function public.accept_member_legal_documents(uuid,uuid) from public,anon;
grant execute on function public.accept_member_legal_documents(uuid,uuid) to authenticated;
revoke all on function private.guard_legal_immutability() from public,anon,authenticated;

-- SaaS platform catalogue is separate from each gym's member membership plans.
create table public.owner_platform_plans (
 code text primary key, name text not null, monthly_rupees integer not null check(monthly_rupees>0),
 member_min integer not null, member_max integer, check(member_max is null or member_max>=member_min)
);
insert into public.owner_platform_plans values ('essential','Essential',9999,1,200),('growth','Growth',14999,201,350),('elite','Elite',19999,351,null);
alter table public.owner_platform_plans enable row level security;
revoke all on public.owner_platform_plans from anon,authenticated;
grant select on public.owner_platform_plans to authenticated;
create policy platform_plans_read on public.owner_platform_plans for select to authenticated using(true);
create function public.owner_platform_quote(p_gym_id uuid,p_months integer) returns jsonb
language plpgsql security definer set search_path='' as $$
declare members bigint; discount numeric; result jsonb;
begin
 if not private.has_gym_role(p_gym_id,array['owner']) then raise exception 'Only this gym owner can request a quote'; end if;
 if p_months not in (1,3,6,12) then raise exception 'Choose 1, 3, 6 or 12 months'; end if;
 discount:=case p_months when 3 then .05 when 6 then .10 when 12 then .15 else 0 end;
 select count(distinct coalesce(r.claim_user_id::text,r.id::text)) into members
 from public.member_entitlements e join public.gym_member_records r on r.id=e.gym_member_id and r.gym_id=e.gym_id
 where e.gym_id=p_gym_id and e.status='active' and e.start_date<=current_date and e.expiry_date>=current_date
 and (r.claim_user_id is null or exists(select 1 from public.gym_memberships m where m.gym_id=p_gym_id and m.user_id=r.claim_user_id and m.role='member' and m.status='active'));
 select jsonb_build_object('active_members',members,'months',p_months,'discount_percent',discount*100,'checkout_enabled',false,
 'tax_status','Awaiting approved GST and billing configuration','quoted_at',now(),
 'plans',jsonb_agg(jsonb_build_object('code',p.code,'name',p.name,'monthly_rupees',p.monthly_rupees,'member_min',p.member_min,'member_max',p.member_max,
 'recommended',greatest(members,1)>=p.member_min and (p.member_max is null or members<=p.member_max),
 'regular_rupees',p.monthly_rupees*p_months,'payable_rupees',round(p.monthly_rupees*p_months*(1-discount)),
 'savings_rupees',p.monthly_rupees*p_months-round(p.monthly_rupees*p_months*(1-discount)),
 'effective_monthly_rupees',round(p.monthly_rupees*(1-discount))) order by p.monthly_rupees)) into result from public.owner_platform_plans p;
 return result;
end $$;
revoke all on function public.owner_platform_quote(uuid,integer) from public,anon;
grant execute on function public.owner_platform_quote(uuid,integer) to authenticated;
