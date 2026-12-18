// Equipamentos do contratante no servidor. O show guarda em shows.equip: { chave do catálogo: "SIM" | "NÃO" },
// e as mesas guardam o modelo ({ mesa: "Yamaha CL5", mesaluz: "grandMA3" }). O catálogo e as regras vêm de agenda/catalogo.js
// (o código vai inteiro para ./catalogo.ts, então servidor e app decidem igual).
// Texto com linhas "Nome: SIM/NÃO" ainda chega por três caminhos (Lançar, agenda Google e app antigo no celular):
// eqNormalizar() tira essas linhas das informações e grava no campo próprio, então o texto nunca mais guarda equipamento.
import { EQUIP, catValor, ehMesaLuz, mesaLuzDoTexto, mesaMover, mesaSeparar, type ItemEquip } from "./catalogo.ts";

export { ehMesaLuz, mesaLuzDoTexto, mesaSeparar };
export type Equip = Record<string, string>;

const nrm = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
const POR_NOME = new Map(EQUIP.map((e) => [nrm(e.nome), e]));
const CABECALHO = /^(\[[^\]]*\]\s*)?Equipamentos do contratante\s*:?$/i;

/** regra para a IA (Lançar, mural, rider): o que é e o que não é Mesa de som */
export const MESA_REGRA = '"Mesa de som" é só a mesa de ÁUDIO (ex.: Yamaha CL5, Midas M32, Digico SD8). Mesa/console de LUZ (grandMA ou "MA", Avolites, ChamSys, Hog, ETC Eos e outras de iluminação) nunca é Mesa de som: vai no item "Mesa de luz" (o modelo, ou "SIM" se não disser qual).';

/** valor aceito: "SIM", "NÃO", o modelo (só as mesas) ou "" (não informado). É o BZD_CAT.valor do app. */
export function eqValor(e: ItemEquip, v: unknown): string { return catValor(e, v); }

/** shows.equip -> só chaves do catálogo com valor válido */
export function eqLimpo(eq: unknown): Equip {
  const o: Equip = {}, src = mesaMover(eq && typeof eq === "object" ? eq : {}) as Record<string, unknown>;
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
  for (const e of EQUIP) { const v = String((o || {})[e.nome] ?? "").trim(); if (v) eq[e.chave] = v; }
  return eqLimpo(eq);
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
 *  Uma segunda mesa com outro modelo fica no texto como "Mesa: ..." (não se perde e não volta a ser lida).
 *  Mesa de luz escrita como Mesa de som vai para a Mesa de luz. */
export function eqDoTexto(info: unknown): { equip: Equip; resto: string; achou: boolean } {
  const equip: Equip = {}, fica: string[] = [];
  let achou = false;
  for (const l of String(info ?? "").split("\n")) {
    const t = l.trim();
    if (CABECALHO.test(t)) { achou = true; continue; }
    const m = t.match(/^([^:]{2,40}):\s*(.+)$/);
    const e = m ? POR_NOME.get(nrm(m[1])) : undefined;
    const luz = e?.mesa === "som" ? mesaSeparar(m![2]).luz : "";
    if (luz && !equip.mesaluz) { equip.mesaluz = eqValor(EQUIP.find((x) => x.chave === "mesaluz")!, luz); achou = true; }
    const v = e ? eqValor(e, m![2]) : "";
    if (!e || !v) { if (!luz) fica.push(l); continue; }
    achou = true;
    if (!equip[e.chave]) { equip[e.chave] = v; continue; }
    if (e.mesa && equip[e.chave] !== v && v !== "SIM" && v !== "NÃO") fica.push("Mesa: " + v);
  }
  return { equip, resto: fica.join("\n").replace(/\n{3,}/g, "\n\n").trim(), achou };
}

/** Antes de gravar um show: tira as linhas de equipamento de row.info e junta em row.equip.
 *  Sem row.equip, parte do que o show já tem (atual). As linhas do texto valem por cima.
 *  Mesa de luz que estava no campo da Mesa de som passa para a Mesa de luz (eqLimpo). */
export function eqNormalizar(row: any, atual?: any): any {
  if (row.equip !== undefined) row.equip = eqLimpo(row.equip);
  if (typeof row.info !== "string") return row;
  const d = eqDoTexto(row.info);
  if (!d.achou) return row;
  row.info = d.resto;
  row.equip = eqLimpo({ ...eqLimpo(row.equip !== undefined ? row.equip : atual?.equip), ...d.equip });
  return row;
}
