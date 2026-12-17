#!/usr/bin/env bash
# Baixa a estrutura atual do banco (sem dados) para supabase/esquema/<esquema>.sql.
# Um projeto do Supabase serve três apps: public = BZD, mercado = Mercado, financas = Finanças.
# Precisa de SUPABASE_ACCESS_TOKEN e PROJECT_REF no ambiente (o fluxo "Conferir o banco" passa os dois).
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p supabase/esquema
for e in public mercado financas; do
  q=$(sed "s/ESQUEMAS/$e/" ferramentas/esquema-gerar.sql)
  code=$(curl -sS -o /tmp/resp.json -w '%{http_code}' -X POST "https://api.supabase.com/v1/projects/$PROJECT_REF/database/query" \
    -H "Authorization: Bearer $SUPABASE_ACCESS_TOKEN" -H "Content-Type: application/json" -H "User-Agent: nossosom-bzd-conferir-banco" \
    --data "$(jq -n --arg q "$q" '{query: $q, read_only: true}')")
  if [ "$code" != "200" ] && [ "$code" != "201" ]; then
    echo "::error::O Supabase recusou a leitura do esquema $e (HTTP $code): $(head -c 300 /tmp/resp.json)"; exit 1
  fi
  resp=$(cat /tmp/resp.json)
  {
    echo "-- Estrutura do esquema \"$e\" no banco, gerada por ferramentas/esquema-banco.sh. Não edite à mão:"
    echo "-- mudanças no banco entram por supabase/migrations, e o fluxo \"Conferir o banco\" atualiza este arquivo."
    echo
    echo "$resp" | jq -r '.[0].sql // ""'
  } > "supabase/esquema/$e.sql"
done
# Nada de segredo no repositório público: chaves JWT, chaves secretas do Supabase ou textos longos com cara de token.
if grep -nE 'eyJ[A-Za-z0-9_-]{20,}|sb_secret_|sbp_[A-Za-z0-9]{20,}|[A-Za-z0-9_-]{60,}' supabase/esquema/*.sql; then
  echo "::error::O esquema gerado tem algo com cara de segredo. Nada foi gravado no git."; exit 1
fi
