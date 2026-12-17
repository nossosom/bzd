-- Índices nas chaves estrangeiras apontadas pelo Supabase (deixa listas de ações, evoluções e entradas mais rápidas)
create index if not exists acao_evolucao_acao_id_idx on public.acao_evolucao (acao_id);
create index if not exists acoes_responsavel_id_idx on public.acoes (responsavel_id);
create index if not exists entradas_show_id_idx on public.entradas (show_id);
create index if not exists foto_import_acao_id_idx on public.foto_import (acao_id);
