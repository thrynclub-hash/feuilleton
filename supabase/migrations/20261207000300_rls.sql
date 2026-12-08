-- Feuilleton — 3/4: RLS ligado e FORÇADO em todas as tabelas, permissões mínimas por coluna.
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
