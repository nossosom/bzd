# App BZD: regras para quem mexe no código

- Antes de cada envio: `cd testes && npm ci && node estatico.mjs` (segundos). O GitHub roda também os testes de telas (`testes/telas.spec.mjs`) e a checagem das funções em todo envio; confira o resultado em Actions › "Testar e publicar o site". Mudança grande: envie num ramo à parte, espere passar, depois junte no principal.
- Ação nova no servidor ou tela nova: acrescente a resposta em `testes/falso.mjs` e o passo em `testes/telas.spec.mjs`. Dados de teste sempre inventados: o repositório é público.
- O site só é publicado se os testes passarem (Pages em "GitHub Actions"). Versões `?v=` e nome do cache são geradas na publicação: não mexa à mão.
- Estrutura: siga a auditoria (catálogo único, dados estruturados, um caminho só para gravar no show, núcleo comum, tema em variáveis, permissões que negam por padrão). Não crie nova cópia de lista, de `esc()` ou de `api()`.
- Todo SQL do banco vai em `supabase/migrations`.
- Equipamentos do contratante ficam em `shows.equip` (chaves de `agenda/catalogo.js`), nunca em linhas "Multicabo: SIM" no texto do show. No app: `BZD_CAT.porNome(s.equip)` para ler e `BZD_CAT.porChave(...)` para gravar. No servidor: `_shared/equip.ts` (`eqNormalizar` em todo caminho que grava show; `infoCompleto` para IA e agenda Google).
