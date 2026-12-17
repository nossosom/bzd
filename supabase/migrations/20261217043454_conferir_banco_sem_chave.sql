-- Conferência do banco sem chave nova: o fluxo "Conferir o banco" do GitHub chama a função bzd-banco,
-- que só aceita o token de identidade do próprio GitHub Actions (nossosom/bzd, ramo main) e chama estas
-- duas funções com a credencial de servidor. Só leitura, só estrutura (nada de dados), só para service_role.

-- Estrutura (sem dados) de um ou mais esquemas: tabelas, chaves, índices, RLS, políticas, funções, gatilhos e cron.
-- À mão: select public.bzd_esquema_sql('public');
create or replace function public.bzd_esquema_sql(esquemas text)
returns text language sql stable security definer
set search_path = pg_catalog, public
as $fn$
with esq(n) as (select unnest(string_to_array(esquemas, ','))),
tabs as (
  select c.oid, n.nspname s, c.relname t from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where c.relkind = 'r' and n.nspname in (select n from esq)
),
seqs as (
  select 10 o, s.nspname || '.' || c.relname k,
    format('create sequence if not exists %I.%I;', s.nspname, c.relname) l
  from pg_class c join pg_namespace s on s.oid = c.relnamespace
  where c.relkind = 'S' and s.nspname in (select n from esq)
),
cria as (
  select 20 o, t.s || '.' || t.t k,
    format(E'create table if not exists %I.%I (\n%s\n);', t.s, t.t,
      string_agg(format('  %I %s%s%s', a.attname, format_type(a.atttypid, a.atttypmod),
        case when a.attidentity in ('a','d') then ' generated ' || case a.attidentity when 'a' then 'always' else 'by default' end || ' as identity' else '' end,
        coalesce(' default ' || pg_get_expr(d.adbin, d.adrelid), '') ||
        case when a.attnotnull then ' not null' else '' end), E',\n' order by a.attnum)) l
  from tabs t join pg_attribute a on a.attrelid = t.oid and a.attnum > 0 and not a.attisdropped
  left join pg_attrdef d on d.adrelid = t.oid and d.adnum = a.attnum
  group by t.s, t.t
),
chaves as (
  select case when con.contype = 'f' then 40 else 30 end o, t.s || '.' || t.t || '.' || con.conname k,
    format('alter table %I.%I add constraint %I %s;', t.s, t.t, con.conname, pg_get_constraintdef(con.oid)) l
  from tabs t join pg_constraint con on con.conrelid = t.oid
),
indices as (
  select 50 o, t.s || '.' || i.relname k, pg_get_indexdef(i.oid) || ';' l
  from tabs t join pg_index x on x.indrelid = t.oid join pg_class i on i.oid = x.indexrelid
  where not exists (select 1 from pg_constraint con where con.conindid = i.oid)
),
rls as (
  select 60 o, t.s || '.' || t.t k, format('alter table %I.%I enable row level security;', t.s, t.t) l
  from tabs t join pg_class c on c.oid = t.oid where c.relrowsecurity
),
pols as (
  select 65 o, schemaname || '.' || tablename || '.' || policyname k,
    format('create policy %I on %I.%I as %s for %s to %s%s%s;', policyname, schemaname, tablename, permissive, cmd,
      array_to_string(roles, ', '), coalesce(' using (' || qual || ')', ''), coalesce(' with check (' || with_check || ')', '')) l
  from pg_policies where schemaname in (select n from esq)
),
funcs as (
  select 70 o, n.nspname || '.' || p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')' k,
    pg_get_functiondef(p.oid) || ';' l
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname in (select n from esq) and p.prokind in ('f','p')
    and not exists (select 1 from pg_depend dp where dp.objid = p.oid and dp.deptype = 'e')
),
gatilhos as (
  select 80 o, t.s || '.' || t.t || '.' || g.tgname k, pg_get_triggerdef(g.oid) || ';' l
  from tabs t join pg_trigger g on g.tgrelid = t.oid where not g.tgisinternal
),
tarefas as (
  select 90 o, j.jobname k,
    format('select cron.schedule(%L, %L, %L);', j.jobname, j.schedule, btrim(regexp_replace(j.command, '\s+', ' ', 'g'))) l
  from cron.job j
  where exists (select 1 from esq where j.command ~ ('\m' || esq.n || '\.') or j.jobname like (case esq.n when 'public' then 'bzd-%' else esq.n || '-%' end))
)
select string_agg(l, E'\n\n' order by o, k) as sql from (
  select * from seqs union all select * from cria union all select * from chaves union all select * from indices
  union all select * from rls union all select * from pols union all select * from funcs union all select * from gatilhos
  union all select * from tarefas
) x
$fn$;

-- Tudo o que a conferência precisa, numa chamada: estrutura dos 3 esquemas, migrações do registro e problemas de segurança.
create or replace function public.bzd_conferir_banco()
returns jsonb language sql stable security definer
set search_path = pg_catalog, public
as $fn$
  select jsonb_build_object(
    'esquemas', jsonb_build_object(
      'public', public.bzd_esquema_sql('public'),
      'mercado', public.bzd_esquema_sql('mercado'),
      'financas', public.bzd_esquema_sql('financas')),
    'migracoes', (select coalesce(jsonb_agg(version order by version), '[]'::jsonb) from supabase_migrations.schema_migrations),
    'problemas', (select coalesce(jsonb_agg(p order by p), '[]'::jsonb) from (
      select 'RLS desligado em ' || n.nspname || '.' || c.relname as p
        from pg_class c join pg_namespace n on n.oid = c.relnamespace
       where n.nspname in ('public','mercado','financas') and c.relkind in ('r','p') and not c.relrowsecurity
      union
      select 'acesso de ' || r.papel || ' em ' || n.nspname || '.' || c.relname
        from pg_class c join pg_namespace n on n.oid = c.relnamespace
        cross join (values ('anon'), ('authenticated')) r(papel)
       where n.nspname in ('public','mercado','financas') and c.relkind in ('r','p','v','m','f')
         and has_table_privilege(r.papel, c.oid, 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
      union
      select 'função aberta a anon/authenticated: ' || n.nspname || '.' || p.proname
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname in ('public','mercado','financas')
         and (has_function_privilege('anon', p.oid, 'execute') or has_function_privilege('authenticated', p.oid, 'execute'))
    ) x)
  );
$fn$;

revoke all on function public.bzd_esquema_sql(text) from public, anon, authenticated;
revoke all on function public.bzd_conferir_banco() from public, anon, authenticated;
grant execute on function public.bzd_esquema_sql(text) to service_role;
grant execute on function public.bzd_conferir_banco() to service_role;
