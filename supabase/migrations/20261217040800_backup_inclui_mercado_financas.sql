-- A cópia diária (bzd_backup) lia só as tabelas de public. Com o Mercado e o Finanças nos esquemas próprios,
-- as tabelas deles voltam para a cópia com as mesmas chaves de antes (mc_* e fin_*), para nada mudar em quem lê a cópia.
CREATE OR REPLACE FUNCTION public.bzd_backup()
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare d jsonb := '{}'::jsonb; t record; j jsonb; r bigint;
begin
  for t in select table_schema s, table_name n,
                  case table_schema when 'mercado' then 'mc_' when 'financas' then 'fin_' else '' end || table_name chave
             from information_schema.tables
            where table_type = 'BASE TABLE'
              and (table_schema in ('mercado', 'financas')
                   or (table_schema = 'public' and table_name not in ('backups','login_falhas','erros'))) loop
    execute format('select coalesce(jsonb_agg(to_jsonb(x)), ''[]''::jsonb) from %I.%I x', t.s, t.n) into j;
    d := d || jsonb_build_object(t.chave, j);
  end loop;
  insert into backups (dados) values (d) returning id into r;
  delete from backups where quando < now() - interval '30 days';
  delete from login_falhas where quando < now() - interval '2 days';
  delete from erros where quando < now() - interval '90 days';
  return r;
end $function$;
revoke all on function public.bzd_backup() from public, anon, authenticated;
