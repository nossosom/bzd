-- Leitura da IA em segundo plano (23/12/2026): cada pedido vira um trabalho que segue no servidor mesmo que a
-- pessoa saia da tela de IA, feche o app ou perca o sinal; o resultado fica aqui até ela voltar. Só o servidor
-- (service_role) lê e grava. Trabalhos com mais de 7 dias são apagados pelo próprio servidor a cada pedido novo.
create table public.ia_trabalhos (
  id uuid primary key default gen_random_uuid(),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  quem integer not null,
  autor text not null default '',
  show_id text,
  estado text not null default 'lendo' check (estado in ('lendo', 'pronto', 'erro')),
  resultado jsonb,
  erro text
);
create index ia_trabalhos_quem_idx on public.ia_trabalhos (quem, criado_em desc);
create index ia_trabalhos_criado_idx on public.ia_trabalhos (criado_em);
alter table public.ia_trabalhos enable row level security;
revoke all on public.ia_trabalhos from anon, authenticated;
comment on table public.ia_trabalhos is 'Leituras da IA em segundo plano (ações ia_ler e ia_trabalho da função bzd).';
