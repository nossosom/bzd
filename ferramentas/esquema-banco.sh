#!/usr/bin/env bash
# Confere o banco contra o git (fluxo "Conferir o banco"), só lendo, sem dados e sem chave guardada:
# pede ao GitHub um token de identidade desta execução (OIDC) e chama a função bzd-banco do Supabase,
# que só aceita esse token (do fluxo conferir-banco.yml de nossosom/bzd, no main) e devolve:
# 1) a estrutura de cada esquema, gravada em supabase/esquema/<esquema>.sql
#    (um projeto do Supabase serve três apps: public = BZD, mercado = Mercado, financas = Finanças);
# 2) as migrações do registro do Supabase, conferidas contra os arquivos de supabase/migrations;
# 3) os problemas de segurança: tabela sem RLS ou qualquer acesso de anon/authenticated.
set -euo pipefail
cd "$(dirname "$0")/.."
: "${ACTIONS_ID_TOKEN_REQUEST_URL:?rode pelo fluxo Conferir o banco (precisa de permissions: id-token: write)}"
FUNCAO="https://$PROJECT_REF.supabase.co/functions/v1/bzd-banco"
falhas=0

token=$(curl -sS -H "Authorization: Bearer $ACTIONS_ID_TOKEN_REQUEST_TOKEN" "$ACTIONS_ID_TOKEN_REQUEST_URL&audience=bzd-conferir-banco" | jq -r '.value')
# a função pode estar sendo publicada no mesmo envio: espera até 3 minutos por ela
for i in $(seq 1 12); do
  code=$(curl -sS -o /tmp/banco.json -w '%{http_code}' -X POST "$FUNCAO" -H "Authorization: Bearer $token")
  [ "$code" = "404" ] || break
  sleep 15
done
if [ "$code" != "200" ]; then
  echo "::error::A função bzd-banco recusou a conferência (HTTP $code): $(head -c 300 /tmp/banco.json)"; exit 1
fi

# 1) estrutura de cada esquema
mkdir -p supabase/esquema
for e in public mercado financas; do
  {
    echo "-- Estrutura do esquema \"$e\" no banco, gerada com ferramentas/esquema-gerar.sql. Não edite à mão:"
    echo "-- mudanças no banco entram por supabase/migrations, e depois este arquivo é gerado de novo."
    echo
    jq -r --arg e "$e" '.esquemas[$e] // ""' /tmp/banco.json
  } > "supabase/esquema/$e.sql"
done
# Nada de segredo no repositório público: chaves JWT, chaves secretas do Supabase ou textos longos com cara de token.
if grep -nE 'eyJ[A-Za-z0-9_-]{20,}|sb_secret_|sbp_[A-Za-z0-9]{20,}|[A-Za-z0-9_-]{60,}' supabase/esquema/*.sql; then
  git checkout -- supabase/esquema
  echo "::error::A estrutura gerada tem algo com cara de segredo. Nada foi gravado no git."; exit 1
fi

# 2) migrações: registro do Supabase x arquivos do git
jq -r '.migracoes[]' /tmp/banco.json | sort > /tmp/banco.txt
ls supabase/migrations/*.sql | sed 's#.*/##; s/_.*//' | sort > /tmp/git.txt
for v in $(comm -23 /tmp/banco.txt /tmp/git.txt); do
  echo "::error::A migração $v foi aplicada no banco e não tem arquivo em supabase/migrations"; falhas=1
done
for v in $(comm -13 /tmp/banco.txt /tmp/git.txt); do
  echo "::error::O arquivo supabase/migrations/${v}_* está no git e não foi aplicado no banco"; falhas=1
done

# 3) segurança
while IFS= read -r l; do
  [ -n "$l" ] && { echo "::error::Segurança do banco: $l"; falhas=1; }
done < <(jq -r '.problemas[]' /tmp/banco.json)

[ "$falhas" = 0 ] && echo "Banco conferido: $(wc -l < /tmp/banco.txt) migrações batem com o git e nada aberto para fora."
exit "$falhas"
