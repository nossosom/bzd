-- Mantém as funções bzd e bzd-acoes acordadas das 7h às 23h59 (Brasília), para a primeira abertura do dia não esperar a função "ligar".
-- Chama ?ping=1 a cada 5 minutos; o ping responde "ok" sem consultar o banco. Usa pg_cron + pg_net, que já estão no projeto (sem custo novo).
select cron.unschedule(jobid) from cron.job where jobname = 'bzd-manter-acordado';
select cron.schedule(
  'bzd-manter-acordado',
  '*/5 0-2,10-23 * * *',
  $$
  select net.http_get(url := 'https://axbpgfktzmjtlntdhape.supabase.co/functions/v1/bzd?ping=1', timeout_milliseconds := 5000);
  select net.http_get(url := 'https://axbpgfktzmjtlntdhape.supabase.co/functions/v1/bzd-acoes?ping=1', timeout_milliseconds := 5000);
  $$
);
