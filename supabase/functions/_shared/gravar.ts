// Um caminho só para gravar no show (etapa 3 da auditoria).
// Toda tela manda só o que mudou ({ mudou }) e como o campo estava quando ela abriu ({ antes }).
// O servidor junta com o que está no banco agora, sem apagar o que outra pessoa gravou nesse meio tempo:
//  - texto (info): junta por linha (tira as linhas que a pessoa tirou, põe as que ela pôs, mantém as dos outros);
//  - equipamentos (equip) e horários (horarios): junta por item;
//  - demais campos: se outra pessoa mudou o mesmo campo para outro valor, devolve conflito em vez de gravar por cima.
import { eqLimpo } from "./equip.ts";
import { horLimpo } from "./horarios.ts";

/** campos do show que as telas podem gravar (contatos, alertas e vínculo com a agenda têm caminho próprio) */
export const CAMPOS_SHOW = ["data", "inicio", "fim", "titulo", "casa", "local", "status", "hotel", "transporte", "info", "equip", "horarios"] as const;

const txt = (v: unknown) => v && typeof v === "object" ? JSON.stringify(v) : String(v ?? "").trim();
const ordem = (o: Record<string, string>) => JSON.stringify(Object.entries(o).sort(([a], [b]) => a < b ? -1 : 1));
const eqJson = (v: unknown) => ordem(eqLimpo(v));

/** o campo tem o mesmo valor nos dois lados? */
export function igual(campo: string, a: unknown, b: unknown): boolean {
  if (campo === "equip") return eqJson(a) === eqJson(b);
  if (campo === "horarios") return ordem(horLimpo(a) as Record<string, string>) === ordem(horLimpo(b) as Record<string, string>);
  return txt(a) === txt(b);
}

/** só os campos permitidos (e só os que vieram) */
export function soCampos(o: any, campos: readonly string[] = CAMPOS_SHOW): Record<string, unknown> {
  const r: Record<string, unknown> = {};
  for (const c of campos) if (o && c in o) r[c] = o[c];
  return r;
}

function juntarInfo(atual: unknown, antes: unknown, novo: unknown): string {
  const A = new Set(txt(antes).split("\n").map((l) => l.trim()).filter(Boolean));
  const N = txt(novo).split("\n").map((l) => l.trim()).filter(Boolean), sN = new Set(N);
  const tirou = new Set([...A].filter((l) => !sN.has(l)));
  const fica = txt(atual).split("\n").filter((l) => !tirou.has(l.trim()));
  const jaTem = new Set(fica.map((l) => l.trim()));
  const pos = N.filter((l) => !A.has(l) && !jaTem.has(l));
  return [...fica, ...(pos.length ? (fica.join("").trim() ? ["", ...pos] : pos) : [])].join("\n").replace(/\n{3,}/g, "\n\n").trim();
}

/** equipamentos e horários: junta por item (só os itens que a pessoa mexeu) */
function juntarMapa(limpa: (v: unknown) => Record<string, string>, atual: unknown, antes: unknown, novo: unknown): Record<string, string> {
  const r = { ...limpa(atual) }, a = limpa(antes), n = limpa(novo);
  for (const k of new Set([...Object.keys(a), ...Object.keys(n)])) {
    if (a[k] === n[k]) continue; // a pessoa não mexeu nesse item
    if (n[k]) r[k] = n[k]; else delete r[k];
  }
  return r;
}

/**
 * Junta o que a tela mudou com o que está no banco.
 * antes ausente (app antigo, servidor) = grava o valor novo como veio.
 * Devolve só os campos que de fato mudam em relação ao banco, e a lista de conflitos.
 */
export function mesclar(atual: any, mudou: Record<string, unknown>, antes?: Record<string, unknown> | null): { mud: Record<string, unknown>; conflito: string[] } {
  const mud: Record<string, unknown> = {}, conflito: string[] = [];
  for (const [c, v] of Object.entries(mudou)) {
    const temAntes = !!antes && c in antes, ant = temAntes ? antes![c] : undefined;
    let fim: unknown = v;
    if (temAntes && !igual(c, atual?.[c], ant)) {
      // alguém mudou esse campo depois que a tela abriu
      if (igual(c, atual?.[c], v)) continue; // já está como a pessoa quer
      if (c === "info") fim = juntarInfo(atual?.[c], ant, v);
      else if (c === "equip") fim = juntarMapa(eqLimpo, atual?.[c], ant, v);
      else if (c === "horarios") fim = juntarMapa(horLimpo as (v: unknown) => Record<string, string>, atual?.[c], ant, v);
      else { conflito.push(c); continue; }
    }
    if (c === "equip") fim = eqLimpo(fim);
    else if (c === "horarios") fim = horLimpo(fim);
    else if (typeof fim === "string") fim = fim.trim();
    if (!igual(c, atual?.[c], fim)) mud[c] = fim;
  }
  return { mud, conflito };
}
