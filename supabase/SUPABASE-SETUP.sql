-- =====================================================================================
-- FEUILLETON · SUPABASE-SETUP.sql  (gerado em 07/12/2026)
-- Como usar: Supabase → seu projeto → SQL Editor → New query → cole TUDO → Run.
-- Pode rodar de novo sem estragar nada (idempotente). Cria: tabelas, funções de crédito,
-- fila de jobs, RLS (forçado em todas as tabelas), políticas e o bucket privado "media".
-- Depois, no FIM deste arquivo, há o comando para virar ADMIN (rode separado, com o seu e-mail).
-- =====================================================================================


-- =====================================================================================
-- 20261207000100_schema.sql
-- =====================================================================================
-- Feuilleton - 1/5: esquema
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

-- =====================================================================================
-- 20261207000200_functions.sql
-- =====================================================================================
-- Feuilleton - 2/5: funções (créditos atômicos, fila de jobs, pagamentos, limites)
-- Todas SECURITY DEFINER com search_path vazio e nomes totalmente qualificados.

-- ---------------------------------------------------------------- utilitários
create or replace function public.setting_int(p_key text, p_default integer) returns integer
language sql stable security definer set search_path = '' as $$
  select coalesce((select (s.value #>> '{}')::integer from public.app_settings s where s.key = p_key), p_default)
$$;

create or replace function public.is_admin(p_uid uuid default auth.uid()) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles p where p.id = p_uid and p.role = 'admin')
$$;

-- ---------------------------------------------------------------- crédito/débito atômico e idempotente
-- Única porta de entrada para mexer no saldo. Trava a carteira (FOR UPDATE), confere a chave de idempotência,
-- nunca deixa o saldo negativo (a menos que p_allow_partial, usado em estornos: debita só o que existe).
create or replace function public.credit_apply(
  p_user uuid, p_delta integer, p_reason text, p_idem text,
  p_ref_type text default null, p_ref_id text default null, p_note text default null,
  p_actor uuid default null, p_allow_partial boolean default false
) returns table(out_balance integer, out_applied boolean, out_delta integer)
language plpgsql security definer set search_path = '' as $$
declare v_bal integer; v_delta integer := p_delta;
begin
  if p_delta is null or p_delta = 0 then raise exception 'delta_invalido'; end if;
  if p_idem is null or length(p_idem) < 3 then raise exception 'idempotencia_obrigatoria'; end if;
  insert into public.wallets(user_id) values (p_user) on conflict (user_id) do nothing;
  select w.balance into v_bal from public.wallets w where w.user_id = p_user for update;
  if exists (select 1 from public.credit_ledger l where l.idempotency_key = p_idem) then
    return query select v_bal, false, 0; return;
  end if;
  if v_bal + v_delta < 0 then
    if p_allow_partial then
      v_delta := -v_bal;
      if v_delta = 0 then return query select v_bal, false, 0; return; end if;
    else
      raise exception 'saldo_insuficiente' using errcode = 'P0001',
        detail = format('saldo=%s necessario=%s', v_bal, -p_delta);
    end if;
  end if;
  update public.wallets w set balance = w.balance + v_delta, updated_at = now()
   where w.user_id = p_user returning w.balance into v_bal;
  insert into public.credit_ledger(user_id, delta, balance_after, reason, ref_type, ref_id, idempotency_key, note, created_by)
  values (p_user, v_delta, v_bal, p_reason, p_ref_type, p_ref_id, p_idem, p_note, p_actor);
  return query select v_bal, true, v_delta;
end $$;

-- ---------------------------------------------------------------- busca de usuário por e-mail (webhook da Kiwify)
create or replace function public.user_id_by_email(p_email text) returns uuid
language sql stable security definer set search_path = '' as $$
  select u.id from auth.users u where lower(u.email) = lower(trim(p_email)) limit 1
$$;

-- ---------------------------------------------------------------- novo usuário: perfil, carteira e bônus
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_bonus integer := public.setting_int('signup_bonus_credits', 50); v_pay public.payments%ROWTYPE;
begin
  insert into public.profiles(id, display_name)
  values (new.id, left(coalesce(new.raw_user_meta_data ->> 'name', split_part(coalesce(new.email, ''), '@', 1)), 80))
  on conflict (id) do nothing;
  insert into public.wallets(user_id) values (new.id) on conflict (user_id) do nothing;
  if v_bonus > 0 then
    perform public.credit_apply(new.id, v_bonus, 'signup_bonus', 'signup:' || new.id::text, 'user', new.id::text, 'Bônus de boas-vindas');
  end if;
  -- compras feitas antes do cadastro (ex.: Kiwify com o mesmo e-mail) entram agora
  for v_pay in select * from public.payments p
                where p.user_id is null and p.approved and not p.credited and not p.reversed and p.credits > 0
                  and p.payer_email = lower(new.email) for update loop
    update public.payments p set user_id = new.id, credited = true where p.id = v_pay.id;
    perform public.credit_apply(new.id, v_pay.credits, 'purchase', 'pay:' || v_pay.provider || ':' || v_pay.provider_payment_id,
                                'payment', v_pay.id::text, format('%s (%s)', coalesce(v_pay.product_code, 'créditos'), v_pay.provider));
  end loop;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------- limite por janela (anti-abuso)
create or replace function public.rate_limit_hit(p_user uuid, p_bucket text, p_max integer, p_window_s integer)
returns boolean language plpgsql security definer set search_path = '' as $$
declare v_count integer;
begin
  perform pg_advisory_xact_lock(hashtext(p_user::text || ':' || p_bucket));
  delete from public.rate_events e where e.user_id = p_user and e.bucket = p_bucket and e.created_at < now() - interval '1 day';
  select count(*) into v_count from public.rate_events e
   where e.user_id = p_user and e.bucket = p_bucket and e.created_at > now() - make_interval(secs => p_window_s);
  if v_count >= p_max then return false; end if;
  insert into public.rate_events(user_id, bucket) values (p_user, p_bucket);
  return true;
end $$;

-- ---------------------------------------------------------------- fila: criar job reservando créditos
-- Chamada só pelo servidor (service_role) depois de calcular o custo com config/pricing.json.
create or replace function public.enqueue_job(
  p_user uuid, p_project uuid, p_kind text, p_params jsonb, p_max_credits integer, p_idem text
) returns public.jobs
language plpgsql security definer set search_path = '' as $$
declare v_job public.jobs%ROWTYPE; v_open integer; v_hour integer;
begin
  if p_max_credits < 0 then raise exception 'creditos_invalidos'; end if;
  if p_max_credits > public.setting_int('max_credits_per_job', 90000) then
    raise exception 'job_acima_do_limite' using errcode = 'P0001';
  end if;
  if not exists (select 1 from public.projects p where p.id = p_project and p.user_id = p_user) then
    raise exception 'projeto_nao_encontrado' using errcode = 'P0001';
  end if;
  perform pg_advisory_xact_lock(hashtext('jobs:' || p_user::text));
  select * into v_job from public.jobs j where j.user_id = p_user and j.idempotency_key = p_idem;
  if found then return v_job; end if;  -- mesmo clique repetido: devolve o mesmo job, sem cobrar de novo
  select count(*) into v_open from public.jobs j where j.user_id = p_user and j.status in ('queued', 'running');
  if v_open >= public.setting_int('max_concurrent_jobs', 2) then
    raise exception 'muitos_jobs_em_andamento' using errcode = 'P0001';
  end if;
  select count(*) into v_hour from public.jobs j where j.user_id = p_user and j.created_at > now() - interval '1 hour';
  if v_hour >= public.setting_int('max_jobs_per_hour', 30) then
    raise exception 'limite_por_hora' using errcode = 'P0001';
  end if;
  insert into public.jobs(user_id, project_id, kind, params, max_credits, idempotency_key, message)
  values (p_user, p_project, p_kind, coalesce(p_params, '{}'::jsonb), p_max_credits, p_idem, 'Na fila')
  returning * into v_job;
  if p_max_credits > 0 then
    perform public.credit_apply(p_user, -p_max_credits, 'job_reserve', 'reserve:' || v_job.id::text, 'job', v_job.id::text,
                                format('Reserva: %s', p_kind));
  end if;
  update public.projects p set status = case p_kind when 'script' then 'roteiro' when 'produce' then 'produzindo' else p.status end
   where p.id = p_project;
  return v_job;
end $$;

-- ---------------------------------------------------------------- worker: pegar o próximo job
create or replace function public.claim_job(p_worker text) returns setof public.jobs
language plpgsql security definer set search_path = '' as $$
declare v_stale record;
begin
  -- worker caiu no meio: volta para a fila (ou falha e devolve créditos se já tentou demais)
  for v_stale in select j.id, j.attempts, j.max_attempts from public.jobs j
                  where j.status = 'running' and j.locked_at < now() - interval '45 minutes' for update skip locked loop
    if v_stale.attempts < v_stale.max_attempts then
      update public.jobs set status = 'queued', locked_by = null, locked_at = null, message = 'Retomado após queda do worker'
       where id = v_stale.id;
    else
      perform public.job_finish(v_stale.id, 'failed', 'Tempo esgotado no worker', null, false);
    end if;
  end loop;
  return query
  update public.jobs j set status = 'running', locked_by = p_worker, locked_at = now(),
         started_at = coalesce(j.started_at, now()), attempts = j.attempts + 1, message = 'Processando'
   where j.id = (select q.id from public.jobs q where q.status = 'queued' and q.run_after <= now()
                  order by q.created_at limit 1 for update skip locked)
  returning j.*;
end $$;

create or replace function public.job_heartbeat(p_job uuid, p_worker text, p_progress integer, p_message text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  update public.jobs j set locked_at = now(), progress = greatest(0, least(100, coalesce(p_progress, j.progress))),
         message = left(coalesce(p_message, j.message), 300)
   where j.id = p_job and j.locked_by = p_worker and j.status = 'running';
  return found;
end $$;

-- cobra uso real dentro do teto reservado (trava de custo por job)
create or replace function public.job_charge(
  p_job uuid, p_provider text, p_model text, p_units numeric, p_unit text, p_cost_usd numeric, p_credits integer
) returns integer language plpgsql security definer set search_path = '' as $$
declare v_job public.jobs%ROWTYPE;
begin
  select * into v_job from public.jobs j where j.id = p_job for update;
  if not found or v_job.status <> 'running' then raise exception 'job_inativo' using errcode = 'P0001'; end if;
  if v_job.used_credits + p_credits > v_job.max_credits then
    raise exception 'limite_do_job' using errcode = 'P0001',
      detail = format('usado=%s pedido=%s teto=%s', v_job.used_credits, p_credits, v_job.max_credits);
  end if;
  update public.jobs j set used_credits = j.used_credits + p_credits, provider_cost_usd = j.provider_cost_usd + p_cost_usd
   where j.id = p_job;
  insert into public.usage_costs(job_id, user_id, provider, model, units, unit, cost_usd, credits)
  values (p_job, v_job.user_id, p_provider, p_model, p_units, p_unit, p_cost_usd, p_credits);
  return v_job.max_credits - v_job.used_credits - p_credits;
end $$;

-- encerra o job; devolve o que não foi usado (idempotente)
create or replace function public.job_finish(p_job uuid, p_status text, p_error text, p_result jsonb, p_retry boolean)
returns public.jobs language plpgsql security definer set search_path = '' as $$
declare v_job public.jobs%ROWTYPE; v_refund integer;
begin
  select * into v_job from public.jobs j where j.id = p_job for update;
  if not found then raise exception 'job_nao_encontrado'; end if;
  if v_job.status in ('done', 'failed', 'canceled') then return v_job; end if;
  if p_status = 'failed' and p_retry and v_job.attempts < v_job.max_attempts then
    update public.jobs j set status = 'queued', locked_by = null, locked_at = null, error = left(p_error, 1000),
           run_after = now() + make_interval(secs => 30 * v_job.attempts * v_job.attempts),
           message = format('Nova tentativa (%s de %s)', v_job.attempts + 1, v_job.max_attempts)
     where j.id = p_job returning * into v_job;
    return v_job;
  end if;
  if p_status not in ('done', 'failed', 'canceled') then raise exception 'status_invalido'; end if;
  update public.jobs j set status = p_status, finished_at = now(), locked_by = null,
         progress = case when p_status = 'done' then 100 else j.progress end,
         error = case when p_status = 'done' then null else left(p_error, 1000) end,
         result = coalesce(p_result, j.result),
         message = case p_status when 'done' then 'Concluído' when 'failed' then 'Falhou (créditos não usados devolvidos)' else 'Cancelado' end
   where j.id = p_job returning * into v_job;
  v_refund := v_job.max_credits - v_job.used_credits;
  if v_refund > 0 then
    perform public.credit_apply(v_job.user_id, v_refund, 'job_refund', 'refund:' || v_job.id::text, 'job', v_job.id::text,
                                'Devolução do que não foi usado');
  end if;
  if v_job.kind in ('script', 'produce') then
    update public.projects p set status = case
        when p_status = 'done' and v_job.kind = 'script' then 'roteiro_pronto'
        when p_status = 'done' and v_job.kind = 'produce' then 'pronto'
        when p_status = 'failed' then 'erro'
        else case when v_job.kind = 'script' then 'rascunho' else 'roteiro_pronto' end end
     where p.id = v_job.project_id;
  end if;
  return v_job;
end $$;

-- o usuário pode cancelar um job que ainda está na fila
create or replace function public.cancel_my_job(p_job uuid) returns public.jobs
language plpgsql security definer set search_path = '' as $$
declare v_job public.jobs%ROWTYPE;
begin
  select * into v_job from public.jobs j where j.id = p_job and j.user_id = auth.uid();
  if not found then raise exception 'job_nao_encontrado' using errcode = 'P0001'; end if;
  if v_job.status <> 'queued' then raise exception 'job_ja_iniciado' using errcode = 'P0001'; end if;
  return public.job_finish(p_job, 'canceled', 'Cancelado pelo usuário', null, false);
end $$;

-- ---------------------------------------------------------------- pagamentos (chamado pelos webhooks assinados)
drop function if exists public.payment_upsert_and_credit(text, text, uuid, text, boolean, integer, numeric, text, uuid, text, jsonb);
create or replace function public.payment_upsert_and_credit(
  p_provider text, p_payment_id text, p_user uuid, p_status text, p_approved boolean,
  p_credits integer, p_amount numeric, p_product text, p_checkout uuid, p_reason text, p_raw jsonb,
  p_email text default null
) returns boolean language plpgsql security definer set search_path = '' as $$
declare v_pay public.payments%ROWTYPE;
begin
  insert into public.payments(provider, provider_payment_id, user_id, status, approved, credits, amount_brl, product_code, checkout_id, raw, payer_email)
  values (p_provider, p_payment_id, p_user, p_status, p_approved, coalesce(p_credits, 0), p_amount, p_product, p_checkout, p_raw, lower(p_email))
  on conflict (provider, provider_payment_id) do update
     set status = excluded.status, raw = excluded.raw, approved = public.payments.approved or excluded.approved,
         payer_email = coalesce(public.payments.payer_email, excluded.payer_email),
         user_id = coalesce(public.payments.user_id, excluded.user_id),
         credits = case when public.payments.credited then public.payments.credits else excluded.credits end
  returning * into v_pay;
  select * into v_pay from public.payments p where p.id = v_pay.id for update;
  if p_approved and not v_pay.credited and v_pay.user_id is not null and v_pay.credits > 0 then
    perform public.credit_apply(v_pay.user_id, v_pay.credits, coalesce(p_reason, 'purchase'),
                                'pay:' || p_provider || ':' || p_payment_id, 'payment', v_pay.id::text,
                                format('%s (%s)', coalesce(p_product, 'créditos'), p_provider));
    update public.payments p set credited = true where p.id = v_pay.id;
    if p_checkout is not null then update public.checkouts c set status = 'paid' where c.id = p_checkout; end if;
    return true;
  end if;
  return false;
end $$;

-- estorno/chargeback: tira os créditos que ainda existirem (nunca deixa negativo)
create or replace function public.payment_reverse(p_provider text, p_payment_id text, p_status text, p_raw jsonb)
returns integer language plpgsql security definer set search_path = '' as $$
declare v_pay public.payments%ROWTYPE; v_taken integer := 0; r record;
begin
  select * into v_pay from public.payments p where p.provider = p_provider and p.provider_payment_id = p_payment_id for update;
  if not found then return 0; end if;
  update public.payments p set status = p_status, raw = coalesce(p_raw, p.raw) where p.id = v_pay.id;
  if v_pay.credited and not v_pay.reversed and v_pay.user_id is not null then
    select * into r from public.credit_apply(v_pay.user_id, -v_pay.credits, 'payment_reversal',
                                             'reverse:' || p_provider || ':' || p_payment_id, 'payment', v_pay.id::text,
                                             'Estorno/chargeback', null, true);
    v_taken := -coalesce(r.out_delta, 0);
    update public.payments p set reversed = true where p.id = v_pay.id;
  end if;
  return v_taken;
end $$;

-- ---------------------------------------------------------------- admin
create or replace function public.admin_adjust_credits(p_user uuid, p_delta integer, p_note text)
returns integer language plpgsql security definer set search_path = '' as $$
declare r record;
begin
  if auth.uid() is not null and not public.is_admin(auth.uid()) then
    raise exception 'apenas_admin' using errcode = '42501';
  end if;
  if p_note is null or length(trim(p_note)) < 3 then raise exception 'motivo_obrigatorio'; end if;
  select * into r from public.credit_apply(p_user, p_delta, case when p_delta > 0 then 'admin_grant' else 'admin_debit' end,
                                           'admin:' || gen_random_uuid()::text, 'admin', auth.uid()::text, p_note, auth.uid());
  return r.out_balance;
end $$;

create or replace function public.admin_overview(p_days integer default 30) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v jsonb;
begin
  if auth.uid() is not null and not public.is_admin(auth.uid()) then
    raise exception 'apenas_admin' using errcode = '42501';
  end if;
  select jsonb_build_object(
    'usuarios', (select count(*) from public.profiles),
    'receita_brl', (select coalesce(sum(p.amount_brl), 0) from public.payments p
                     where p.credited and not p.reversed and p.created_at > now() - make_interval(days => p_days)),
    'creditos_vendidos', (select coalesce(sum(l.delta), 0) from public.credit_ledger l
                           where l.reason in ('purchase', 'subscription') and l.created_at > now() - make_interval(days => p_days)),
    'creditos_usados', (select coalesce(sum(j.used_credits), 0) from public.jobs j where j.created_at > now() - make_interval(days => p_days)),
    'custo_usd', (select coalesce(sum(u.cost_usd), 0) from public.usage_costs u where u.created_at > now() - make_interval(days => p_days)),
    'saldo_em_carteiras', (select coalesce(sum(w.balance), 0) from public.wallets w),
    'jobs', (select jsonb_object_agg(s.status, s.n) from (select j.status, count(*) n from public.jobs j
              where j.created_at > now() - make_interval(days => p_days) group by j.status) s),
    'por_fornecedor', (select coalesce(jsonb_agg(x order by x.custo_usd desc), '[]'::jsonb) from (
              select u.provider, u.model, sum(u.units) unidades, min(u.unit) unidade, sum(u.cost_usd) custo_usd, sum(u.credits) creditos
                from public.usage_costs u where u.created_at > now() - make_interval(days => p_days) group by u.provider, u.model) x),
    'por_dia', (select coalesce(jsonb_agg(d order by d.dia), '[]'::jsonb) from (
              select date_trunc('day', u.created_at)::date dia, sum(u.cost_usd) custo_usd, sum(u.credits) creditos
                from public.usage_costs u where u.created_at > now() - make_interval(days => p_days) group by 1) d)
  ) into v;
  return v;
end $$;

-- ---------------------------------------------------------------- permissões das funções
revoke all on function public.credit_apply(uuid, integer, text, text, text, text, text, uuid, boolean) from public, anon, authenticated;
revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.rate_limit_hit(uuid, text, integer, integer) from public, anon, authenticated;
revoke all on function public.enqueue_job(uuid, uuid, text, jsonb, integer, text) from public, anon, authenticated;
revoke all on function public.claim_job(text) from public, anon, authenticated;
revoke all on function public.job_heartbeat(uuid, text, integer, text) from public, anon, authenticated;
revoke all on function public.job_charge(uuid, text, text, numeric, text, numeric, integer) from public, anon, authenticated;
revoke all on function public.job_finish(uuid, text, text, jsonb, boolean) from public, anon, authenticated;
revoke all on function public.payment_upsert_and_credit(text, text, uuid, text, boolean, integer, numeric, text, uuid, text, jsonb, text) from public, anon, authenticated;
revoke all on function public.user_id_by_email(text) from public, anon, authenticated;
revoke all on function public.payment_reverse(text, text, text, jsonb) from public, anon, authenticated;
revoke all on function public.setting_int(text, integer) from public, anon, authenticated;
revoke all on function public.cancel_my_job(uuid) from public, anon;
revoke all on function public.admin_adjust_credits(uuid, integer, text) from public, anon;
revoke all on function public.admin_overview(integer) from public, anon;
revoke all on function public.is_admin(uuid) from public, anon;

grant execute on function public.credit_apply(uuid, integer, text, text, text, text, text, uuid, boolean) to service_role;
grant execute on function public.rate_limit_hit(uuid, text, integer, integer) to service_role;
grant execute on function public.enqueue_job(uuid, uuid, text, jsonb, integer, text) to service_role;
grant execute on function public.claim_job(text) to service_role;
grant execute on function public.job_heartbeat(uuid, text, integer, text) to service_role;
grant execute on function public.job_charge(uuid, text, text, numeric, text, numeric, integer) to service_role;
grant execute on function public.job_finish(uuid, text, text, jsonb, boolean) to service_role;
grant execute on function public.payment_upsert_and_credit(text, text, uuid, text, boolean, integer, numeric, text, uuid, text, jsonb, text) to service_role;
grant execute on function public.user_id_by_email(text) to service_role;
grant execute on function public.payment_reverse(text, text, text, jsonb) to service_role;
grant execute on function public.setting_int(text, integer) to service_role;
grant execute on function public.cancel_my_job(uuid) to authenticated, service_role;
grant execute on function public.admin_adjust_credits(uuid, integer, text) to authenticated, service_role;
grant execute on function public.admin_overview(integer) to authenticated, service_role;
grant execute on function public.is_admin(uuid) to authenticated, service_role;

-- =====================================================================================
-- 20261207000300_rls.sql
-- =====================================================================================
-- Feuilleton - 3/5: RLS ligado e FORÇADO em todas as tabelas, permissões mínimas por coluna.
-- Regra geral: o usuário só lê o que é dele; escrita sensível (saldo, jobs, pagamentos) só pelas funções.

do $$
declare t text;
begin
  foreach t in array array['profiles', 'app_settings', 'wallets', 'credit_ledger', 'channels', 'projects', 'jobs',
                           'usage_costs', 'assets', 'checkouts', 'payments', 'subscriptions', 'rate_events'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('alter table public.%I force row level security', t);
    execute format('revoke all on table public.%I from anon', t);
    execute format('revoke all on table public.%I from authenticated', t);
    execute format('grant all on table public.%I to service_role', t);
    -- funções SECURITY DEFINER rodam como o dono (postgres); com FORCE RLS ele também precisa de política
    execute format('drop policy if exists internal_owner_all on public.%I', t);
    execute format('create policy internal_owner_all on public.%I as permissive for all to postgres using (true) with check (true)', t);
    execute format('drop policy if exists service_all on public.%I', t);
    execute format('create policy service_all on public.%I as permissive for all to service_role using (true) with check (true)', t);
  end loop;
end $$;

-- ---------------------------------------------------------------- leitura (dono ou admin)
grant select on public.profiles, public.wallets, public.credit_ledger, public.channels, public.projects, public.jobs,
               public.assets, public.checkouts, public.payments, public.subscriptions to authenticated;
grant select on public.usage_costs, public.app_settings to authenticated;  -- filtrado por política: só admin

drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles for select to authenticated
  using (id = (select auth.uid()) or public.is_admin((select auth.uid())));
drop policy if exists profiles_update on public.profiles;
create policy profiles_update on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
grant update (display_name) on public.profiles to authenticated;  -- o papel (role) não é editável pelo usuário

drop policy if exists settings_admin on public.app_settings;
create policy settings_admin on public.app_settings for select to authenticated using (public.is_admin((select auth.uid())));

do $$
declare t text;
begin
  foreach t in array array['wallets', 'credit_ledger', 'jobs', 'assets', 'checkouts', 'payments', 'subscriptions'] loop
    execute format('drop policy if exists %I on public.%I', t || '_select', t);
    execute format('create policy %I on public.%I for select to authenticated using (user_id = (select auth.uid()) or public.is_admin((select auth.uid())))', t || '_select', t);
  end loop;
end $$;

drop policy if exists usage_admin on public.usage_costs;
create policy usage_admin on public.usage_costs for select to authenticated using (public.is_admin((select auth.uid())));

-- ---------------------------------------------------------------- canais: CRUD do dono
grant insert, update, delete on public.channels to authenticated;
drop policy if exists channels_select on public.channels;
create policy channels_select on public.channels for select to authenticated
  using (user_id = (select auth.uid()) or public.is_admin((select auth.uid())));
drop policy if exists channels_insert on public.channels;
create policy channels_insert on public.channels for insert to authenticated with check (user_id = (select auth.uid()));
drop policy if exists channels_update on public.channels;
create policy channels_update on public.channels for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists channels_delete on public.channels;
create policy channels_delete on public.channels for delete to authenticated using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------- projetos: dono cria, edita campos criativos e apaga
grant insert (channel_id, title, topic, preset, style, tier, engine, aspect, duration_s, voice) on public.projects to authenticated;
grant update (channel_id, title, topic, preset, style, tier, engine, aspect, duration_s, voice, script, characters, shots, meta)
  on public.projects to authenticated;  -- status, render_path, thumb_path, estimate_credits: só o servidor/worker
grant delete on public.projects to authenticated;
drop policy if exists projects_select on public.projects;
create policy projects_select on public.projects for select to authenticated
  using (user_id = (select auth.uid()) or public.is_admin((select auth.uid())));
drop policy if exists projects_insert on public.projects;
create policy projects_insert on public.projects for insert to authenticated
  with check (user_id = (select auth.uid())
              and (channel_id is null or exists (select 1 from public.channels c where c.id = channel_id and c.user_id = (select auth.uid()))));
drop policy if exists projects_update on public.projects;
create policy projects_update on public.projects for update to authenticated
  using (user_id = (select auth.uid()) and status not in ('roteiro', 'produzindo'))
  with check (user_id = (select auth.uid())
              and (channel_id is null or exists (select 1 from public.channels c where c.id = channel_id and c.user_id = (select auth.uid()))));
drop policy if exists projects_delete on public.projects;
create policy projects_delete on public.projects for delete to authenticated
  using (user_id = (select auth.uid()) and status <> 'produzindo');

-- =====================================================================================
-- 20261207000400_storage.sql
-- =====================================================================================
-- Feuilleton - 4/5: Storage. Bucket privado 'media' com pastas por usuário: {user_id}/{project_id}/...
-- Upload só pelo worker (service_role). O usuário lê os próprios arquivos (o app entrega links assinados).

insert into storage.buckets (id, name, public, allowed_mime_types)
values ('media', 'media', false,
        array['image/png', 'image/jpeg', 'image/webp', 'video/mp4', 'audio/wav', 'audio/mpeg', 'text/plain', 'application/x-subrip', 'application/json'])
on conflict (id) do update set public = false, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists media_owner_read on storage.objects;
create policy media_owner_read on storage.objects for select to authenticated
  using (bucket_id = 'media' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists media_admin_read on storage.objects;
create policy media_admin_read on storage.objects for select to authenticated
  using (bucket_id = 'media' and public.is_admin((select auth.uid())));
-- Sem políticas de update. Insert/delete só nas pastas de referência do cliente (5/5);
-- todo o resto do bucket continua gravável apenas pelo service_role (worker/servidor).

-- =====================================================================================
-- 20261207000500_storage_refs.sql
-- =====================================================================================
-- Feuilleton - 5/5: o cliente agora pode subir prints do produto/personagem.
-- Só a pasta {user_id}/refs/... é gravável pelo próprio usuário; o resto do bucket segue fechado.
-- Leitura já está coberta por media_owner_read (4/5).

drop policy if exists media_owner_refs_insert on storage.objects;
create policy media_owner_refs_insert on storage.objects for insert to authenticated
  with check (
    bucket_id = 'media'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (storage.foldername(name))[2] = 'refs'
  );

drop policy if exists media_owner_refs_delete on storage.objects;
create policy media_owner_refs_delete on storage.objects for delete to authenticated
  using (
    bucket_id = 'media'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (storage.foldername(name))[2] = 'refs'
  );

-- =====================================================================================
-- DEPOIS de criar a SUA conta no site (/entrar → Criar conta), rode isto UMA vez,
-- trocando pelo seu e-mail, para liberar a página /app/admin:
--
--   update public.profiles set role = 'admin'
--    where id = (select id from auth.users where email = 'SEU-EMAIL@exemplo.com');
--
-- Conferir:  select p.role, u.email from public.profiles p join auth.users u on u.id = p.id;
-- =====================================================================================
