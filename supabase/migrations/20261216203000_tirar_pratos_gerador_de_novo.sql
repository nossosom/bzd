-- A sincronização com a agenda do Google trazia de volta as linhas "Pratos: SIM/NÃO" (e Gerador/Energia),
-- que o Artur tirou da lista de equipamentos da casa. A função bzd agora limpa na entrada; aqui limpa o que já voltou.
update shows
set info = regexp_replace(
  regexp_replace(info, '(^|\n)[ \t]*(pratos|gerador|energia)[ \t]*:[ \t]*(sim|n[ãa]o)[ \t]*\r?\n', '\1', 'gi'),
  '\n[ \t]*(pratos|gerador|energia)[ \t]*:[ \t]*(sim|n[ãa]o)[ \t]*$', '', 'gi')
where info ~* '(^|\n)[ \t]*(pratos|gerador|energia)[ \t]*:[ \t]*(sim|n[ãa]o)[ \t]*(\r?\n|$)';
