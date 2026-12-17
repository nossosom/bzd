-- Número fixo de cada ação por área (T-3, P-5, DM-1, B-2, C-1). Nunca reaproveita número.
-- Se a ação muda de setor, ganha o próximo número do setor novo; o antigo fica escrito no histórico.
alter table acoes add column if not exists codigo text;
create table if not exists acao_codigos (setor text primary key, ultimo int not null default 0);
alter table acao_codigos enable row level security;
revoke all on acao_codigos from anon, authenticated;

create or replace function acao_prefixo(s text) returns text language sql immutable as $$
  select case s when 'Técnica' then 'T' when 'Produção' then 'P' when 'Direção musical' then 'DM'
                when 'Banda' then 'B' when 'Capas' then 'C' else 'A' end
$$;

create or replace function acao_codigo_trg() returns trigger language plpgsql security definer set search_path = public as $$
declare n int; pre text := acao_prefixo(new.setor);
begin
  if tg_op = 'UPDATE' and new.setor is not distinct from old.setor then
    new.codigo := old.codigo; return new;
  end if;
  if tg_op = 'INSERT' and new.codigo is not null and split_part(new.codigo, '-', 1) = pre then return new; end if;
  insert into acao_codigos (setor, ultimo) values (coalesce(new.setor, ''), 1)
    on conflict (setor) do update set ultimo = acao_codigos.ultimo + 1 returning ultimo into n;
  new.codigo := pre || '-' || n;
  if tg_op = 'UPDATE' and old.codigo is not null then
    insert into acao_evolucao (acao_id, autor, status_de, status_para, texto, fotos)
    values (new.id, coalesce(new.atualizado_por, 'BZD'), new.status, new.status,
            'Novo número ' || new.codigo || ' no setor ' || coalesce(new.setor, '') || ' (era ' || old.codigo || ')', '{}');
  end if;
  return new;
end $$;
revoke all on function acao_codigo_trg() from anon, authenticated, public;

-- números das ações que já existem, na ordem em que foram criadas
with r as (select id, acao_prefixo(setor) || '-' || row_number() over (partition by setor order by ordem, id) c from acoes where codigo is null)
update acoes a set codigo = r.c from r where a.id = r.id;
insert into acao_codigos (setor, ultimo)
  select setor, count(*) from acoes group by setor
  on conflict (setor) do update set ultimo = greatest(acao_codigos.ultimo, excluded.ultimo);

drop trigger if exists acoes_codigo on acoes;
create trigger acoes_codigo before insert or update of setor on acoes for each row execute function acao_codigo_trg();
