-- Senha da cópia semanal no Google Drive do Artur (script ferramentas/copia-drive.gs).
-- O valor é sorteado dentro do banco e nunca fica no git.
create extension if not exists pgcrypto with schema extensions;
insert into public.bzd_config (chave, valor)
select 'copia_drive', encode(extensions.gen_random_bytes(32), 'hex')
where not exists (select 1 from public.bzd_config where chave = 'copia_drive');
