-- Casa de show separada do nome do evento (pedido do Artur, 17/12/2026: "Não necessariamente o nome do evento é o nome da casa de show").
-- shows.titulo continua sendo o nome do evento; shows.casa passa a ser o nome do lugar, editável no app.
-- Conversão dos shows que já existem (nada é apagado; título e local ficam como estão):
--   1) o começo do local, quando é nome de lugar ("Casa X, Cidade/UF" -> "Casa X");
--   2) senão, a parte do título antes de " – " (como o app fazia até hoje);
--   3) vazio quando nenhum dos dois é um lugar (só cidade, endereço de rua, "Corporativo", recesso, reunião).
-- A mesma regra está no servidor (casaPalpite em supabase/functions/bzd/show.ts) para show novo que chega da agenda Google.

alter table public.shows add column if not exists casa text;

create or replace function public._casa_palpite(t text, l text) returns text
language plpgsql immutable set search_path = '' as $$
declare
  cid constant text := '([A-Za-zÀ-ú'' .]+/\s?[A-Z]{2}\y|\y\d{5}-?\d{3}\y|^[A-Za-zÀ-ú'' .]+ - [A-Z]{2}$)';
  gen constant text := '^(show|shows|evento|festa|ensaio|lembretes?|casamento|aniversario|particular|corporativo|formatura|confraternizacao|a definir|sem nome|recesso|reuniao)$|^(recesso|reuniao) ';
  ac constant text := 'áàâãäéèêëíìîïóòôõöúùûüçÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇ';
  sa constant text := 'aaaaaeeeeiiiiooooouuuucAAAAAEEEEIIIIOOOOOUUUUC';
  c text; k text; p text; ps text[] := '{}';
begin
  l := btrim(coalesce(l, ''));
  if l <> '' and l !~* '^(av|avenida|rua|r|rod|rodovia|estrada|alameda|travessa|qd|quadra|lote|km)\y' and l !~* 'indefinid|a definir' then
    foreach p in array string_to_array(l, ',') loop
      p := btrim(p);
      if p <> '' and p !~ cid then ps := ps || p; end if;
    end loop;
    c := left(array_to_string(ps, ', '), 80);
    k := btrim(regexp_replace(lower(translate(c, ac, sa)), '[^a-z0-9]+', ' ', 'g'));
    if length(k) >= 2 and k !~ gen and c !~ cid then return c; end if;
  end if;
  c := btrim((regexp_split_to_array(regexp_replace(coalesce(t, ''), '\[[^\]]*\]', '', 'g'), '\s[–—-]\s'))[1]);
  k := btrim(regexp_replace(lower(translate(c, ac, sa)), '[^a-z0-9]+', ' ', 'g'));
  if length(k) >= 2 and k !~ gen and c !~ cid then return left(c, 80); end if;
  return '';
end $$;

update public.shows set casa = public._casa_palpite(titulo, local) where casa is null;

alter table public.shows alter column casa set default '', alter column casa set not null;
comment on column public.shows.casa is 'Nome da casa de show (o lugar). Separado de titulo (nome do evento). Ficha da casa e "último show na mesma casa" usam este campo.';

drop function public._casa_palpite(text, text);
