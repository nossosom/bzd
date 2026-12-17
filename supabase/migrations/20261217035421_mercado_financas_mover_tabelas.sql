-- Move public.mc_* para mercado.* e public.fin_* para financas.* (sem o prefixo).
-- Deixa em public visões provisórias com os nomes antigos, só para o servidor antigo não falhar
-- nos minutos entre esta mudança e a publicação do servidor novo. Elas saem na migração seguinte.
do $$
declare r record; novo text; esq text; pre text;
begin
  foreach pre in array array['mc_','fin_'] loop
    esq := case pre when 'mc_' then 'mercado' else 'financas' end;
    for r in select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
             where n.nspname = 'public' and c.relkind = 'r' and c.relname like pre || '%' loop
      novo := substr(r.relname, length(pre) + 1);
      execute format('alter table public.%I set schema %I', r.relname, esq);
      execute format('alter table %I.%I rename to %I', esq, r.relname, novo);
      execute format('revoke all on %I.%I from public, anon, authenticated', esq, novo);
      execute format('grant all on %I.%I to service_role', esq, novo);
      execute format('create view public.%I with (security_invoker = true) as select * from %I.%I', r.relname, esq, novo);
      execute format('revoke all on public.%I from public, anon, authenticated', r.relname);
      execute format('grant all on public.%I to service_role', r.relname);
    end loop;
    -- índices, sequências e restrições sem o prefixo
    for r in select c.relname, c.relkind from pg_class c join pg_namespace n on n.oid = c.relnamespace
             where n.nspname = esq and c.relkind in ('i','S') and c.relname like pre || '%' loop
      execute format('alter %s %I.%I rename to %I', case r.relkind when 'i' then 'index' else 'sequence' end,
                     esq, r.relname, substr(r.relname, length(pre) + 1));
    end loop;
    for r in select con.conname, cl.relname from pg_constraint con join pg_class cl on cl.oid = con.conrelid
             join pg_namespace n on n.oid = cl.relnamespace
             where n.nspname = esq and con.conname like pre || '%' and con.contype not in ('p','u','x') loop
      execute format('alter table %I.%I rename constraint %I to %I', esq, r.relname, r.conname, substr(r.conname, length(pre) + 1));
    end loop;
    execute format('grant all on all sequences in schema %I to service_role', esq);
    execute format('revoke all on all sequences in schema %I from public, anon, authenticated', esq);
  end loop;
end $$;

-- Funções nos esquemas novos, com caminho fixo
create or replace function mercado.bump() returns bigint language sql set search_path = mercado as $$
  update meta set ver = ver + 1 where chave = 'ver' returning ver; $$;
create or replace function financas.bump() returns bigint language sql set search_path = financas as $$
  update meta set ver = ver + 1 where chave = 'ver' returning ver; $$;
create or replace function financas.auto_cartao() returns integer language plpgsql security definer set search_path = financas as $$
declare
  hoje date := (now() at time zone 'America/Sao_Paulo')::date;
  ids uuid[];
  n integer;
begin
  with up as (
    update lanc l set
      status = 'pago',
      pago_em = l.vencimento,
      pago_por = coalesce(l.quem, 'Artur'),
      valor_pago = l.valor,
      pago_de = coalesce(nullif(l.pago_de, ''), 'Cartão Ourocard'),
      obs = coalesce(nullif(l.obs, ''), 'Marcada sozinha: débito automático no cartão'),
      atualizado_em = now()
    where l.forma = 'cartao' and l.status = 'aberto'
      and coalesce(l.apagado, false) = false
      and l.vencimento is not null and l.vencimento <= hoje
    returning l.id
  ) select array_agg(id) into ids from up;
  n := coalesce(array_length(ids, 1), 0);
  if n > 0 then
    insert into log(por, acao, detalhe)
      values ('Claude', 'auto_cartao', jsonb_build_object('ids', to_jsonb(ids), 'dia', hoje));
    perform bump();
  end if;
  return n;
end $$;
revoke all on function mercado.bump(), financas.bump(), financas.auto_cartao() from public, anon, authenticated;
grant execute on function mercado.bump(), financas.bump(), financas.auto_cartao() to service_role;

-- As antigas passam a chamar as novas até saírem (próxima migração)
create or replace function public.mc_bump() returns bigint language sql set search_path = '' as $$ select mercado.bump(); $$;
create or replace function public.fin_bump() returns bigint language sql set search_path = '' as $$ select financas.bump(); $$;
create or replace function public.fin_auto_cartao() returns integer language sql set search_path = '' as $$ select financas.auto_cartao(); $$;

-- Tarefas agendadas apontando para os nomes novos
select cron.alter_job((select jobid from cron.job where jobname = 'financas-cartao-auto'), command := 'select financas.auto_cartao()');
select cron.alter_job((select jobid from cron.job where jobname = 'financas-avisos'),
  command := $c$select net.http_post(url:='https://axbpgfktzmjtlntdhape.supabase.co/functions/v1/financas', body:=jsonb_build_object('acao','tarefa_avisos','token',(select valor from financas.meta where chave='tarefa_token')), headers:='{"Content-Type":"application/json"}'::jsonb, timeout_milliseconds:=60000)$c$);
select cron.alter_job((select jobid from cron.job where jobname = 'financas-resumo'),
  command := $c$select net.http_post(url:='https://axbpgfktzmjtlntdhape.supabase.co/functions/v1/financas-resumo', body:=jsonb_build_object('token',(select valor from financas.meta where chave='tarefa_token')), timeout_milliseconds:=20000)$c$);

notify pgrst, 'reload schema';
