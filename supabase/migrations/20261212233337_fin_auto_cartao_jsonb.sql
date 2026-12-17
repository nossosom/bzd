-- Migração do app Finanças, já aplicada no banco e registrada com este número.
-- O texto que rodou fica no histórico do banco (supabase_migrations.schema_migrations) e, por partes,
-- em nossosom/financas/supabase/sql. Não é repetido aqui para não ter duas cópias diferentes.
-- Depois, a migração 20261217035421 moveu essas tabelas de public.fin_* para o esquema financas;
-- a estrutura atual do Finanças está em nossosom/financas/supabase/esquema.sql.
select 1;
