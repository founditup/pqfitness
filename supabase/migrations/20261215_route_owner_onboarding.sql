alter table public.gym_route_accounts
  add column if not exists product_config_id text,
  add column if not exists provider_status text not null default 'created',
  add column if not exists activation_status text,
  add column if not exists last_verified_at timestamptz,
  add column if not exists created_at timestamptz not null default now(),
  add column if not exists created_by uuid references auth.users(id);

alter table public.gym_route_accounts
  add constraint gym_route_product_config_id_format
  check (product_config_id is null or product_config_id ~ '^acc_prd_[A-Za-z0-9]+$');
