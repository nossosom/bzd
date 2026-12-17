#!/usr/bin/env bash
# Confere o banco contra o git (fluxo "Conferir o banco"), só lendo, sem dados:
# 1) baixa a estrutura atual de cada esquema para supabase/esquema/<esquema>.sql
#    (um projeto do Supabase serve três apps: public = BZD, mercado = Mercado, financas = Finanças);
# 2) confere se toda migração do registro do Supabase tem arquivo em supabase/migrations, e o contrário;
# 3) confere a segurança: RLS ligado em toda tabela e nada aberto para anon/authenticated (só o servidor acessa).
# Precisa de SUPABASE_DB_READ_TOKEN (token do Supabase que lê o banco) e PROJECT_REF no ambiente.
set -euo pipefail
cd "$(dirname "$0")/.."
TOKEN="${SUPABASE_DB_READ_TOKEN:?falta SUPABASE_DB_READ_TOKEN}"
falhas=0

consulta() { # $1 = SQL; devolve o JSON da resposta
  local code
  code=$(curl -sS -o /tmp/resp.json -w '%{http_code}' -X POST "https://api.supabase.com/v1/projects/$PROJECT_REF/database/query" \
    -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" -H "User-Agent: nossosom-bzd-conferir-banco" \
    --data "$(jq -n --arg q "$1" '{query: $q, read_only: true}')")
  if [ "$code" != "200" ] && [ "$code" != "201" ]; then
    echo "::error::O Supabase recusou a leitura (HTTP $code): $(head -c 300 /tmp/resp.json)" >&2; exit 1
  fi
  cat /tmp/resp.json
}

# 1) estrutura de cada esquema
mkdir -p supabase/esquema
for e in public mercado financas; do
  resp=$(consulta "$(sed "s/ESQUEMAS/$e/" ferramentas/esquema-gerar.sql)")
  {
    echo "-- Estrutura do esquema \"$e\" no banco, gerada com ferramentas/esquema-gerar.sql. Não edite à mão:"
    echo "-- mudanças no banco entram por supabase/migrations, e depois este arquivo é gerado de novo."
    echo
    echo "$resp" | jq -r '.[0].sql // ""'
  } > "supabase/esquema/$e.sql"
done
# Nada de segredo no repositório público: chaves JWT, chaves secretas do Supabase ou textos longos com cara de token.
if grep -nE 'eyJ[A-Za-z0-9_-]{20,}|sb_secret_|sbp_[A-Za-z0-9]{20,}|[A-Za-z0-9_-]{60,}' supabase/esquema/*.sql; then
  echo "::error::O esquema gerado tem algo com cara de segredo. Nada foi gravado no git."; exit 1
fi

# 2) migrações: registro do Supabase x arquivos do git
consulta "select version from supabase_migrations.schema_migrations order by 1" | jq -r '.[].version' | sort > /tmp/banco.txt
ls supabase/migrations/*.sql | sed 's#.*/##; s/_.*//' | sort > /tmp/git.txt
for v in $(comm -23 /tmp/banco.txt /tmp/git.txt); do
  echo "::error::A migração $v foi aplicada no banco e não tem arquivo em supabase/migrations"; falhas=1
done
for v in $(comm -13 /tmp/banco.txt /tmp/git.txt); do
  echo "::error::O arquivo supabase/migrations/${v}_* está no git e não foi aplicado no banco"; falhas=1
done

# 3) segurança
problemas=$(consulta "
  select 'RLS desligado em ' || n.nspname || '.' || c.relname as p
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname in ('public','mercado','financas') and c.relkind in ('r','p') and not c.relrowsecurity
  union all
  select 'acesso de ' || grantee || ' em ' || table_schema || '.' || table_name
    from information_schema.role_table_grants
   where table_schema in ('public','mercado','financas') and grantee in ('anon','authenticated')
   group by grantee, table_schema, table_name
  union all
  select 'função aberta a anon/authenticated: ' || n.nspname || '.' || p.proname
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname in ('public','mercado','financas')
     and (has_function_privilege('anon', p.oid, 'execute') or has_function_privilege('authenticated', p.oid, 'execute'))
  order by 1" | jq -r '.[].p')
if [ -n "$problemas" ]; then
  while IFS= read -r l; do echo "::error::Segurança do banco: $l"; done <<< "$problemas"
  falhas=1
fi

[ "$falhas" = 0 ] && echo "Banco conferido: migrações batem com o git e nada aberto para fora."
exit "$falhas"
