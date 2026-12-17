-- Esquemas próprios dos apps Mercado e Finanças (antes as tabelas ficavam em public com prefixo mc_ e fin_).
-- Só o servidor (service_role) entra; o app nunca fala direto com o banco.
-- Depois desta migração, "mercado" e "financas" entram em Exposed schemas (Data API) no painel do Supabase.
create schema if not exists mercado;
create schema if not exists financas;
revoke all on schema mercado, financas from public, anon, authenticated;
grant usage on schema mercado, financas to service_role;
alter default privileges in schema mercado grant all on tables to service_role;
alter default privileges in schema mercado grant all on sequences to service_role;
alter default privileges in schema mercado grant execute on functions to service_role;
alter default privileges in schema financas grant all on tables to service_role;
alter default privileges in schema financas grant all on sequences to service_role;
alter default privileges in schema financas grant execute on functions to service_role;
alter default privileges in schema mercado revoke all on tables from anon, authenticated;
alter default privileges in schema financas revoke all on tables from anon, authenticated;
alter default privileges in schema mercado revoke execute on functions from public, anon, authenticated;
alter default privileges in schema financas revoke execute on functions from public, anon, authenticated;
