# Migrações do banco

Um projeto do Supabase serve três apps, cada um no seu esquema:

- `public`: app BZD (este repositório)
- `mercado`: app Mercado (nossosom/mercado)
- `financas`: app Finanças (nossosom/financas)

Só os servidores (funções do Supabase, com a chave service_role) entram no banco; os apps nunca falam direto com ele.

Toda mudança no banco, de qualquer dos três apps, vira um arquivo aqui, com o **mesmo número** que ficou no
histórico do banco (`supabase_migrations.schema_migrations`). Quem aplica pelo Supabase usa o número que ele devolve.

A estrutura atual de cada esquema fica em `supabase/esquema/<esquema>.sql`. O fluxo "Conferir o banco" gera de novo e
grava sozinho a cada migração nova (à mão: `select public.bzd_esquema_sql('public')` no Supabase) e acusa
migração aplicada sem arquivo aqui, arquivo daqui não aplicado, tabela sem RLS ou acesso aberto a anon/authenticated.
Não precisa de chave: o GitHub prova quem é com um token de identidade (OIDC) e a função bzd-banco confere.

Nada de dados reais, códigos de acesso ou segredos aqui: o repositório é público.
