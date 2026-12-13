alter table public.foto_import alter column b64 drop not null;
alter table public.foto_import add column if not exists url text;
