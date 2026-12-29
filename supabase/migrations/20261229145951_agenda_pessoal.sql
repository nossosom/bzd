-- Agenda pessoal na Agenda do app (29/12/2026): cada pessoa liga a própria agenda (Google, Outlook ou iCloud)
-- colando uma vez o endereço secreto iCal. Aqui fica só esse endereço, cifrado pelo servidor (AES-GCM, preso ao id
-- da pessoa): quem abre o banco não lê o endereço nem os compromissos, que nunca são gravados (o servidor busca na hora).
create table if not exists public.agenda_pessoal (
  equipe_id integer primary key references public.equipe(id) on delete cascade,
  url text not null,
  criado_em timestamptz not null default now(),
  lido_em timestamptz,
  erro text
);
alter table public.agenda_pessoal enable row level security;
revoke all on public.agenda_pessoal from anon, authenticated;

-- a cópia diária não leva os endereços (cifrados, mas de cada um): depois de uma restauração, cada um liga de novo.
-- Igual à de 20261217040800, só com agenda_pessoal na lista do que fica de fora.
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
                   or (table_schema = 'public' and table_name not in ('backups','login_falhas','erros','agenda_pessoal'))) loop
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
