// Arruma os horários dos shows que já estão no banco, com as mesmas regras que o servidor usa ao gravar
// (supabase/functions/_shared/horarios.ts). Feito uma vez em 18/12/2026; fica aqui para repetir se precisar.
//
// Uso:  node --experimental-strip-types ferramentas/horarios-arrumar.mjs shows.json > arrumar.sql
//   shows.json = resultado de: select id,inicio,fim,info,horarios,status,local,titulo,casa from shows
// Saída: SQL com o UPDATE de cada show que muda e uma linha no histórico (show_hist) por campo mudado.
// O texto do show não é regravado inteiro: o SQL só tira as linhas que as regras tiram, comparando a linha
// exata no banco. Se o JSON vier com só parte do texto (por exemplo só as linhas de horário), funciona igual.
// Os dados dos shows nunca entram no repositório (repo público): o JSON e o SQL ficam só na máquina de quem roda.
import { readFileSync } from "node:fs";
import { horNormalizar } from "../supabase/functions/_shared/horarios.ts";

const q = (v) => (v == null ? "null" : "'" + String(v).replace(/'/g, "''") + "'");
const txt = (k, v) => (k === "horarios" ? Object.entries(v || {}).map(([a, b]) => a + " " + b).join(" · ") : String(v ?? ""));

// tira do texto, no banco, as linhas que saíram (só antes de "— Do último show aqui"), sem mexer no resto
const FUNCAO = `create or replace function pg_temp.tira_linhas(t text, ls text[]) returns text language sql as $f$
  select btrim(regexp_replace(array_to_string(array(
    select l from unnest(string_to_array(t, E'\\n')) with ordinality u(l, i)
    where not (btrim(l) = any(ls) and i < coalesce((select min(j) from unnest(string_to_array(t, E'\\n')) with ordinality v(x, j) where x ~ '^\\s*—\\s*Do último show aqui'), 100000))
    order by i), E'\\n'), E'\\n{3,}', E'\\n\\n', 'g'))
$f$;`;
const tiraLinhas = (ls) => `pg_temp.tira_linhas(info, array[${ls.map(q).join(", ")}]::text[])`;
const saiu = (antes, depois) => {
  const fica = String(depois ?? "").split("\n").map((l) => l.trim());
  return String(antes ?? "").split("\n").map((l) => l.trim()).filter((l) => { const i = fica.indexOf(l); if (i >= 0) { fica.splice(i, 1); return false; } return !!l; });
};

const shows = JSON.parse(readFileSync(process.argv[2], "utf8"));
const sql = ["begin;", FUNCAO];
const textos = []; // (id, linhas que saem do texto)
let n = 0;
for (const s of shows) {
  const m = horNormalizar(s);
  const campos = Object.keys(m).filter((k) => k !== "info");
  if (m.info !== undefined) textos.push(`(${q(s.id)}, array[${saiu(s.info, m.info).map(q).join(", ")}]::text[])`);
  if (campos.length || m.info !== undefined) n++;
  if (!campos.length) continue;
  const set = campos.map((k) => (k === "horarios" ? `horarios = ${q(JSON.stringify(m[k]))}::jsonb` : `${k} = ${q(m[k])}`));
  sql.push(`update public.shows set ${set.join(", ")} where id = ${q(s.id)};`);
  sql.push(`insert into public.show_hist (show_id, quem, campo, de, para) values ${campos.map((k) => `(${q(s.id)}, 'Arrumação dos horários', ${q(k)}, ${q(txt(k, s[k]))}, ${q(txt(k, m[k]))})`).join(", ")};`);
}
if (textos.length) {
  sql.push(`create temp table _tira (id text, ls text[]) on commit drop;\ninsert into _tira values\n${textos.join(",\n")};`);
  // só grava no histórico o show cujo texto mudou de verdade no banco
  sql.push(`with u as (update public.shows s set info = pg_temp.tira_linhas(s.info, t.ls) from _tira t where s.id = t.id and pg_temp.tira_linhas(s.info, t.ls) is distinct from s.info returning s.id)
insert into public.show_hist (show_id, quem, campo, de, para) select t.id, 'Arrumação dos horários', 'info', array_to_string(t.ls, E'\\n'), '(linhas que só repetiam a agenda saíram)' from _tira t join u on u.id = t.id;`);
}
sql.push("commit;");
console.error(`${n} de ${shows.length} shows mudam`);
console.log(sql.join("\n"));
