-- Quem já entrou no app (Equipe e acessos mostra "entrou há X dias" / "ainda não entrou")
alter table public.equipe add column if not exists visto_em timestamptz;
comment on column public.equipe.visto_em is 'Última vez que a pessoa abriu o app (gravado no login, no máximo 1 vez por hora; o modo ver como não grava)';
-- Aviso das 9h também com o show do dia
alter table public.push_inscricoes add column if not exists aviso_show jsonb;
comment on column public.push_inscricoes.aviso_show is 'Aviso das 9h do show do dia (título, texto, url, em, visto)';
