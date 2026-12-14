-- Voos do show, cartões de embarque (só dono e admin), nomes aprendidos e histórico "quem mudou o quê".
-- Tudo com RLS ligado e sem policies: só a função bzd (service role) lê e grava.

create table if not exists public.voos (
  id bigserial primary key,
  show_id text,
  cia text,
  numero text not null,
  origem text,
  destino text,
  data date not null,
  partida text,          -- "HH:MM" no horário local da origem
  chegada text,          -- "HH:MM" no horário local do destino
  localizador text,      -- só admin e quem edita a agenda veem
  pessoas jsonb not null default '[]'::jsonb,   -- [{id, nome}]
  criado_por text,
  criado_em timestamptz not null default now()
);
create index if not exists voos_show_idx on public.voos (show_id);
create index if not exists voos_data_idx on public.voos (data);
alter table public.voos enable row level security;

create table if not exists public.cartoes (
  id bigserial primary key,
  voo_id bigint references public.voos(id) on delete set null,
  show_id text,
  pessoa_id integer not null,
  pessoa_nome text,
  numero text,
  origem text,
  destino text,
  data date not null,
  partida text,
  assento text,
  caminho text not null,
  tipo text,
  criado_por text,
  criado_em timestamptz not null default now()
);
create index if not exists cartoes_pessoa_idx on public.cartoes (pessoa_id, data);
create index if not exists cartoes_data_idx on public.cartoes (data);
alter table public.cartoes enable row level security;

-- nome impresso no cartão -> pessoa da equipe (aprendido quando alguém confirma)
create table if not exists public.voo_nomes (
  chave text primary key,
  pessoa_id integer not null,
  atualizado_em timestamptz not null default now()
);
alter table public.voo_nomes enable row level security;

create table if not exists public.show_hist (
  id bigserial primary key,
  show_id text not null,
  quem text,
  quando timestamptz not null default now(),
  campo text not null,
  de text,
  para text
);
create index if not exists show_hist_show_idx on public.show_hist (show_id, quando desc);
alter table public.show_hist enable row level security;

-- bucket privado dos cartões (PDF ou imagem), 10 MB por arquivo, sem policies
insert into storage.buckets (id, name, public, file_size_limit)
values ('bzd-cartoes', 'bzd-cartoes', false, 10485760)
on conflict (id) do update set public = false, file_size_limit = 10485760;

-- limpeza diária às 4h10 (Brasília): cartões 7 dias depois do voo e arquivos temporários
do $$ begin
  perform cron.unschedule('bzd-limpar-cartoes') where exists (select 1 from cron.job where jobname = 'bzd-limpar-cartoes');
  perform cron.schedule('bzd-limpar-cartoes', '10 7 * * *', $c$
    select net.http_post(
      url := 'https://axbpgfktzmjtlntdhape.supabase.co/functions/v1/bzd',
      headers := jsonb_build_object('Content-Type','application/json','x-bzd-cron',(select valor from public.bzd_config where chave='cron_atrasadas')),
      body := '{"acao":"cron_cartoes"}'::jsonb,
      timeout_milliseconds := 20000);
  $c$);
end $$;
