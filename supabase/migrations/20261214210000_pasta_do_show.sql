-- Pasta do show: arquivos (fotos, PDFs, documentos) no Storage privado e links do Google Drive.
-- O acesso é só pela função bzd (chave de serviço), que confere o perfil de cada pessoa.
create table if not exists public.show_arquivos (
  id bigserial primary key,
  show_id text not null,
  nome text not null,
  tipo text,
  tamanho bigint not null default 0,
  caminho text,
  link text,
  restrito boolean not null default false,
  autor text,
  criado_em timestamptz not null default now(),
  constraint show_arquivos_um_destino check ((caminho is not null) <> (link is not null))
);
create index if not exists show_arquivos_show_idx on public.show_arquivos (show_id, criado_em desc);
alter table public.show_arquivos enable row level security;
-- sem policies: só a chave de serviço (função bzd) lê e grava

insert into storage.buckets (id, name, public, file_size_limit)
values ('bzd-pastas', 'bzd-pastas', false, 52428800)
on conflict (id) do update set public = false, file_size_limit = 52428800;
-- bucket privado e sem policies: ninguém acessa direto, só por link assinado gerado pela função
