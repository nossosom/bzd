-- Conversa em cada ação: mensagens da equipe, com marcação de pessoas (@) que recebem aviso do app.
create table if not exists public.acao_mensagens (
  id bigserial primary key,
  acao_id bigint not null references public.acoes(id) on delete cascade,
  autor_id integer references public.equipe(id) on delete set null,
  autor text not null default '',
  texto text not null,
  mencoes integer[] not null default '{}',
  criado_em timestamptz not null default now()
);
create index if not exists acao_mensagens_acao_idx on public.acao_mensagens (acao_id, criado_em);
alter table public.acao_mensagens enable row level security;
revoke all on public.acao_mensagens from anon, authenticated;

-- aviso de quem foi marcado numa conversa (fica guardado até o celular buscar o texto)
alter table public.push_inscricoes add column if not exists aviso_conversa jsonb;
