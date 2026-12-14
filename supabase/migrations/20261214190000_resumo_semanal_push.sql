-- Resumo da semana para admin (segunda, 8h de Brasília) e botão "Adiar para amanhã" na notificação.
-- Só acrescenta: nenhuma linha existente é apagada ou mudada.
alter table public.push_inscricoes add column if not exists aviso_semanal jsonb;

select cron.unschedule('bzd-resumo-semanal') where exists (select 1 from cron.job where jobname = 'bzd-resumo-semanal');
select cron.schedule(
  'bzd-resumo-semanal',
  '0 11 * * 1',
  $$
  select net.http_post(
    url := 'https://axbpgfktzmjtlntdhape.supabase.co/functions/v1/bzd-acoes?cron=semanal',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-bzd-cron', (select valor from public.bzd_config where chave = 'cron_atrasadas')),
    body := '{}'::jsonb,
    timeout_milliseconds := 30000
  );
  $$
);
