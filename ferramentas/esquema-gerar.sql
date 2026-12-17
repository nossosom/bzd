-- Estrutura (sem dados) de um esquema do banco: tabelas, chaves, índices, RLS, políticas, funções, gatilhos e cron.
-- A consulta mora no banco, na função public.bzd_esquema_sql (migração 20261217043454_conferir_banco_sem_chave),
-- e é a mesma que o fluxo "Conferir o banco" usa. À mão, no Supabase, troque ESQUEMAS por public, mercado ou financas:
select public.bzd_esquema_sql('ESQUEMAS') as sql;
