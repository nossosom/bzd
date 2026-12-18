// Horários do show num lugar só (18/12/2026, avaliação do app: "um card que diz a verdade").
// O horário do show fica em inicio/fim; chegada, montagem, passagem de som e abertura ficam em shows.horarios
// ({ montagem: "18:30", passagem: "16:00–17:00" }). Linhas do texto do show que só repetem esses campos
// ("Montagem às 18h30", "Horário: 21h às 23h", "Status: CONFIRMADO", "Cidade: BRASÍLIA/DF") saem do texto.
// Linha que diz outra coisa (ex.: anotação com horário diferente do campo) fica, para a tela mostrar o conflito.
// Sem banco aqui (só regras de texto): testes/horarios.test.ts. O mesmo código arrumou os shows antigos
// (ferramentas/horarios-arrumar.mjs) e roda em toda gravação (gravarShow e criarShow em bzd/show.ts).

export const HOR_CHAVES = ["chegada", "montagem", "passagem", "abertura"] as const;
export type Horarios = Partial<Record<(typeof HOR_CHAVES)[number], string>>;

const T = String.raw`(\d{1,2})(?:\s*[:hH]\s*(\d{2}))?\s*(?:h|hs|hrs?)?`;
const reT = new RegExp(`^${T}$`, "i");

/** "21h30", "21:30", "21h", "21" → "21:30"; outro texto volta vazio */
export function horaNorm(v: unknown): string {
  const m = String(v ?? "").trim().match(reT);
  if (!m || +m[1] > 23 || +(m[2] || 0) > 59) return "";
  return String(+m[1]).padStart(2, "0") + ":" + (m[2] || "00");
}

/** "16h às 17h", "16:00-17:00", "16h" → "16:00–17:00" / "16:00"; vazio se não for horário */
export function faixaNorm(v: unknown): string {
  const p = String(v ?? "").trim().split(/\s*(?:–|-|—|às|as|a|até)\s*/i).filter(Boolean);
  if (!p.length || p.length > 2) return "";
  const h = p.map(horaNorm);
  return h.every(Boolean) ? h.join("–") : "";
}

const nz = (t: unknown) => String(t ?? "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
const SEP = String.raw`\s*(?:[:\-–]|[àa]s|a partir d[ae]s|das|até [àa]s)?\s*`;
const FX = String.raw`(${T}(?:\s*(?:–|-|às|as|a|até)\s*${T})?)`;
const FIM = String.raw`\s*\.?\s*$`;
const TIPOS: [keyof Horarios, RegExp][] = [
  ["chegada", new RegExp(`^chegada(?: da equipe| da banda| com (?:os )?instrumentos| da t[ée]cnica)?${SEP}${FX}${FIM}`, "i")],
  ["montagem", new RegExp(`^montagem(?: do palco| da banda| do equipamento)?${SEP}${FX}${FIM}`, "i")],
  ["passagem", new RegExp(`^(?:passagem de som|passagem|soundcheck|sound check)${SEP}${FX}${FIM}`, "i")],
  ["abertura", new RegExp(`^abertura(?: dos port[õo]es| da casa)?${SEP}${FX}${FIM}`, "i")],
];
// "Horário: 21h às 23h (Mídia Sonora; término não informado)", "Show das 21h às 23h", "Show às 21h"
// A nota entre parênteses só sai junto se não trouxer outro número (horário, data): "(primeira banda acaba às 22h)" fica.
const SHOW = new RegExp(`^(?:hor[áa]rio(?: do show)?|show)${SEP}${FX}(?:\\s*\\([^)\\d]*\\))?${FIM}`, "i");

function limpa(l: string) { return l.replace(/^\[[^\]]*\]\s*/, "").replace(/^[-•*]\s*/, "").trim(); }

/** horários guardados: só as chaves conhecidas, com horário de verdade */
export function horLimpo(h: unknown): Horarios {
  const r: Horarios = {};
  if (h && typeof h === "object") for (const k of HOR_CHAVES) { const v = faixaNorm((h as any)[k]); if (v) r[k] = v; }
  return r;
}

/**
 * Arruma o show: horário em formato único (HH:MM), linhas de horário viram campos, linhas que só repetem
 * campos saem do texto. Devolve só o que mudou (vazio = nada a mudar).
 */
export function horNormalizar(s: any): { inicio?: string; fim?: string; horarios?: Horarios; info?: string } {
  const out: any = {};
  let ini = String(s?.inicio ?? "").trim(), fim = String(s?.fim ?? "").trim();
  const iN = horaNorm(ini), fN = horaNorm(fim);
  if (iN && iN !== ini) ini = out.inicio = iN;
  if (fN && fN !== fim) fim = out.fim = fN;
  const antes = horLimpo(s?.horarios), hor: Horarios = { ...antes };
  const info = String(s?.info ?? "");
  // só o texto deste show: o bloco "— Do último show aqui" e o bloco de equipamentos ficam como estão
  const corte = info.search(/^\s*—\s*Do último show aqui/im);
  const meu = corte >= 0 ? info.slice(0, corte) : info, resto = corte >= 0 ? info.slice(corte) : "";
  const cidades = [s?.local, s?.titulo].map(nz).join(" | ");
  let mexeu = false;
  const fica = meu.split("\n").filter((l0) => {
    const l = limpa(l0);
    if (!l) return true;
    for (const [k, re] of TIPOS) {
      const m = l.match(re);
      if (!m) continue;
      const v = faixaNorm(m[1]);
      if (!v) return true;
      if (hor[k] && hor[k] !== v) return true; // o campo diz outra coisa: a linha fica e a tela mostra
      hor[k] = v; mexeu = true; return false;
    }
    const sh = l.match(SHOW);
    if (sh) {
      const v = faixaNorm(sh[1]);
      if (!v) return true;
      const [a, b] = v.split("–");
      if (!ini) { ini = out.inicio = a; if (b && !fim) fim = out.fim = b; mexeu = true; return false; }
      if (horaNorm(ini) === a && (!b || !fim || horaNorm(fim) === b)) { if (b && !fim) fim = out.fim = b; mexeu = true; return false; }
      return true; // anotação diferente do campo: fica
    }
    const c = l.match(/^(status|cidade|local)\s*:\s*(.+)$/i);
    if (c) {
      const v = nz(c[2]), k = c[1].toLowerCase();
      const vazio = k === "local" && /^(indefinido|a definir|a confirmar)$/.test(v); // a tela já diz "Endereço a confirmar"
      const repete = vazio || (k === "status" ? v === nz(s?.status) : k === "cidade" ? !!v && cidades.includes(v) : !!v && (v === nz(s?.casa) || nz(s?.titulo).includes(v) || nz(s?.local).includes(v)));
      if (repete) { mexeu = true; return false; }
    }
    return true;
  });
  if (JSON.stringify(hor) !== JSON.stringify(antes) || (s?.horarios !== undefined && JSON.stringify(horLimpo(s.horarios)) !== JSON.stringify(s.horarios))) out.horarios = hor;
  if (mexeu) {
    const novo = (fica.join("\n").replace(/\n{3,}/g, "\n\n").trim() + (resto ? "\n\n" + resto.trim() : "")).trim();
    if (novo !== info.trim()) out.info = novo;
  }
  return out;
}
