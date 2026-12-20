-- Telas na hora (20/12/2026): o ping de 5 em 5 minutos sempre achava a função dormindo (2 a 4 s para acordar).
-- Agora de minuto em minuto, na mesma região que as telas chamam (Oregon, ao lado do banco).
select cron.alter_job(
  job_id := (select jobid from cron.job where jobname = 'bzd-manter-acordado'),
  schedule := '* 0-2,10-23 * * *',
  command := $c$
  select net.http_get(url := 'https://axbpgfktzmjtlntdhape.supabase.co/functions/v1/bzd?ping=1&forceFunctionRegion=us-west-2', timeout_milliseconds := 5000);
  select net.http_get(url := 'https://axbpgfktzmjtlntdhape.supabase.co/functions/v1/bzd-acoes?ping=1&forceFunctionRegion=us-west-2', timeout_milliseconds := 5000);
  $c$
);
