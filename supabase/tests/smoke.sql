-- Teste de fumaça do esquema (rodado num Postgres LOCAL descartável com um "shim" do Supabase; nunca em produção).
-- Uso: psql -v ON_ERROR_STOP=1 -f supabase/tests/smoke.sql
\set QUIET on
set client_min_messages = warning;
begin;

insert into auth.users(id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', 'ana@teste.local', '{"name":"Ana Teste"}'),
  ('00000000-0000-0000-0000-00000000000b', 'bia@teste.local', '{}');

do $$ begin
  assert (select balance from public.wallets where user_id = '00000000-0000-0000-0000-00000000000a') = 50, 'bônus de cadastro';
  assert (select count(*) from public.credit_ledger where user_id = '00000000-0000-0000-0000-00000000000a') = 1, 'extrato do bônus';
  assert (select display_name from public.profiles where id = '00000000-0000-0000-0000-00000000000a') = 'Ana Teste', 'perfil';
end $$;

-- ------------------------------------------------ como usuária comum (Ana)
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', true);
do $$
declare v_ch uuid; v_pr uuid; ok boolean;
begin
  assert (select count(*) from public.wallets) = 1, 'só vê a própria carteira';
  assert (select count(*) from public.profiles) = 1, 'só vê o próprio perfil';
  insert into public.channels(name, niche) values ('Caderno dos Signos', 'astrologia') returning id into v_ch;
  insert into public.projects(channel_id, title, tier) values (v_ch, 'Virgem ganhou na loteria', 'narrado') returning id into v_pr;
  perform set_config('test.project', v_pr::text, true);
  update public.projects set title = 'Novo título' where id = v_pr;
  ok := false; begin update public.projects set status = 'pronto' where id = v_pr; exception when insufficient_privilege then ok := true; end;
  assert ok, 'usuário não muda status do projeto';
  ok := false; begin update public.wallets set balance = 999999; exception when insufficient_privilege then ok := true; end;
  assert ok, 'usuário não mexe no saldo';
  ok := false; begin perform public.credit_apply('00000000-0000-0000-0000-00000000000a', 1000, 'purchase', 'hack-1'); exception when insufficient_privilege then ok := true; end;
  assert ok, 'usuário não chama credit_apply';
  ok := false; begin perform public.enqueue_job('00000000-0000-0000-0000-00000000000a', v_pr, 'produce', '{}', 0, 'x'); exception when insufficient_privilege then ok := true; end;
  assert ok, 'usuário não cria job direto (precisa passar pelo servidor)';
  ok := false; begin perform public.admin_adjust_credits('00000000-0000-0000-0000-00000000000a', 100, 'teste'); exception when insufficient_privilege then ok := true; end;
  assert ok, 'não-admin não ajusta créditos';
  ok := false; begin insert into public.projects(channel_id, title) values (gen_random_uuid(), 'canal alheio'); exception when insufficient_privilege or check_violation or foreign_key_violation then ok := true; end;
  assert ok, 'não cria projeto em canal alheio';
end $$;

-- Bia não enxerga nada da Ana
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000b', true);
do $$ begin
  assert (select count(*) from public.projects) = 0, 'Bia não vê projetos da Ana';
  assert (select count(*) from public.channels) = 0, 'Bia não vê canais da Ana';
  assert (select count(*) from public.credit_ledger) = 1, 'Bia só vê o próprio extrato';
end $$;

-- anon não lê nada
reset role; set local role anon;
do $$ declare ok boolean := false; begin
  begin perform count(*) from public.wallets; exception when insufficient_privilege then ok := true; end;
  assert ok, 'anon sem acesso';
end $$;

-- ------------------------------------------------ servidor/worker (service_role)
reset role; set local role service_role;
select set_config('request.jwt.claim.sub', '', true);
do $$
declare v_pr uuid := current_setting('test.project')::uuid; j public.jobs%ROWTYPE; j2 public.jobs%ROWTYPE; ok boolean; rest int; credited boolean;
begin
  j := public.enqueue_job('00000000-0000-0000-0000-00000000000a', v_pr, 'produce', '{"tier":"narrado"}', 40, 'clique-1');
  assert (select balance from public.wallets where user_id = '00000000-0000-0000-0000-00000000000a') = 10, 'reserva debitada';
  j2 := public.enqueue_job('00000000-0000-0000-0000-00000000000a', v_pr, 'produce', '{}', 40, 'clique-1');
  assert j2.id = j.id, 'idempotente: mesmo job';
  assert (select balance from public.wallets where user_id = '00000000-0000-0000-0000-00000000000a') = 10, 'idempotente: sem cobrança dupla';
  assert (select status from public.projects where id = v_pr) = 'produzindo', 'projeto produzindo';
  ok := false; begin perform public.enqueue_job('00000000-0000-0000-0000-00000000000a', v_pr, 'render', '{}', 100, 'clique-2');
    exception when others then ok := sqlerrm = 'saldo_insuficiente'; end;
  assert ok, 'saldo insuficiente bloqueia';
  ok := false; begin perform public.enqueue_job('00000000-0000-0000-0000-00000000000a', v_pr, 'render', '{}', 999999, 'clique-3');
    exception when others then ok := sqlerrm = 'job_acima_do_limite'; end;
  assert ok, 'teto por job';

  select * into j from public.claim_job('worker-1');
  assert j.status = 'running' and j.attempts = 1, 'worker pegou o job';
  assert (select count(*) from public.claim_job('worker-2')) = 0, 'fila vazia para o segundo worker';
  rest := public.job_charge(j.id, 'gemini', 'nano-banana-2.1', 3, 'imagem', 0.111, 27);
  assert rest = 13, 'restante do teto';
  ok := false; begin perform public.job_charge(j.id, 'fal', 'veo', 4, 'segundo', 0.2, 20); exception when others then ok := sqlerrm = 'limite_do_job'; end;
  assert ok, 'trava de custo por job';
  j := public.job_finish(j.id, 'failed', 'erro temporário', null, true);
  assert j.status = 'queued', 'falha temporária volta para a fila';
  update public.jobs set run_after = now() where id = j.id;
  select * into j from public.claim_job('worker-1');
  assert j.attempts = 2, 'segunda tentativa';
  j := public.job_finish(j.id, 'done', null, '{"video":"x.mp4"}', false);
  assert (select balance from public.wallets where user_id = '00000000-0000-0000-0000-00000000000a') = 23, 'devolveu 13 não usados';
  assert (select status from public.projects where id = v_pr) = 'pronto', 'projeto pronto';
  j := public.job_finish(j.id, 'done', null, null, false);
  assert (select balance from public.wallets where user_id = '00000000-0000-0000-0000-00000000000a') = 23, 'finalizar de novo não devolve 2x';
  assert (select count(*) from public.usage_costs) = 1, 'custo registrado';

  credited := public.payment_upsert_and_credit('mercadopago', 'pay-1', '00000000-0000-0000-0000-00000000000a', 'pending', false, 300, 29.9, 'teste', null, 'purchase', '{}');
  assert not credited, 'pendente não credita';
  credited := public.payment_upsert_and_credit('mercadopago', 'pay-1', '00000000-0000-0000-0000-00000000000a', 'approved', true, 300, 29.9, 'teste', null, 'purchase', '{}');
  assert credited, 'aprovado credita';
  credited := public.payment_upsert_and_credit('mercadopago', 'pay-1', '00000000-0000-0000-0000-00000000000a', 'approved', true, 300, 29.9, 'teste', null, 'purchase', '{}');
  assert not credited, 'webhook repetido não credita 2x';
  assert (select balance from public.wallets where user_id = '00000000-0000-0000-0000-00000000000a') = 323, 'saldo após compra';
  update public.wallets set balance = 100 where user_id = '00000000-0000-0000-0000-00000000000a';
  assert public.payment_reverse('mercadopago', 'pay-1', 'charged_back', '{}') = 100, 'estorno tira só o que existe';
  assert (select balance from public.wallets where user_id = '00000000-0000-0000-0000-00000000000a') = 0, 'nunca negativo';

  assert public.rate_limit_hit('00000000-0000-0000-0000-00000000000a', 'regen', 2, 60);
  assert public.rate_limit_hit('00000000-0000-0000-0000-00000000000a', 'regen', 2, 60);
  assert not public.rate_limit_hit('00000000-0000-0000-0000-00000000000a', 'regen', 2, 60), 'limite por janela';
  update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-00000000000b';
end $$;

-- ------------------------------------------------ admin (Bia)
reset role; set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000b', true);
do $$ declare v jsonb; begin
  assert public.admin_adjust_credits('00000000-0000-0000-0000-00000000000a', 500, 'Cortesia de teste') = 500, 'admin adiciona créditos';
  assert (select count(*) from public.projects) = 1, 'admin vê todos os projetos';
  v := public.admin_overview(30);
  assert (v ->> 'usuarios')::int = 2, 'painel admin';
end $$;

-- cancelar job na fila devolve tudo
reset role; set local role service_role;
do $$ declare j public.jobs%ROWTYPE; begin
  j := public.enqueue_job('00000000-0000-0000-0000-00000000000a', current_setting('test.project')::uuid, 'render', '{}', 200, 'clique-9');
end $$;
reset role; set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', true);
do $$ declare j public.jobs%ROWTYPE; begin
  select * into j from public.jobs where idempotency_key = 'clique-9';
  j := public.cancel_my_job(j.id);
  assert j.status = 'canceled', 'cancelado';
  assert (select balance from public.wallets) = 500, 'reserva devolvida no cancelamento';
end $$;

-- compra na Kiwify antes do cadastro: credita quando a pessoa cria a conta com o mesmo e-mail
reset role; set local role service_role;
do $$ begin
  assert not public.payment_upsert_and_credit('kiwify', 'ord-1', public.user_id_by_email('nova@teste.local'), 'paid', true, 1200, 109, 'criador', null, 'purchase', '{}', 'Nova@Teste.local'), 'sem conta ainda';
end $$;
reset role;
insert into auth.users(id, email) values ('00000000-0000-0000-0000-00000000000c', 'nova@teste.local');
do $$ begin
  assert (select balance from public.wallets where user_id = '00000000-0000-0000-0000-00000000000c') = 1250, 'bônus + compra anterior';
end $$;

reset role;
\echo 'SMOKE OK: RLS, créditos atômicos, fila, pagamentos, limites e admin'
rollback;
