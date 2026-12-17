-- Índices para as duas chaves estrangeiras que não tinham (apagar uma pessoa ou um voo não precisa varrer a tabela inteira).
-- Os índices "sem uso" que o Supabase aponta ficam: as tabelas ainda são pequenas, então o banco prefere ler tudo;
-- eles servem às chaves estrangeiras e ao histórico, que crescem.
create index if not exists acao_mensagens_autor_id_idx on public.acao_mensagens (autor_id);
create index if not exists cartoes_voo_id_idx on public.cartoes (voo_id);
