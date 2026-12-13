-- Alertas de exceção valem só até o dia do show.
-- Todo dia às 6h (horário de Brasília) os alertas de shows que já passaram são apagados.
create or replace function public.bzd_limpar_alertas_passados()
returns integer
language sql
security definer
set search_path = public
as $$
  with x as (
    update shows
       set alertas = '[]'::jsonb
     where data < (now() at time zone 'America/Sao_Paulo')::date
       and alertas <> '[]'::jsonb
    returning 1
  )
  select count(*)::int from x;
$$;

revoke all on function public.bzd_limpar_alertas_passados() from public, anon, authenticated;

select cron.unschedule('bzd-alertas-limpeza')
 where exists (select 1 from cron.job where jobname = 'bzd-alertas-limpeza');

select cron.schedule('bzd-alertas-limpeza', '0 9 * * *', 'select public.bzd_limpar_alertas_passados()');
