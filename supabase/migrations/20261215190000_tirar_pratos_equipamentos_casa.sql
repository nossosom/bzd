-- Artur (15/12): "Tirar do equipamentos da casa pratos".
-- Tira a linha "Pratos: SIM/NÃO" da lista de equipamentos do contratante nos shows.
-- Em 15/12 eram 7 shows, todos com "Pratos: NÃO". Anotações livres (ex.: "estantes de prato") ficam.
update shows
   set info = regexp_replace(info, '(^|\n)[ \t]*Pratos[ \t]*:[ \t]*(SIM|NÃO|NAO)[ \t]*(?=\n|$)', '', 'gi')
 where info ~* '(^|\n)[ \t]*Pratos[ \t]*:[ \t]*(SIM|NÃO|NAO)[ \t]*(\n|$)';
