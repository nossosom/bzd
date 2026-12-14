-- Ações: prazo com data de verdade (para ordenar e avisar atraso).
-- Coluna nova e opcional; o texto do prazo continua como está (combinado ou rótulo).
alter table public.acoes add column if not exists prazo_data date;

-- Preenche a data só onde o texto já traz dd/mm (ex.: "Antes de São Paulo (18/12)"). Não muda o texto.
do $$
declare r record; m text[]; d date;
begin
  for r in select id, prazo from public.acoes where prazo_data is null and prazo ~ '\d{1,2}/\d{1,2}' loop
    m := regexp_match(r.prazo, '(\d{1,2})/(\d{1,2})');
    begin
      d := make_date(extract(year from (now() at time zone 'America/Sao_Paulo'))::int, m[2]::int, m[1]::int);
      if d < (now() at time zone 'America/Sao_Paulo')::date - 60 then d := d + interval '1 year'; end if;
      update public.acoes set prazo_data = d where id = r.id;
    exception when others then null;
    end;
  end loop;
end $$;

create index if not exists acoes_prazo_data_idx on public.acoes (prazo_data);
