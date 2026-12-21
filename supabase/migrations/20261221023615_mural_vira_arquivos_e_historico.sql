-- Fim do mural (21/12/2026, pedido do Artur: "Acabei com o mural. Quero uma parte de IA única").
-- Nada é apagado: a tabela mural fica guardada como está (só leitura).
-- 1) Fotos e vídeos do mural passam a ser arquivos do show (aba Arquivos), no mesmo balde onde já estão.
alter table public.show_arquivos add column if not exists balde text not null default 'bzd-pastas';
alter table public.show_arquivos drop constraint if exists show_arquivos_balde_ck;
alter table public.show_arquivos add constraint show_arquivos_balde_ck check (balde in ('bzd-pastas', 'mural'));
insert into public.show_arquivos (show_id, nome, tipo, tamanho, caminho, balde, restrito, autor, criado_em)
select m.show_id,
       (case when m.tipo = 'video' then 'Vídeo do mural' else 'Foto do mural' end) || coalesce(': ' || left(nullif(trim(m.texto), ''), 80), ''),
       coalesce(o.metadata->>'mimetype', case when m.tipo = 'video' then 'video/mp4' else 'image/jpeg' end),
       coalesce((o.metadata->>'size')::bigint, 0), m.arquivo, 'mural', false, m.autor, m.criado_em
from public.mural m
left join storage.objects o on o.bucket_id = 'mural' and o.name = m.arquivo
where m.arquivo is not null
  and not exists (select 1 from public.show_arquivos a where a.balde = 'mural' and a.caminho = m.arquivo);
-- 2) Os recados de texto viram entradas do show (o histórico da IA mostra quem mandou o quê e quando).
--    Respostas do formulário técnico continuam valendo como "a aplicar".
insert into public.entradas (criado_em, autor, texto, show_id, resumo, aplicado)
select m.criado_em, m.autor, m.texto, m.show_id, 'Recado do mural',
       m.autor not in ('Formulário técnico', 'Formulário do contratante')
from public.mural m
where coalesce(trim(m.texto), '') <> ''
  and not exists (select 1 from public.entradas e where e.show_id = m.show_id and e.criado_em = m.criado_em and e.texto = m.texto);
create index if not exists entradas_show_id_idx on public.entradas (show_id, criado_em desc);
comment on table public.mural is 'Antigo mural dos shows (até 21/12/2026). Só leitura: as fotos e vídeos estão em show_arquivos (balde mural) e os textos em entradas.';
