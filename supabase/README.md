# Servidor do app BZD (Supabase Edge Functions)

- `functions/bzd/index.ts` – API principal (shows, mural, lançar, contatos, equipe, perfis, rider, checklist).
- `functions/bzd-acoes/index.ts` – Ações (plano de ação por setor).

Segredos ficam no Supabase (SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, GEMINI_API_KEY), nunca aqui.
Cada push em `supabase/functions/` publica as funções pelo GitHub Actions (precisa do segredo SUPABASE_ACCESS_TOKEN no repositório).
