-- Ficha técnica da casa: o que o local oferece (PA, mesa, monitores, energia e outros), salvo na própria casa.
-- chave = nome da casa normalizado (o mesmo casaKey do app). Só a função bzd lê e grava.
create table if not exists public.casa_fichas (
  chave text primary key,
  nome text not null default '',
  pa text not null default '',
  mesa text not null default '',
  monitores text not null default '',
  energia text not null default '',
  outros text not null default '',
  fonte text not null default '',
  atualizado_por text,
  atualizado_em timestamptz not null default now()
);
alter table public.casa_fichas enable row level security;
revoke all on public.casa_fichas from anon, authenticated;
