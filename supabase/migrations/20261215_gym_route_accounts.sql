-- Only the server service role can configure verified Razorpay Route accounts.
create table if not exists public.gym_route_accounts (
  gym_id uuid primary key references public.gyms(id) on delete cascade,
  linked_account_id text not null unique check (linked_account_id ~ '^acc_[A-Za-z0-9]+$'),
  enabled boolean not null default false,
  transfer_basis_points integer not null default 10000 check (transfer_basis_points between 1 and 10000),
  updated_at timestamptz not null default now()
);
alter table public.gym_route_accounts enable row level security;
revoke all on public.gym_route_accounts from anon, authenticated;
