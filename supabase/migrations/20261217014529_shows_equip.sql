-- Etapa 2b da auditoria: os equipamentos do contratante saem do texto do show (linhas "Multicabo: SIM" em shows.info)
-- e passam a morar num campo próprio: shows.equip = { chave do catálogo: "SIM" | "NÃO" }, e a mesa guarda o modelo.
-- As chaves são as de agenda/catalogo.js. A leitura abaixo é a mesma de supabase/functions/_shared/equip.ts (eqDoTexto):
-- vale a primeira linha de cada item, as repetidas saem, e uma segunda "Mesa de som" com outro modelo fica no texto como "Mesa: ...".

alter table public.shows add column if not exists equip jsonb not null default '{}'::jsonb;
comment on column public.shows.equip is
  'Equipamentos do contratante. Chaves de agenda/catalogo.js: {"multicabo":"SIM","corpo":"NÃO","mesa":"Yamaha CL5",...}';

create or replace function public.bzd_eq_migrar(p_info text, out equip jsonb, out resto text, out achou boolean)
language plpgsql as $$
declare
  cat constant jsonb := '{"mesa de som":"mesa","multicabo":"multicabo","monitores":"monitores","side fill":"sidefill",
    "corpo de bateria":"corpo","ferragens de bateria":"ferragens","banco de bateria":"banco","tapete para bateria":"tapete",
    "kit de percussao":"percussao","estantes de percussao":"estantes","praticaveis":"praticaveis","luz":"luz","camarim":"camarim"}';
  l text; t text; m text[]; k text; v text; fica text[] := '{}';
begin
  equip := '{}'; achou := false;
  foreach l in array string_to_array(coalesce(p_info, ''), E'\n') loop
    t := btrim(l, E' \t\r\n');
    if t ~* '^(\[[^]]*\]\s*)?Equipamentos do contratante\s*:?$' then achou := true; continue; end if;
    m := regexp_match(t, '^([^:]{2,40}):\s*(.+)$');
    k := null; v := null;
    if m is not null then
      k := cat ->> regexp_replace(lower(translate(btrim(m[1]),
        'áàâãäéèêëíìîïóòôõöúùûüçÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇ', 'aaaaaeeeeiiiiooooouuuucAAAAAEEEEIIIIOOOOOUUUUC')), '\s+', ' ', 'g');
      v := btrim(m[2]);
      if v ~* '^s(im)?$' then v := 'SIM';
      elsif v ~* '^n(ão|ao|ã|a|ÃO|Ã)?$' then v := 'NÃO';
      elsif k = 'mesa' and v <> '' then v := left(v, 80);
      else v := null;
      end if;
    end if;
    if k is null or v is null then fica := fica || l; continue; end if;
    achou := true;
    if not equip ? k then equip := equip || jsonb_build_object(k, v); continue; end if;
    if k = 'mesa' and equip ->> 'mesa' <> v and v not in ('SIM', 'NÃO') then fica := fica || ('Mesa: ' || v); end if;
  end loop;
  resto := btrim(regexp_replace(array_to_string(fica, E'\n'), E'\n{3,}', E'\n\n', 'g'), E' \t\r\n');
end $$;

-- cópia do texto antigo de cada show mudado, como a limpeza de informações já faz (entradas, aplicado = false)
insert into public.entradas (autor, texto, show_id, resumo, aplicado)
select 'backup equipamentos', s.info, s.id, 'info antes de os equipamentos irem para shows.equip', false
from public.shows s, lateral public.bzd_eq_migrar(s.info) r
where s.info is not null and r.achou;

with x as (
  select s.id, r.equip, r.resto from public.shows s, lateral public.bzd_eq_migrar(s.info) r
  where s.info is not null and r.achou
)
update public.shows s set equip = x.equip, info = x.resto from x where s.id = x.id;

drop function public.bzd_eq_migrar(text);
