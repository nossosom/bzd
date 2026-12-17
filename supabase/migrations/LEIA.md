# Migrações do banco

Um projeto do Supabase serve três apps, cada um no seu esquema:

- `public`: app BZD (este repositório)
- `mercado`: app Mercado (nossosom/mercado)
- `financas`: app Finanças (nossosom/financas)

Só os servidores (funções do Supabase, com a chave service_role) entram no banco; os apps nunca falam direto com ele.

Toda mudança no banco, de qualquer dos três apps, vira um arquivo aqui, com o **mesmo número** que ficou no
histórico do banco (`supabase_migrations.schema_migrations`). Quem aplica pelo Supabase usa o número que ele devolve.

A estrutura atual de cada esquema fica em `supabase/esquema/<esquema>.sql`. O fluxo "Conferir o banco"
atualiza esses arquivos quando entra migração nova e confere toda segunda se o banco mudou sem migração.

Nada de dados reais, códigos de acesso ou segredos aqui: o repositório é público.
