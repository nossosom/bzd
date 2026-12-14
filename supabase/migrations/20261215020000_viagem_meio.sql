-- Viagem: o antigo "voo" agora guarda o meio de transporte (avião, ônibus ou van).
-- Os registros que já existem continuam como avião. Nenhum dado é apagado.
alter table public.voos add column if not exists meio text not null default 'aviao';
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'voos_meio_ck') then
    alter table public.voos add constraint voos_meio_ck check (meio in ('aviao', 'onibus', 'van'));
  end if;
end $$;
