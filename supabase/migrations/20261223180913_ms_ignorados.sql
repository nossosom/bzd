-- Mídia Sonora: show excluído de propósito no app não volta pela sincronização (dez/2026).
-- shows.ms_id = id do evento na Mídia Sonora (msNNNN), vindo da linha [sync-midiasonora] da agenda Google.
alter table public.shows add column if not exists ms_id text;
create index if not exists shows_ms_id on public.shows (ms_id);

-- ids da Mídia Sonora que a sincronização não recria (o script lê pela ação ms_ignorados)
create table if not exists public.ms_ignorados (
  ms_id text primary key,
  rotulo text not null default '',
  criado_por text,
  criado_em timestamptz not null default now()
);
alter table public.ms_ignorados enable row level security;
revoke all on public.ms_ignorados from anon, authenticated;

-- Espaço Matadouro, Barreiras (26/12/2026): caiu e foi apagado em 23/12, mas a Mídia Sonora ainda mostra
insert into public.ms_ignorados (ms_id, rotulo, criado_por) values ('1929', 'Espaço Matadouro, Barreiras – 26/12/2026', 'Artur Senna')
on conflict (ms_id) do nothing;
