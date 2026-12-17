-- Os servidores novos do Mercado e do Finanças já usam os esquemas próprios.
-- Saem as visões e funções provisórias com os nomes antigos em public.
do $$
declare r record;
begin
  for r in select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
           where n.nspname = 'public' and c.relkind = 'v' and (c.relname like 'mc\_%' or c.relname like 'fin\_%') loop
    execute format('drop view public.%I', r.relname);
  end loop;
end $$;
drop function if exists public.mc_bump();
drop function if exists public.fin_bump();
drop function if exists public.fin_auto_cartao();
notify pgrst, 'reload schema';
