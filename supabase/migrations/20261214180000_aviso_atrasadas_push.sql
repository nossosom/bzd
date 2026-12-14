-- Aviso diário das ações atrasadas (notificação do próprio app BZD, às 9h de Brasília).
-- Cada pessoa liga o aviso no celular dela, na tela de Ações. Só recebe quem tem ação atrasada como responsável.
-- Nada sai por WhatsApp, e-mail ou SMS. Não apaga nem muda nenhum dado existente.

-- Inscrições de notificação (uma por celular/navegador). Só a função (chave de serviço) lê e escreve.
create table if not exists public.push_inscricoes (
  id bigserial primary key,
  equipe_id integer not null references public.equipe(id) on delete cascade,
  endpoint text not null unique,
  aviso jsonb,
  criado_em timestamptz not null default now(),
  ultimo_envio timestamptz
);
create index if not exists push_inscricoes_equipe_idx on public.push_inscricoes (equipe_id);
alter table public.push_inscricoes enable row level security;
revoke all on public.push_inscricoes from anon, authenticated;

-- Configurações internas da função (chaves da notificação e senha do agendador). Ninguém do app lê esta tabela.
-- As chaves da notificação são criadas pela própria função no primeiro uso e nunca vão para o git.
create table if not exists public.bzd_config (
  chave text primary key,
  valor text not null
);
alter table public.bzd_config enable row level security;
revoke all on public.bzd_config from anon, authenticated;
insert into public.bzd_config (chave, valor)
values ('cron_atrasadas', replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''))
on conflict (chave) do nothing;

-- Todo dia às 9h de Brasília (12h UTC) a função manda o aviso para quem tem ação atrasada.
select cron.unschedule(jobid) from cron.job where jobname = 'bzd-aviso-atrasadas';
select cron.schedule(
  'bzd-aviso-atrasadas',
  '0 12 * * *',
  $$
  select net.http_post(
    url := 'https://axbpgfktzmjtlntdhape.supabase.co/functions/v1/bzd-acoes?cron=atrasadas',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-bzd-cron', (select valor from public.bzd_config where chave = 'cron_atrasadas')),
    body := '{}'::jsonb,
    timeout_milliseconds := 30000
  );
  $$
);
