# Testes do app BZD

Rede de proteção: antes de publicar, o GitHub abre cada tela do app como pessoas diferentes
(admin, banda, videomaker) e o formulário do contratante, com um **servidor falso**
(dados inventados em `falso.mjs`, nada real da banda) e falha se aparecer erro de JavaScript.

## Rodar antes de cada envio
```
cd testes && npm ci && node estatico.mjs
```
`estatico.mjs` roda em segundos e não precisa de navegador: confere se todo script compila,
se todo arquivo citado existe (inclusive na lista do `sw.js`) e se não há `id` repetido.

Com navegador (no GitHub roda sozinho em todo envio):
```
npx playwright install chromium && npx playwright test
```

## Quando mudar o app
- Ação nova no servidor: acrescente a resposta dela em `falso.mjs` (o teste avisa as que faltam).
- Tela nova: acrescente um passo em `telas.spec.mjs`.
- Versão `?v=` e nome do cache: o GitHub Pages publica por "GitHub Actions" (desde 17/12/2026), então
  `ferramentas/versoes.mjs` gera tudo na publicação. Não mexa mais à mão. O site só vai ao ar se os testes passarem.
- Funções do servidor: `deno check --config testes/deno-funcoes.json supabase/functions/*/index.ts`
  roda antes de publicar as funções.
