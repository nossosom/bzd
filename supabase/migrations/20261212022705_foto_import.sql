create table if not exists public.foto_import (
  id bigint generated always as identity primary key,
  token text not null unique,
  acao_id bigint not null references public.acoes(id) on delete cascade,
  tipo text not null default 'image/jpeg',
  b64 text not null,
  criado_em timestamptz not null default now()
);
alter table public.foto_import enable row level security;
