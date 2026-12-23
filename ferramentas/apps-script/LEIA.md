# Scripts do Google Apps Script (conta do Artur)

Cópia fiel do que roda no Apps Script. A fonte é o editor do Apps Script; depois de mudar lá, atualize aqui.

- `sync-midia-sonora.gs` — projeto "BZD - Sync Midia Sonora": lê a Mídia Sonora e mantém a agenda Google "Benza Deus".
  Roda pelo link "Atualizar agenda BZD" (app da Web; depois de mudar o código, Implementar › Gerir implementações › editar › Versão nova)
  e pelo botão "Sincronizar tudo" do app (biblioteca em modo de desenvolvimento: usa sempre o código mais novo).
  - Casa/cidade mudou na Mídia Sonora (mesmo id msNNNN): troca a casa e a cidade no título (mantém nome de evento escrito no app) e o local do evento.
  - `NAO_RECRIAR`: ids msNNNN de shows que caíram e foram apagados de propósito, mas a Mídia Sonora ainda mostra.
- O passo agenda Google ↔ app fica no projeto "BZD - Sync Agenda Google" (não copiado aqui porque guarda o código de acesso do usuário "Sync Google"; o repositório é público).
  No servidor, `sync_calendario` (`supabase/functions/bzd/area-shows.ts`) atualiza título, local e também a casa do show quando a casa muda, salvo casa escrita à mão.
