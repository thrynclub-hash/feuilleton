-- Feuilleton — 1/4: esquema
-- Rode no SQL Editor do Supabase (ou `supabase db push`). Idempotente onde dá.

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------- perfis e papéis
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text check (char_length(display_name) <= 80),
  role text not null default 'user' check (role in ('user', 'admin')),
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- configurações (bônus, limites)
create table if not exists public.app_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);
insert into public.app_settings(key, value) values
  ('signup_bonus_credits', '50'::jsonb),
  ('max_credits_per_job', '90000'::jsonb),
  ('max_concurrent_jobs', '2'::jsonb),
  ('max_jobs_per_hour', '30'::jsonb)
on conflict (key) do nothing;

-- ---------------------------------------------------------------- carteira e extrato
create table if not exists public.wallets (
  user_id uuid primary key references auth.users(id) on delete cascade,
  balance integer not null default 0 check (balance >= 0),
  updated_at timestamptz not null default now()
);

create table if not exists public.credit_ledger (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  delta integer not null check (delta <> 0),
  balance_after integer not null,
  reason text not null check (reason in ('signup_bonus', 'purchase', 'subscription', 'job_reserve', 'job_refund',
                                         'admin_grant', 'admin_debit', 'payment_reversal')),
  ref_type text,
  ref_id text,
  idempotency_key text not null unique,
  note text,
  created_by uuid,
  created_at timestamptz not null default now()
);
create index if not exists credit_ledger_user_idx on public.credit_ledger(user_id, created_at desc);

-- ---------------------------------------------------------------- canais e projetos
create table if not exists public.channels (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  niche text check (char_length(niche) <= 200),
  preset text not null default 'virada_de_vida',
  style text not null default 'lofi_webcomic',
  voice text not null default 'pt-BR-AntonioNeural',
  created_at timestamptz not null default now()
);
create index if not exists channels_user_idx on public.channels(user_id);

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  channel_id uuid references public.channels(id) on delete set null,
  title text not null default 'Sem título' check (char_length(title) <= 160),
  topic text not null default '' check (char_length(topic) <= 2000),
  preset text not null default 'virada_de_vida',
  style text not null default 'lofi_webcomic',
  tier text not null default 'narrado' check (tier in ('narrado', 'vivo', 'destaques', 'filme')),
  engine text,
  aspect text not null default '16:9' check (aspect in ('16:9', '9:16')),
  duration_s integer not null default 600 check (duration_s between 10 and 1800),
  voice text not null default 'pt-BR-AntonioNeural',
  status text not null default 'rascunho' check (status in ('rascunho', 'roteiro', 'roteiro_pronto', 'produzindo', 'pronto', 'erro')),
  script jsonb,                 -- roteiro estruturado (atos, cenas, falas)
  characters jsonb not null default '[]'::jsonb,
  shots jsonb not null default '[]'::jsonb,
  meta jsonb not null default '{}'::jsonb,  -- títulos, descrição, tags, miniatura
  estimate_credits integer,
  render_path text,
  thumb_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists projects_user_idx on public.projects(user_id, updated_at desc);

-- ---------------------------------------------------------------- fila de jobs
create table if not exists public.jobs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  kind text not null check (kind in ('script', 'produce', 'regen_image', 'regen_clip', 'render')),
  status text not null default 'queued' check (status in ('queued', 'running', 'done', 'failed', 'canceled')),
  params jsonb not null default '{}'::jsonb,
  max_credits integer not null check (max_credits >= 0),
  used_credits integer not null default 0 check (used_credits >= 0),
  provider_cost_usd numeric(12, 5) not null default 0,
  attempts integer not null default 0,
  max_attempts integer not null default 3,
  run_after timestamptz not null default now(),
  idempotency_key text not null,
  locked_by text,
  locked_at timestamptz,
  progress integer not null default 0 check (progress between 0 and 100),
  message text,
  error text,
  result jsonb,
  created_at timestamptz not null default now(),
  started_at timestamptz,
  finished_at timestamptz,
  unique (user_id, idempotency_key),
  check (used_credits <= max_credits)
);
create index if not exists jobs_queue_idx on public.jobs(status, run_after, created_at) where status = 'queued';
create index if not exists jobs_user_idx on public.jobs(user_id, created_at desc);
create index if not exists jobs_project_idx on public.jobs(project_id, created_at desc);

-- custo real de cada chamada a fornecedor (para o admin e para conferir a margem)
create table if not exists public.usage_costs (
  id bigint generated always as identity primary key,
  job_id uuid references public.jobs(id) on delete set null,
  user_id uuid not null references auth.users(id) on delete cascade,
  provider text not null,
  model text not null,
  units numeric(14, 4) not null,
  unit text not null,
  cost_usd numeric(12, 5) not null,
  credits integer not null,
  created_at timestamptz not null default now()
);
create index if not exists usage_costs_created_idx on public.usage_costs(created_at desc);
create index if not exists usage_costs_user_idx on public.usage_costs(user_id, created_at desc);

-- arquivos gerados (imagens, clipes, áudio, render, miniatura) no bucket privado 'media'
create table if not exists public.assets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  kind text not null check (kind in ('image', 'clip', 'audio', 'render', 'thumb', 'subtitle', 'character')),
  path text not null,
  shot_index integer,
  bytes bigint,
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists assets_project_idx on public.assets(project_id, kind);

-- ---------------------------------------------------------------- pagamentos
create table if not exists public.checkouts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  product_code text not null,
  kind text not null check (kind in ('pack', 'plan')),
  provider text not null check (provider in ('mercadopago', 'kiwify')),
  provider_ref text,          -- preference_id ou preapproval_id
  amount_brl numeric(10, 2) not null,
  credits integer not null check (credits > 0),
  status text not null default 'open' check (status in ('open', 'paid', 'canceled', 'expired')),
  created_at timestamptz not null default now()
);
create index if not exists checkouts_user_idx on public.checkouts(user_id, created_at desc);

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  provider text not null check (provider in ('mercadopago', 'kiwify')),
  provider_payment_id text not null,
  checkout_id uuid references public.checkouts(id) on delete set null,
  status text not null,
  amount_brl numeric(10, 2),
  credits integer not null default 0,
  product_code text,
  payer_email text,
  approved boolean not null default false,
  credited boolean not null default false,
  reversed boolean not null default false,
  raw jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (provider, provider_payment_id)
);
alter table public.payments add column if not exists payer_email text;
alter table public.payments add column if not exists approved boolean not null default false;
create index if not exists payments_user_idx on public.payments(user_id, created_at desc);
create index if not exists payments_pending_email_idx on public.payments(lower(payer_email)) where user_id is null;

create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  provider text not null check (provider in ('mercadopago', 'kiwify')),
  provider_sub_id text not null,
  plan_code text not null,
  status text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (provider, provider_sub_id)
);

-- ---------------------------------------------------------------- limite de uso (janela deslizante)
create table if not exists public.rate_events (
  id bigint generated always as identity primary key,
  user_id uuid not null,
  bucket text not null,
  created_at timestamptz not null default now()
);
create index if not exists rate_events_idx on public.rate_events(user_id, bucket, created_at desc);

-- ---------------------------------------------------------------- updated_at automático
create or replace function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end $$;

drop trigger if exists projects_touch on public.projects;
create trigger projects_touch before update on public.projects for each row execute function public.touch_updated_at();
drop trigger if exists payments_touch on public.payments;
create trigger payments_touch before update on public.payments for each row execute function public.touch_updated_at();
drop trigger if exists subscriptions_touch on public.subscriptions;
create trigger subscriptions_touch before update on public.subscriptions for each row execute function public.touch_updated_at();
