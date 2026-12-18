-- Mesa de luz é equipamento do contratante (item "mesaluz" do catálogo, agenda/catalogo.js), com o modelo.
-- Shows que já citam uma mesa de luz nas informações e ainda não têm o item marcado passam a ter:
-- o modelo (ex.: "console GrandMA Command Wing" -> "GrandMA Command Wing") ou "SIM" (só "mesa de luz").
-- Mesma leitura de BZD_CAT.mesaLuzDoTexto: a linha precisa falar de luz/mesa/console e linhas de contato ficam de fora.
-- As informações não mudam; o histórico do show registra a correção.
with linhas as (
  select s.id, t.n, t.ln
  from public.shows s, regexp_split_to_table(coalesce(s.info, ''), E'\n') with ordinality as t(ln, n)
  where s.status <> 'EXCLUIDO' and coalesce(s.equip->>'mesaluz', '') = ''
    and t.ln !~* '^\W*contatos?\M'
    and lower(t.ln) ~ '\m(mesa|console|luz|ilumina|dmx|lighting|grand ?ma|avolites|chamsys|lightshark)'
), marcas as (
  select id, n, ln,
    (regexp_match(ln, '(?i)(?:^|[^a-z0-9])(grand ?ma(?: ?[123])?|m\.?a\.?(?: ?[123]| ?onpc)?|dot ?2|avolites|tiger ?touch|titan(?: mobile| go| one| net)?|chamsys|magic ?q|mq ?\d{2,3}|(?:road |full )?hog(?: ?[234])?|jands|lightshark|daslight|sunlite|onyx|obsidian|etc (?:eos|ion|gio|element)|eos|gio)(?![a-z0-9])'))[1] as marca
  from linhas
), achados as (
  select distinct on (id) id,
    left(case when marca is not null
           then marca || coalesce((regexp_match(substr(ln, strpos(ln, marca) + length(marca)),
                  '^((?:\s+(?!(?:No|Na|Nos|Nas|E|Com|De|Da|Do|Para|Pra|Sem|Ou|Em)\M)[A-Z0-9][A-Za-z0-9-]*){0,4})'))[1], '')
           else 'SIM' end, 80) as modelo
  from marcas
  where marca is not null or ln ~* '(mesa|console) de (luz|ilumina)'
  order by id, (marca is null), n
), hist as (
  insert into public.show_hist (show_id, quem, campo, de, para)
  select id, 'Correção do app', 'equip', '', 'Mesa de luz: ' || modelo from achados
)
update public.shows s
set equip = coalesce(s.equip, '{}'::jsonb) || jsonb_build_object('mesaluz', a.modelo)
from achados a
where s.id = a.id;
