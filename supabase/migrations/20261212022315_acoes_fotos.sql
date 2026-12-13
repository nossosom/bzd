alter table public.acoes add column if not exists fotos text[] not null default '{}';
alter table public.acao_evolucao add column if not exists fotos text[] not null default '{}';
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('acoes','acoes', false, 10485760, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;
