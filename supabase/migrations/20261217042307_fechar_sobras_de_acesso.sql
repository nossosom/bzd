-- Só o servidor (service_role) mexe no banco. Tira as sobras de acesso que o Supabase dá por padrão
-- a anon e authenticated (REFERENCES, TRIGGER, TRUNCATE nas tabelas do BZD e a função acao_prefixo),
-- e faz as tabelas novas do esquema public nascerem sem esse acesso.
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
revoke execute on function public.acao_prefixo(text) from public, anon, authenticated;
grant execute on function public.acao_prefixo(text) to service_role;
alter default privileges for role postgres in schema public revoke all on tables from anon, authenticated;
alter default privileges for role postgres in schema public revoke all on sequences from anon, authenticated;
