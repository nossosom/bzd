-- Mesa de luz não é mesa de som. Shows com mesa de LUZ (grandMA/"MA", Avolites, ChamSys, Hog...) no campo da
-- mesa de som (shows.equip->>'mesa'): a parte de luz sai do campo e vira a linha "Mesa de luz: ..." nas
-- informações do show (se o texto ainda não fala dela). Mesma regra de agenda/catalogo.js (MESA_LUZ).
create function public._luz_norm(t text) returns text language sql immutable as $$
  select replace(lower(translate(coalesce(t,''), 'ÁÀÂÃÄáàâãäÉÈÊËéèêëÍÌÎÏíìîïÓÒÔÕÖóòôõöÚÙÛÜúùûüÇç', 'AAAAAaaaaaEEEEeeeeIIIIiiiiOOOOOoooooUUUUuuuuCc')), '.', '')
$$;
create function public._eh_luz(t text) returns boolean language sql immutable as $$
  select public._luz_norm(t) ~ '\y(grand ?ma( ?[123])?|ma( ?[123]| ?onpc)?|dot ?2|avolites|tiger ?touch|titan( mobile| go| one| net)?|chamsys|magic ?q|mq ?\d{2,3}|(road |full )?hog( ?[234])?|jands|lightshark|daslight|sunlite|onyx|obsidian|etc (eos|ion|gio|element)|eos|gio|(mesa|console) de (luz|iluminac\w*))\y'
$$;

with partes as (
  select s.id, p.parte, p.ord
  from public.shows s,
       regexp_split_to_table(trim(s.equip->>'mesa'), '\s*(?:[,;+/]|\s(?:e|com)\s)\s*') with ordinality as p(parte, ord)
  where public._eh_luz(s.equip->>'mesa') and p.parte <> ''
), sep as (
  select id,
         coalesce(string_agg(parte, ', ' order by ord) filter (where not public._eh_luz(parte)), '') as som,
         string_agg(parte, ', ' order by ord) filter (where public._eh_luz(parte)) as luz
  from partes group by id
), hist as (
  insert into public.show_hist (show_id, quem, campo, de, para)
  select sep.id, 'Correção do app', 'equip', 'Mesa de som: ' || (s.equip->>'mesa'),
         case when sep.som <> '' then 'Mesa de som: ' || sep.som || E'\n' else '' end || 'Mesa de luz: ' || sep.luz
  from sep join public.shows s on s.id = sep.id
)
update public.shows s
set equip = case when sep.som <> '' then jsonb_set(s.equip, '{mesa}', to_jsonb(sep.som)) else s.equip - 'mesa' end,
    info = case when position(lower(sep.luz) in lower(coalesce(s.info, ''))) > 0 then s.info
                else trim(coalesce(s.info, '') || E'\n' || 'Mesa de luz: ' || sep.luz) end
from sep
where s.id = sep.id;

drop function public._eh_luz(text);
drop function public._luz_norm(text);
