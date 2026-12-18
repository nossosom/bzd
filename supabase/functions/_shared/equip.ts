// Equipamentos do contratante no servidor. O show guarda em shows.equip: { chave do catálogo: "SIM" | "NÃO" },
// e a mesa guarda o modelo ({ mesa: "Yamaha CL5" }). O catálogo vem de agenda/catalogo.js (cópia em ./catalogo.ts).
// Texto com linhas "Nome: SIM/NÃO" ainda chega por três caminhos (Lançar, agenda Google e app antigo no celular):
// eqNormalizar() tira essas linhas das informações e grava no campo próprio, então o texto nunca mais guarda equipamento.
import { EQUIP, MESA_LUZ, type ItemEquip } from "./catalogo.ts";

export type Equip = Record<string, string>;

const nrm = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
const POR_NOME = new Map(EQUIP.map((e) => [nrm(e.nome), e]));
const CABECALHO = /^(\[[^\]]*\]\s*)?Equipamentos do contratante\s*:?$/i;

const RX_LUZ = new RegExp(MESA_LUZ);
const semPonto = (t: unknown) => String(t ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\./g, "");

/** o texto cita uma mesa de LUZ (grandMA, Avolites, ChamSys, Hog…)? Igual a BZD_CAT.ehMesaLuz. */
export function ehMesaLuz(t: unknown): boolean { return RX_LUZ.test(semPonto(t)); }

/** "Yamaha CL5, grandMA2" -> { som: "Yamaha CL5", luz: "grandMA2" }. Sem mesa de luz, devolve o texto como veio. Igual a BZD_CAT.mesaSeparar. */
export function mesaSeparar(t: unknown): { som: string; luz: string } {
  const s = String(t ?? "").trim();
  if (!ehMesaLuz(s)) return { som: s, luz: "" };
  const p = s.split(/\s*(?:[,;+\/]|\s(?:e|com)\s)\s*/).filter(Boolean);
  return { som: p.filter((x) => !ehMesaLuz(x)).join(", "), luz: p.filter(ehMesaLuz).join(", ") };
}

/** regra para a IA (Lançar, mural, rider): o que é e o que não é Mesa de som */
export const MESA_REGRA = '"Mesa de som" é só a mesa de ÁUDIO (ex.: Yamaha CL5, Midas M32, Digico SD8). Mesa/console de LUZ (grandMA ou "MA", Avolites, ChamSys, Hog, ETC Eos e outras de iluminação) nunca é Mesa de som: escreva como "Mesa de luz: modelo".';

/** valor aceito: "SIM", "NÃO", o modelo (só a mesa) ou "" (não informado). Igual a BZD_CAT.valor. */
export function eqValor(e: ItemEquip, v: unknown): string {
  const t = String(v ?? "").trim();
  if (!t) return "";
  if (/^s(im)?$/i.test(t)) return "SIM";
  if (/^n(ão|ao|ã|a)?$/i.test(t)) return "NÃO";
  if (!e.mesa) return "";
  const som = mesaSeparar(t).som; // mesa de luz não é mesa de som
  return som ? som.slice(0, 80) : "";
}

/** shows.equip -> só chaves do catálogo com valor válido */
export function eqLimpo(eq: unknown): Equip {
  const o: Equip = {}, src = (eq && typeof eq === "object" ? eq : {}) as Record<string, unknown>;
  for (const e of EQUIP) { const v = eqValor(e, src[e.chave]); if (v) o[e.chave] = v; }
  return o;
}

/** shows.equip -> { nome: valor } (é o formato que a IA e as telas usam) */
export function eqPorNome(eq: unknown): Record<string, string> {
  const l = eqLimpo(eq), o: Record<string, string> = {};
  for (const e of EQUIP) if (l[e.chave]) o[e.nome] = l[e.chave];
  return o;
}

/** { nome: valor } -> shows.equip */
export function eqPorChave(o: Record<string, unknown> | null | undefined): Equip {
  const eq: Equip = {};
  for (const e of EQUIP) { const v = eqValor(e, (o || {})[e.nome]); if (v) eq[e.chave] = v; }
  return eq;
}

/** linhas "Nome: valor" na ordem do catálogo */
export function eqLinhas(eq: unknown): string[] {
  return Object.entries(eqPorNome(eq)).map(([n, v]) => n + ": " + v);
}

/** bloco de texto para quem só lê texto (IA, agenda Google) */
export function eqTexto(eq: unknown): string {
  const l = eqLinhas(eq);
  return l.length ? "Equipamentos do contratante:\n" + l.join("\n") : "";
}

/** informações do show com os equipamentos no topo, para a IA e a agenda Google */
export function infoCompleto(s: any): string {
  return [eqTexto(s?.equip), String(s?.info ?? "").trim()].filter(Boolean).join("\n\n");
}

/** Lê as linhas de equipamento de um texto. Vale a primeira de cada item; as repetidas saem do texto.
 *  Uma segunda "Mesa de som" com outro modelo fica no texto como "Mesa: ..." (não se perde e não volta a ser lida). */
export function eqDoTexto(info: unknown): { equip: Equip; resto: string; achou: boolean } {
  const equip: Equip = {}, fica: string[] = [];
  let achou = false;
  const todas = String(info ?? "").split("\n");
  for (const [i, l] of todas.entries()) {
    const t = l.trim();
    if (CABECALHO.test(t)) { achou = true; continue; }
    const m = t.match(/^([^:]{2,40}):\s*(.+)$/);
    const e = m ? POR_NOME.get(nrm(m[1])) : undefined;
    const sep = e?.mesa ? mesaSeparar(m![2]) : { som: m ? m[2] : "", luz: "" };
    if (sep.luz) { // mesa de luz escrita como mesa de som: vira "Mesa de luz" (se o texto ainda não fala dela)
      achou = true;
      if (!todas.some((x, j) => j !== i && nrm(x).includes(nrm(sep.luz)))) fica.push("Mesa de luz: " + sep.luz);
    }
    const v = e ? eqValor(e, sep.som) : "";
    if (!e || !v) { if (!sep.luz) fica.push(l); continue; }
    achou = true;
    if (!equip[e.chave]) { equip[e.chave] = v; continue; }
    if (e.mesa && equip[e.chave] !== v && v !== "SIM" && v !== "NÃO") fica.push("Mesa: " + v);
  }
  return { equip, resto: fica.join("\n").replace(/\n{3,}/g, "\n\n").trim(), achou };
}

/** Antes de gravar um show: tira as linhas de equipamento de row.info e junta em row.equip.
 *  Sem row.equip, parte do que o show já tem (atual). As linhas do texto valem por cima. */
export function eqNormalizar(row: any, atual?: any): any {
  const luz = row.equip && typeof row.equip === "object" ? mesaSeparar(row.equip.mesa).luz : "";
  if (luz) { // mesa de luz no campo da mesa de som: sai do campo e fica nas informações
    const base = typeof row.info === "string" ? row.info : String(atual?.info ?? "");
    if (!nrm(base).includes(nrm(luz))) row.info = (base.trim() ? base.trim() + "\n" : "") + "Mesa de luz: " + luz;
  }
  if (row.equip !== undefined) row.equip = eqLimpo(row.equip);
  if (typeof row.info !== "string") return row;
  const d = eqDoTexto(row.info);
  if (!d.achou) return row;
  row.info = d.resto;
  row.equip = { ...eqLimpo(row.equip !== undefined ? row.equip : atual?.equip), ...d.equip };
  return row;
}
