-- Link do contratante por show: a produção pode cancelar o link e gerar outro.
-- versao 0 = link antigo (já enviado antes desta mudança), que continua valendo até ser cancelado.
create table if not exists public.form_links (
  show_id text primary key references public.shows(id) on delete cascade,
  versao integer not null default 0,
  cancelado boolean not null default false,
  atualizado_em timestamptz not null default now(),
  atualizado_por text
);
alter table public.form_links enable row level security;
-- sem políticas: só a função bzd (chave de serviço) lê e grava.
