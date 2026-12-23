# Scripts do Google Apps Script (conta do Artur)

Cópia fiel do que roda no Apps Script. A fonte é o editor do Apps Script; depois de mudar lá, atualize aqui.

- `sync-midia-sonora.gs` — projeto "BZD - Sync Midia Sonora": lê a Mídia Sonora e mantém a agenda Google "Benza Deus".
  Roda pelo link "Atualizar agenda BZD" (app da Web; depois de mudar o código, Implementar › Gerir implementações › editar › Versão nova)
  e pelo botão "Sincronizar tudo" do app (biblioteca em modo de desenvolvimento: usa sempre o código mais novo).
  - Casa/cidade mudou na Mídia Sonora (mesmo id msNNNN): troca a casa e a cidade no título (mantém nome de evento escrito no app) e o local do evento.
  - Show excluído de propósito no app não volta: antes de criar, pergunta ao app (biblioteca `AgendaGoogle`, função `msIgnorados`, ação `ms_ignorados`)
    quais ids msNNNN estão na tabela `ms_ignorados`. Excluir no app põe o id lá; recuperar da lixeira tira; a limpeza automática (usuário Sync Google) não entra.
    Se o app não responder, segue sem a lista e o servidor ainda barra: `sync_calendario` não cria o show e devolve o evento em `apagar`.
- O passo agenda Google ↔ app fica no projeto "BZD - Sync Agenda Google" (não copiado aqui porque guarda o código de acesso do usuário "Sync Google"; o repositório é público).
  Ele manda o id `ms` de cada evento (linha [sync-midiasonora]) e apaga os eventos que o servidor devolve em `apagar`. No servidor, `sync_calendario` guarda `shows.ms_id` e (`supabase/functions/bzd/area-shows.ts`) atualiza título, local e também a casa do show quando a casa muda, salvo casa escrita à mão.
