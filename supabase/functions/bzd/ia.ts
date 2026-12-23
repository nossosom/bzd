// Servidor do app BZD: conversa com o Gemini (escolhe o modelo, tenta de novo, guarda o tempo de cada tentativa).
// Parte da função bzd (etapa 7: servidor por área). O index.ts confere quem chamou e passa para cá.
import { GEMINI, REQ } from "./base.ts";

export let MODELO = Deno.env.get("GEMINI_MODEL") || "";

export const SEM_PENSAR = new Set<string>();

export const GLOG: string[] = [];

// Modelos: "forte" (Lançar, revisar o que a equipe escreve) usa o mais capaz disponível (pro, depois flash), nunca o lite primeiro.
export let MODELO_FORTE = Deno.env.get("GEMINI_MODEL_FORTE") || "";

export let LISTA_MOD: string[] | null = null;

export async function listaModelos(G: string) {
  if (LISTA_MOD) return LISTA_MOD;
  try {
    const lm = await (await fetch(G + "?pageSize=200&key=" + GEMINI, { signal: AbortSignal.timeout(8000) })).json();
    LISTA_MOD = (lm.models || []).filter((x: any) => /gemini/.test(x.name) && !/image|tts|live|audio|exp|embedding|robotics|computer|native|nano|gemma/.test(x.name) && (x.supportedGenerationMethods || []).includes("generateContent"))
      .map((x: any) => x.name.replace("models/", ""));
  } catch (_e) { LISTA_MOD = []; }
  return LISTA_MOD!;
}

export function versao(n: string) { const m = n.match(/(\d+(?:\.\d+)?)/); return m ? parseFloat(m[1]) : 0; }

export async function gemini(prompt: string, op: { forte?: boolean; medio?: boolean; schema?: any; pensar?: string; imgs?: { mime: string; b64: string }[] } = {}) {
  if (!GEMINI) throw new Error("Falta a chave GEMINI_API_KEY nos segredos da função.");
  const G = "https://generativelanguage.googleapis.com/v1beta/models";
  let cands: string[] = [];
  if (op.forte) {
    if (MODELO_FORTE) cands.push(MODELO_FORTE);
    const l = await listaModelos(G);
    const est = l.filter((n) => !/preview/.test(n));
    const pros = est.filter((n) => /pro/.test(n) && !/latest/.test(n)).sort((x, y) => versao(y) - versao(x));
    const flashs = est.filter((n) => /flash/.test(n) && !/lite|latest/.test(n)).sort((x, y) => versao(y) - versao(x));
    cands.push(...(l.includes("gemini-pro-latest") ? ["gemini-pro-latest"] : []), ...pros.slice(0, 2), ...(l.includes("gemini-flash-latest") ? ["gemini-flash-latest"] : []), ...flashs.slice(0, 2), "gemini-flash-latest", "gemini-flash-lite-latest");
  } else if (op.medio) {
    const l = await listaModelos(G);
    const flashs = l.filter((n) => /flash/.test(n) && !/lite|latest|preview/.test(n)).sort((x, y) => versao(y) - versao(x));
    cands.push("gemini-flash-latest", ...flashs.slice(0, 2), "gemini-flash-lite-latest");
  } else if (MODELO) cands = [MODELO];
  if (!cands.length) {
    const fl = (await listaModelos(G)).filter((n) => /flash/.test(n) && !/preview/.test(n));
    cands = ["gemini-flash-lite-latest", "gemini-flash-latest", "gemini-3.8-flash", ...fl];
  }
  cands = [...new Set(cands)];
  let ultimo = "";
  const _t0 = Date.now();
  const REPETIU = new Set<string>();
  const SEM_SCHEMA = new Set<string>();
  for (let i = 0; i < cands.length; i++) {
    const mod = cands[i];
    if (op.forte && Date.now() - _t0 > 75000) { ultimo = "tempo esgotado"; break; }
    const gc: any = { responseMimeType: "application/json", temperature: op.forte ? 0.1 : 0.2 };
    if (!SEM_PENSAR.has(mod)) gc.thinkingConfig = { thinkingLevel: op.pensar || "low" };
    if (op.schema && !SEM_SCHEMA.has(mod)) gc.responseSchema = op.schema;
    let r: Response;
    try {
    r = await fetch(G + "/" + mod + ":generateContent?key=" + GEMINI, {
      signal: AbortSignal.timeout(op.forte ? 55000 : 40000),
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: prompt }, ...(op.imgs || REQ.imgs).map((i: { mime: string; b64: string }) => ({ inline_data: { mime_type: i.mime || "image/jpeg", data: i.b64 } }))] }], generationConfig: gc }),
    });
    } catch (_e) { ultimo = mod + ": demorou demais"; GLOG.push(mod + ":timeout"); continue; }
    const j = await r.json();
    const em = j.error?.message || "";
    if (r.status === 503 && !REPETIU.has(mod)) { REPETIU.add(mod); await new Promise((ok) => setTimeout(ok, 1500)); cands.splice(i + 1, 0, mod); continue; }
    if (r.status === 400 && !SEM_PENSAR.has(mod) && /think/i.test(em)) { SEM_PENSAR.add(mod); cands.splice(i + 1, 0, mod); continue; }
    if (r.status === 400 && op.schema && !SEM_SCHEMA.has(mod) && /schema|response_?schema/i.test(em)) { SEM_SCHEMA.add(mod); cands.splice(i + 1, 0, mod); continue; }
    GLOG.push(mod + ":" + r.status + ":" + Math.round((Date.now() - _t0) / 1000) + "s");
    if (r.ok) {
      const txt = (j.candidates?.[0]?.content?.parts || []).filter((x: any) => !x.thought).map((x: any) => x.text || "").join("") || "{}";
      let res: any;
      try { res = JSON.parse(txt); } catch (_e) { const m = txt.match(/\{[\s\S]*\}/); if (!m) { ultimo = mod + ": resposta sem JSON"; continue; } res = JSON.parse(m[0]); }
      // o lite é só a última reserva: se ficasse guardado como o modelo "forte", toda leitura seguinte (PDF da locadora)
      // começaria por ele e leria mal (23/12: mesa de PA e de monitor do Réveillon Maravilha não acenderam)
      if (op.forte) { if (!/lite/.test(mod)) MODELO_FORTE = mod; } else MODELO = mod;
      ULT_MOD = mod;
      return res;
    }
    ultimo = mod + ": " + (em || r.status);
    if (![400, 403, 404, 429, 500, 503].includes(r.status)) break;
  }
  throw new Error("Gemini: " + ultimo.slice(0, 300));
}

export let ULT_MOD = "";
