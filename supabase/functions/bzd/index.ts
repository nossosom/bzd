// BZD – função servidor (Supabase Edge Function "bzd")
import { createClient } from "npm:@supabase/supabase-js@2";
import { PDFDocument } from "npm:pdf-lib@1.17.1";
import { EQUIP, EQ_FORM, EQ_NOMES, EQ_NOMES_SIM_NAO, EQ_LE_IA } from "../_shared/catalogo.ts";
import { eqLinhas, eqNormalizar, eqPorNome, infoCompleto } from "../_shared/equip.ts";
import { CAMPOS_SHOW, mesclar, soCampos } from "../_shared/gravar.ts";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const GEMINI = Deno.env.get("GEMINI_API_KEY") || "";
let MODELO = Deno.env.get("GEMINI_MODEL") || "";
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Max-Age": "86400",
};
const out = (o: unknown, s = 200) =>
  new Response(JSON.stringify(o), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });

function hojeBR(offsetDias = 0) {
  const d = new Date(Date.now() - 3 * 3600e3 + offsetDias * 86400e3);
  return d.toISOString().slice(0, 10);
}
function carimbo(autor: string) {
  const d = new Date(Date.now() - 3 * 3600e3);
  const p = (n: number) => String(n).padStart(2, "0");
  return `[${p(d.getUTCDate())}/${p(d.getUTCMonth() + 1)} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())} · ${autor}]`;
}

const SEM_PENSAR = new Set<string>();
const GLOG: string[] = [];
let IMGS: { mime: string; b64: string }[] = [];
// Modelos: "forte" (Lançar, revisar o que a equipe escreve) usa o mais capaz disponível (pro, depois flash), nunca o lite primeiro.
let MODELO_FORTE = Deno.env.get("GEMINI_MODEL_FORTE") || "";
let LISTA_MOD: string[] | null = null;
async function listaModelos(G: string) {
  if (LISTA_MOD) return LISTA_MOD;
  try {
    const lm = await (await fetch(G + "?pageSize=200&key=" + GEMINI, { signal: AbortSignal.timeout(8000) })).json();
    LISTA_MOD = (lm.models || []).filter((x: any) => /gemini/.test(x.name) && !/image|tts|live|audio|exp|embedding|robotics|computer|native|nano|gemma/.test(x.name) && (x.supportedGenerationMethods || []).includes("generateContent"))
      .map((x: any) => x.name.replace("models/", ""));
  } catch (_e) { LISTA_MOD = []; }
  return LISTA_MOD!;
}
function versao(n: string) { const m = n.match(/(\d+(?:\.\d+)?)/); return m ? parseFloat(m[1]) : 0; }
async function gemini(prompt: string, op: { forte?: boolean; medio?: boolean; schema?: any; pensar?: string } = {}) {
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
      body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: prompt }, ...IMGS.map((i) => ({ inline_data: { mime_type: i.mime || "image/jpeg", data: i.b64 } }))] }], generationConfig: gc }),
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
      if (op.forte) MODELO_FORTE = mod; else MODELO = mod;
      ULT_MOD = mod;
      return res;
    }
    ultimo = mod + ": " + (em || r.status);
    if (![400, 403, 404, 429, 500, 503].includes(r.status)) break;
  }
  throw new Error("Gemini: " + ultimo.slice(0, 300));
}
let ULT_MOD = "";

const PMAX: Record<string, number> = { agenda: 3, lancar: 1, mural: 2, contatos: 2, checklist: 2, rider: 2, acoes: 3, mais: 1, equipe: 1, midia: 2 };
const PDEF: Record<string, number> = { agenda: 2, lancar: 1, mural: 2, contatos: 1, checklist: 2, rider: 1, acoes: 1, mais: 0, equipe: 0, midia: 0 };
async function permDe(cli: any, u: any) {
  if (u.papel === "admin") return { ...PMAX, setores: null };
  const { data: pf } = await cli.from("perfis").select("perm,setores").eq("chave", u.perfil || "").maybeSingle();
  const p: any = { ...PDEF, ...((pf && pf.perm) || {}), ...(u.perm || {}) };
  p.setores = (pf && pf.setores) || [];
  return p;
}

function telKey(t: any) {
  let d = String(t || "").replace(/\D/g, "");
  if (d.startsWith("55") && d.length >= 12) d = d.slice(2);
  if (d.startsWith("0")) d = d.replace(/^0+/, "");
  return d.length >= 10 ? d.slice(0, 2) + d.slice(-8) : "";
}
function nomeKey(t: any) { return String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim(); }
const _ENC = new TextEncoder();
let _HK: CryptoKey | null = null;
// link do contratante: versão 0 é o link antigo; cada "cancelar" faz o próximo envio usar outra versão
async function tokForm(id: string, v: number) { return await assinar(v ? id + ":" + v : id); }
// o que ainda falta da parte do contratante (sem expor nada interno: só itens combinados com ele)
function faltaForm(s: any) {
  const falta: { k: string; n: string }[] = [], ok: string[] = [];
  if (s.inicio) ok.push("Horário do show: " + s.inicio + (s.fim ? " às " + s.fim : "")); else falta.push({ k: "inicio", n: "Horário do show" });
  if (/passagem/i.test(String(s.info || ""))) ok.push("Passagem de som"); else falta.push({ k: "passagem_ini", n: "Horário da passagem de som" });
  if (String(s.local || "").trim()) ok.push("Endereço"); else falta.push({ k: "endereco", n: "Endereço completo" });
  const tec = ((s.contatos_evento || {}).tecnico); if ((Array.isArray(tec) ? tec.length : tec)) ok.push("Contato do técnico da casa"); else falta.push({ k: "ct_nome", n: "Contato do técnico da casa" });
  const eq = eqPorNome(s.equip);
  for (const [n, k] of EQ_FORM) {
    const v = eq[n];
    if (!v) falta.push({ k, n });
    else ok.push(v === "SIM" ? n + " (a casa tem)" : v === "NÃO" ? n + " (a casa não tem)" : n + ": " + v);
  }
  return { falta, ok };
}

async function assinar(id: string) {
  if (!_HK) _HK = await crypto.subtle.importKey("raw", _ENC.encode("bzd-form:" + (Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "")), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", _HK, _ENC.encode(String(id))));
  return btoa(String.fromCharCode(...sig.slice(0, 18))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
// ===== Agenda assinável (.ics): o celular puxa os shows sozinho, por um link pessoal assinado =====
const ICS_BASE = "https://axbpgfktzmjtlntdhape.supabase.co/functions/v1/bzd";
/* última cópia diária do banco, só com as tabelas do BZD (sem finanças e Mercado) */
async function copiaBZD() {
  const { data, error } = await db.from("backups").select("id,quando,dados").order("id", { ascending: false }).limit(1).maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const d: any = {};
  for (const [k, v] of Object.entries(data.dados || {})) if (!/^(fin_|mc_)/.test(k)) d[k] = v;
  return { app: "BZD", quando: data.quando, tabelas: d };
}
async function icsToken(eu: any) { return await assinar("ics:" + eu.id + ":" + (eu.codigo || "")); }
function icsTxt(v: unknown) { return String(v ?? "").replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n"); }
function icsDobra(l: string) { const enc = new TextEncoder(); const o: string[] = []; let cur = "", n = 0; for (const ch of l) { const b = enc.encode(ch).length; if (n + b > 73) { o.push(cur); cur = " "; n = 1; } cur += ch; n += b; } o.push(cur); return o.join("\r\n"); }
function icsHora(data: string, h: string) {
  const m = String(h || "").match(/(\d{1,2})(?:\s*[:hH]\s*(\d{2}))?/); if (!m) return null;
  const H = +m[1], M = +(m[2] || 0); if (H > 29 || M > 59) return null;
  const d = new Date(data + "T00:00:00Z"); d.setUTCMinutes(H * 60 + M + (H < 6 ? 24 * 60 : 0));
  return d;
}
function icsLocal(d: Date) { const p = (n: number) => String(n).padStart(2, "0"); return d.getUTCFullYear() + p(d.getUTCMonth() + 1) + p(d.getUTCDate()) + "T" + p(d.getUTCHours()) + p(d.getUTCMinutes()) + "00"; }
async function icsFeed(pid: string, t: string, ip: string) {
  const { data: eu } = await db.from("equipe").select("*").eq("id", Number(pid) || -1).eq("ativo", true).maybeSingle();
  if (!eu || !t || t !== await icsToken(eu)) { await db.from("login_falhas").insert({ ip, funcao: "ics" }); return new Response("Link inválido", { status: 403 }); }
  const P: any = await permDe(db, eu);
  if (eu.papel !== "admin" && (P.agenda || 0) < 1) return new Response("Sem acesso à agenda", { status: 403 });
  const { data } = await db.from("shows").select("id,data,titulo,inicio,fim,local,hotel,status").gte("data", hojeBR(-60)).order("data");
  const agora = new Date().toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";
  const L = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//BZD//Agenda Benzadeus//PT", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
    "X-WR-CALNAME:Benzadeus · BZD", "X-WR-TIMEZONE:America/Sao_Paulo", "REFRESH-INTERVAL;VALUE=DURATION:PT1H", "X-PUBLISHED-TTL:PT1H",
    "BEGIN:VTIMEZONE", "TZID:America/Sao_Paulo", "BEGIN:STANDARD", "DTSTART:19700101T000000", "TZOFFSETFROM:-0300", "TZOFFSETTO:-0300", "TZNAME:-03", "END:STANDARD", "END:VTIMEZONE"];
  for (const s of (data || []) as any[]) {
    // Só shows confirmados vão para o calendário do celular (pedido do Artur, 14/12/2026).
    if (!s.data || !/^(CONFIRMADO|ON|REALIZADO)$/.test(String(s.status || ""))) continue;
    const ini = icsHora(s.data, s.inicio);
    let fim = ini ? icsHora(s.data, s.fim) : null;
    if (ini && (!fim || fim <= ini)) { fim = fim && fim <= ini ? new Date(fim.getTime() + 864e5) : new Date(ini.getTime() + 2 * 3600e3); }
    const st = String(s.status || "A CONFIRMAR");
    const tit = String(s.titulo || "Show") + (/^(CONFIRMADO|ON|REALIZADO)$/.test(st) ? "" : " (" + st.toLowerCase() + ")");
    const desc = ["Status: " + st, s.hotel ? "Hotel: " + s.hotel : "", "Abrir no app: https://nossosom.github.io/bzd/agenda/agenda.html?show=" + encodeURIComponent(s.id)].filter(Boolean).join("\n");
    L.push("BEGIN:VEVENT", "UID:" + icsTxt(s.id) + "@bzd", "DTSTAMP:" + agora);
    if (ini && fim) L.push("DTSTART;TZID=America/Sao_Paulo:" + icsLocal(ini), "DTEND;TZID=America/Sao_Paulo:" + icsLocal(fim));
    else { const d0 = String(s.data).replace(/-/g, ""); const d1 = new Date(s.data + "T00:00:00Z"); d1.setUTCDate(d1.getUTCDate() + 1); L.push("DTSTART;VALUE=DATE:" + d0, "DTEND;VALUE=DATE:" + d1.toISOString().slice(0, 10).replace(/-/g, "")); }
    L.push("SUMMARY:" + icsTxt(tit));
    if (s.local) L.push("LOCATION:" + icsTxt(s.local));
    L.push("DESCRIPTION:" + icsTxt(desc), "STATUS:" + (/^(CONFIRMADO|ON|REALIZADO)$/.test(st) ? "CONFIRMED" : "TENTATIVE"), "END:VEVENT");
  }
  L.push("END:VCALENDAR");
  return new Response(L.map(icsDobra).join("\r\n") + "\r\n", { headers: { "Content-Type": "text/calendar; charset=utf-8", "Cache-Control": "max-age=900", "Access-Control-Allow-Origin": "*" } });
}
const FORM_AUTOR = "Formulário técnico";
// nome antigo continua valendo para achar respostas de antes (locadora, técnico ou produção também respondem)
const FORM_AUTORES = [FORM_AUTOR, "Formulário do contratante"];
function textoForm(r: any) {
  const S = (k: string, n = 300) => String((r || {})[k] ?? "").replace(/\s+/g, " ").trim().slice(0, n);
  const SN = (k: string) => { const v = S(k).toLowerCase(); return v === "sim" ? "sim" : v === "nao" ? "nao" : ""; };
  const L: string[] = [];
  L.push("📋 " + FORM_AUTOR);
  const ini = S("inicio", 10), fim = S("fim", 10);
  if (ini && fim) L.push(`Show das ${ini} às ${fim}`); else if (ini) L.push(`Show às ${ini}`); else if (fim) L.push(`Término do show às ${fim}`);
  const pi = S("passagem_ini", 10) || S("passagem", 10), pf = S("passagem_fim", 10);
  if (pi && pf) L.push(`Passagem de som: ${pi} às ${pf}`); else if (pi) L.push("Passagem de som: " + pi); else if (pf) L.push("Passagem de som termina às " + pf);
  if (S("endereco")) L.push("Endereço: " + S("endereco"));
  const ct = [S("ct_nome", 80), S("ct_tel", 30)].filter(Boolean).join(" · ");
  if (ct) L.push("Contato técnico da casa: " + ct);
  const C: string[] = [];
  if (S("palco")) C.push("Palco: " + S("palco"));
  if (S("pa")) C.push("PA: " + S("pa"));
  if (S("mesa")) C.push("Mesa de som: " + S("mesa"));
  const item = (k: string, nome: string, extra?: string) => { const v = SN(k); if (v === "sim") C.push(nome + (extra && S(extra) ? ": " + S(extra) : "") + " (sim)"); else if (v === "nao") C.push("sem " + nome.toLowerCase()); };
  for (const e of EQUIP) {
    if (!e.form) continue;
    item(e.chave, e.texto || e.nome, e.form[1]);
    if (e.chave === "luz" && S("mesa_luz")) C.push("Mesa de luz: " + S("mesa_luz"));
  }
  if (C.length) { L.push("— O que a casa tem —"); L.push(...C); }
  if (S("obs", 1500)) L.push("Observações: " + S("obs", 1500));
  return L.join("\n");
}
let _ACAO = "", _USU = "";
// Contatos do evento: { funcao: [id, id, ...] }. Aceita o formato antigo (um id solto por função).
const CEV_PAP = ["locadora", "tecnico", "produtor", "prod_camarim", "mot_banda", "mot_artistas", "mot_tecnica", "mot_equip"];
function cevNorm(ce: any): Record<string, any[]> {
  const o: Record<string, any[]> = {};
  for (const k of CEV_PAP) {
    const v = (ce || {})[k];
    const l = (Array.isArray(v) ? v : [v]).filter((x) => x !== undefined && x !== null && x !== "").map((x) => Number(x) || String(x));
    const u = [...new Map(l.map((x) => [String(x), x])).values()];
    if (u.length) o[k] = u;
  }
  return o;
}

// Mesma casa: chave do título (o que vem antes de " – Cidade/UF"), igual à do app (casaKey)
const PASTA_LIMITE = 1024 * 1024 * 1024;
const PASTA_TIPOS = /^(image\/(jpeg|png|webp|heic|heif|gif)|application\/pdf|text\/(plain|csv)|application\/(msword|rtf|vnd\.openxmlformats-officedocument\.[a-z.]+|vnd\.ms-excel|vnd\.ms-powerpoint|vnd\.oasis\.opendocument\.[a-z.]+)|audio\/[a-z0-9.+-]+)$/;
const casaKey = (t: string) => String(t || "").replace(/\[[^\]]*\]/g, "").split(/\s[–—-]\s/)[0].toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
const CASA_GENERICA = /^(show|shows|evento|festa|ensaio|lembretes?|casamento|aniversario|particular|corporativo|formatura|confraternizacao|a definir|sem nome)$/;
const CEV_CASA = ["locadora", "tecnico", "produtor", "prod_camarim"]; // motoristas mudam a cada viagem: não copia
// Show novo numa casa onde já tocamos: traz SÓ o que foi registrado no show anterior da MESMA casa
// (endereço, contatos da casa e observações técnicas). Nada de horário, status ou equipamento marcado (a ficha da casa já aparece sozinha).
async function daCasa(db: any, s: any) {
  try {
    const k = casaKey(s.titulo);
    if (k.length < 4 || CASA_GENERICA.test(k)) return null;
    const { data: cands } = await db.from("shows").select("id,data,titulo,local,info,contatos_evento,status").neq("id", s.id).neq("status", "EXCLUIDO").order("data", { ascending: false }).limit(2000);
    const mesmos = (cands || []).filter((x: any) => casaKey(x.titulo) === k && !/^(ENSAIO|LEMBRETES)$/i.test(x.status || ""));
    const ant = mesmos.find((x: any) => x.data <= s.data) || null;
    if (!ant) return null;
    const { data: novo } = await db.from("shows").select("local,info,contatos_evento").eq("id", s.id).maybeSingle();
    if (!novo) return null;
    const up: any = {}, trouxe: string[] = [];
    const locVazio = (l: string, t: string) => !String(l || "").trim() || /indefinid|a definir/i.test(l) || String(l).trim().toLowerCase() === String(t || "").trim().toLowerCase();
    if (locVazio(novo.local, s.titulo) && !locVazio(ant.local, ant.titulo)) { up.local = ant.local; trouxe.push("endereço"); }
    const cAnt = cevNorm(ant.contatos_evento), cNovo = cevNorm(novo.contatos_evento);
    const cev: Record<string, any[]> = { ...cNovo };
    let nc = 0;
    for (const f of CEV_CASA) if (!cNovo[f] && cAnt[f]) { cev[f] = cAnt[f]; nc += cAnt[f].length; }
    if (nc) { up.contatos_evento = cev; trouxe.push(nc === 1 ? "1 contato da casa" : nc + " contatos da casa"); }
    // observações do show anterior: tira horários e linhas de controle (equipamento fica em shows.equip, não no texto)
    const HOR = /(chegad|montag|desmont|passagem|soundcheck|sound check|\balô\b|hor[áa]rio|show às|show as|in[íi]cio|t[ée]rmino|abertura|^data\s*:|^status\s*:|^cidade\s*:|^local\s*:)/i;
    const notas = String(ant.info || "").split("\n").map((l: string) => l.trim()).filter((l: string) => {
      if (!l || /^—\s*Do último show aqui/i.test(l)) return false;
      if (/motorista|hotel|hospedagem|voo|passagem a[ée]rea/i.test(l)) return false; // logística muda a cada show
      if (HOR.test(l) || /\b\d{1,2}\s*(h|:)\s*\d{0,2}\b/.test(l) && /(antes|at[ée]|a partir|às|as)\b/i.test(l)) return false;
      return true;
    });
    const unicas = notas.filter((l: string, i: number) => notas.indexOf(l) === i).slice(0, 40);
    const info = String(novo.info || "");
    if (unicas.length && !info.includes(unicas[0])) {
      const dt = ant.data.split("-").reverse().join("/");
      up.info = (info.trim() ? info.trim() + "\n\n" : "") + "— Do último show aqui (" + dt + ") —\n" + unicas.join("\n");
      trouxe.push("observações técnicas");
    }
    if (!trouxe.length) return { de: ant.data, titulo: ant.titulo, trouxe };
    const r = await gravarShow(s.id, up, "BZD", { campos: [...CAMPOS_SHOW, "contatos_evento"], hist: [{ campo: "da_casa", para: (trouxe.join(", ") + " (show de " + ant.data.split("-").reverse().join("/") + ")").slice(0, 200) }] });
    if (r.erro) throw new Error(r.erro);
    return { de: ant.data, titulo: ant.titulo, trouxe };
  } catch (e) { console.error("daCasa", (e as Error).message); return null; }
}

// ---------- Histórico do show ("quem mudou o quê") ----------
const HCAMPOS = ["data", "inicio", "fim", "titulo", "local", "status", "hotel", "transporte", "info", "equip"];
function hLinhas(t: any) { return String(t || "").split("\n").map((l) => l.trim()).filter(Boolean); }
function hDiff(velho: any, novo: any) {
  const r: { campo: string; de: string; para: string }[] = [];
  for (const c of HCAMPOS) {
    if (!(c in novo)) continue;
    const a = c === "equip" ? eqLinhas(velho?.equip).join("\n") : String(velho?.[c] ?? "").trim();
    const n = c === "equip" ? eqLinhas(novo.equip).join("\n") : String(novo[c] ?? "").trim();
    if (a === n) continue;
    if (c === "info" || c === "equip") {
      const A = hLinhas(a), N = hLinhas(n), sa = new Set(A), sn = new Set(N);
      const tir = A.filter((l) => !sn.has(l)), pos = N.filter((l) => !sa.has(l));
      if (!tir.length && !pos.length) continue;
      r.push({ campo: c, de: tir.slice(0, 4).map((l) => l.slice(0, 140)).join("\n"), para: pos.slice(0, 4).map((l) => l.slice(0, 140)).join("\n") });
    } else r.push({ campo: c, de: a.slice(0, 200), para: n.slice(0, 200) });
  }
  return r;
}
async function hGravar(show_id: string, quem: string, linhas: { campo: string; de?: string; para?: string }[]) {
  if (!show_id || !linhas.length) return;
  try { await db.from("show_hist").insert(linhas.map((l) => ({ show_id, quem, campo: l.campo, de: l.de ?? null, para: l.para ?? null }))); } catch (_) { /* histórico nunca derruba a gravação */ }
}

// ---------- Um caminho só para gravar no show ----------
// Toda gravação em shows passa por aqui (telas, Lançar, mural, limpeza da IA, show anterior da casa, agenda Google).
// Grava só o que mudou, junta com o que outra pessoa gravou no meio tempo, normaliza equipamentos e guarda o histórico.
// Exceções de propósito: status EXCLUIDO/restaurar (lixeira), vínculo cal_id e "importar" (restaura uma cópia inteira).
type GravarOpts = { antes?: Record<string, unknown> | null; podeStatus?: boolean; campos?: readonly string[]; extra?: Record<string, unknown>; doCalendario?: boolean; hist?: { campo: string; de?: string; para?: string }[] };
async function gravarShow(id: string, mudou: any, quem: string, o: GravarOpts = {}): Promise<any> {
  const { data: atual } = await db.from("shows").select("*").eq("id", id).maybeSingle();
  if (!atual) return { erro: "Show não encontrado" };
  const m = soCampos(mudou, o.campos || CAMPOS_SHOW);
  if (!o.podeStatus) delete m.status;
  const { mud, conflito } = mesclar(atual, m, o.antes);
  if (conflito.length) return { conflito, show: atual };
  if ("info" in mud || "equip" in mud) {
    // linhas "Multicabo: SIM" que ainda cheguem no texto vão para o campo próprio
    const n = eqNormalizar({ info: "info" in mud ? mud.info : atual.info, ...("equip" in mud ? { equip: mud.equip } : {}) }, atual);
    if (n.info !== atual.info) mud.info = n.info; else delete mud.info;
    if (n.equip !== undefined && eqLinhas(n.equip).join() !== eqLinhas(atual.equip).join()) mud.equip = n.equip; else delete mud.equip;
  }
  const hist = [...hDiff(atual, mud), ...(o.hist || [])];
  if (!Object.keys(mud).length && !Object.keys(o.extra || {}).length) { if (o.hist?.length) await hGravar(id, quem, o.hist); return { ok: true, nada: true, show: atual }; }
  const up: any = { ...mud, ...(o.extra || {}), atualizado_em: new Date().toISOString(), atualizado_por: quem };
  if (!o.doCalendario && Object.keys(mud).length) up.cal_pendente = true;
  const { error } = await db.from("shows").update(up).eq("id", id);
  if (error) throw error;
  await hGravar(id, quem, hist);
  return { ok: true, mudou: Object.keys(mud), show: { ...atual, ...up } };
}
/** show novo: só os campos permitidos; se o id já existe, não grava por cima */
async function criarShow(s: any, quem: string, o: { podeStatus?: boolean; extra?: Record<string, unknown>; doCalendario?: boolean; casa?: boolean } = {}): Promise<any> {
  const id = String(s?.id || "").trim();
  if (!id || !s.data || !s.titulo) return { erro: "Faltam id, data ou título" };
  const { data: ja } = await db.from("shows").select("id").eq("id", id).maybeSingle();
  if (ja) return { ok: true, ja_existia: true };
  const row: any = { ...soCampos(s), ...(o.extra || {}), id, atualizado_em: new Date().toISOString(), atualizado_por: quem, cal_pendente: !o.doCalendario };
  if (!o.podeStatus) row.status = "";
  eqNormalizar(row);
  const { error } = await db.from("shows").insert(row);
  if (error) throw error;
  await hGravar(id, quem, [{ campo: "criado", para: String(row.titulo || "").slice(0, 200) }]);
  // já houve show na mesma casa: traz o que foi registrado lá
  const da_casa = o.casa === false ? null : await daCasa(db, row);
  return { ok: true, criado: true, da_casa };
}

// ---------- Voos e cartões de embarque ----------
const CARTAO_TIPOS = /^(application\/pdf|image\/(jpeg|png|webp))$/;
function vooNum(t: any) { return String(t || "").toUpperCase().replace(/\s+/g, "").replace(/^([A-Z0-9]{2})0*(\d)/, "$1$2").slice(0, 12); }
function hhmm(t: any) { const m = String(t || "").match(/(\d{1,2})[:hH](\d{2})/); return m ? m[1].padStart(2, "0") + ":" + m[2] : ""; }
function b64bytes(s: string) { const bin = atob(s); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; }
async function limparCartoes() {
  const lim = hojeBR(-7);
  const { data: velhos } = await db.from("cartoes").select("id,caminho").lt("data", lim).limit(500);
  const cams = (velhos || []).map((c: any) => c.caminho).filter(Boolean);
  if (cams.length) await db.storage.from("bzd-cartoes").remove(cams);
  if ((velhos || []).length) await db.from("cartoes").delete().in("id", (velhos || []).map((c: any) => c.id));
  // arquivos lidos e não salvos (mais de 1 dia)
  const { data: tmp } = await db.storage.from("bzd-cartoes").list("tmp", { limit: 1000 });
  const ontem = Date.now() - 86400e3;
  const vel = (tmp || []).filter((o: any) => Number(String(o.name).split("-")[0]) < ontem).map((o: any) => "tmp/" + o.name);
  if (vel.length) await db.storage.from("bzd-cartoes").remove(vel);
  const lixeira = await limparLixeira();
  return { ok: true, cartoes: cams.length, temporarios: vel.length, lixeira };
}

// IP de quem chama: o da Cloudflare (cf-connecting-ip) não pode ser forjado; o X-Forwarded-For pode
function ipDe(req: Request) { return (req.headers.get("cf-connecting-ip") || req.headers.get("x-real-ip") || (req.headers.get("x-forwarded-for") || "").split(",").pop() || "").trim() || "?"; }

/* ===== Lixeira: o que é apagado fica 30 dias e pode ser recuperado ===== */
const LIX_DIAS = 30;
async function lixo(tipo: string, rotulo: string, show_id: string | null, dados: any, arqs: { b: string; p: string }[], autor: string) {
  const mov: any[] = [];
  for (const a of arqs || []) {
    if (!a || !a.p) continue;
    const em = "lixeira/" + Date.now() + "-" + String(a.p).replace(/^lixeira\//, "");
    const { error } = await db.storage.from(a.b).move(a.p, em);
    mov.push({ b: a.b, de: a.p, em: error ? null : em });
  }
  await db.from("lixeira").insert({ tipo, rotulo: String(rotulo || "").slice(0, 200), show_id, dados, arquivos: mov, apagado_por: autor });
}
function podeRestaurar(l: any, eu: any, admin: boolean, P: any) {
  if (admin) return true;
  const ag = P.agenda || 0, d = l.dados || {};
  if (l.tipo === "show") return ag >= 3;
  if (l.tipo === "pasta") return ag >= 3 || (ag >= 2 && d.autor === eu.nome);
  if (l.tipo === "viagem") return ag >= 2;
  if (l.tipo === "mural") return ag >= 3 || d.autor === eu.nome;
  if (l.tipo === "perfil") return (P.equipe || 0) >= 1;
  if (l.tipo === "mensagem") return d.autor_id === eu.id;
  if (/^midia_/.test(l.tipo)) return (P.midia || 0) >= 2;
  return false; // ação: só o admin (como para apagar)
}
async function limparLixeira() {
  const ate = new Date(Date.now() - LIX_DIAS * 86400e3).toISOString();
  const { data: vl } = await db.from("lixeira").select("id,arquivos").lt("apagado_em", ate).limit(500);
  const porB: Record<string, string[]> = {};
  for (const l of (vl || []) as any[]) for (const a of l.arquivos || []) if (a && a.em) (porB[a.b] = porB[a.b] || []).push(a.em);
  for (const bk of Object.keys(porB)) await db.storage.from(bk).remove(porB[bk]);
  if ((vl || []).length) await db.from("lixeira").delete().in("id", (vl || []).map((l: any) => l.id));
  return (vl || []).length;
}

/* ===== Ver como outra pessoa (só o admin, só leitura) ===== */
const SO_LER = new Set(["login", "shows", "mural_listar", "contatos", "buscar", "pasta_listar", "show_hist", "cartoes_meus", "cartoes_todos", "rider_get", "rider_hist", "perfis", "equipe", "gs", "lixeira_listar", "form_estado", "midia_dados"]);

Deno.serve(async (req) => {
  const _REQ = Date.now();
  _ACAO = ""; _USU = "";
  IMGS = [];
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method === "GET") {
    try {
      const u = new URL(req.url);
      // "ping" do agendador (pg_cron): mantém a função acordada, sem tocar no banco
      if (u.searchParams.get("ping")) return new Response("ok");
      const ip0 = ipDe(req);
      const { count: f0 } = await db.from("login_falhas").select("id", { count: "exact", head: true }).eq("ip", ip0).gte("quando", new Date(Date.now() - 15 * 60e3).toISOString());
      if ((f0 || 0) >= 10) return new Response("Muitas tentativas. Espere 15 minutos.", { status: 429 });
      if (u.searchParams.get("ics")) return await icsFeed(u.searchParams.get("ics") || "", u.searchParams.get("t") || "", ip0);
      return new Response("ok");
    } catch (_e) { return new Response("Erro", { status: 500 }); }
  }
  try {
    const b = await req.json();
    _ACAO = String(b.acao || "");
    if (b.acao === "cron_cartoes") {
      const { data: c } = await db.from("bzd_config").select("valor").eq("chave", "cron_atrasadas").maybeSingle();
      if (!c || !c.valor || req.headers.get("x-bzd-cron") !== c.valor) return out({ erro: "não" }, 403);
      return out(await limparCartoes());
    }
    const ip = ipDe(req);
    const desde = new Date(Date.now() - 15 * 60e3).toISOString();
    // as duas consultas saem juntas (uma ida e volta a menos em toda chamada)
    const euP = (b.acao === "form_ver" || b.acao === "form_enviar") ? null : db.from("equipe").select("*").eq("codigo", String(b.codigo || "")).eq("ativo", true).maybeSingle().then((r: any) => r);
    const { count: falhas } = await db.from("login_falhas").select("id", { count: "exact", head: true }).eq("ip", ip).gte("quando", desde);
    if ((falhas || 0) >= 10) return out({ erro: "Muitas tentativas com código errado. Espere 15 minutos." }, 429);
    if (b.acao === "form_ver" || b.acao === "form_enviar") {
      const id = String(b.show_id || ""), t = String(b.t || "");
      const { data: fl } = id ? await db.from("form_links").select("versao,cancelado").eq("show_id", id).maybeSingle() : { data: null };
      if (!id || !t || t !== await tokForm(id, (fl && fl.versao) || 0)) { await db.from("login_falhas").insert({ ip, funcao: "form" }); return out({ erro: "Este link não vale mais. Peça um novo para a produção do Benzadeus." }, 403); }
      if (fl && fl.cancelado) return out({ erro: "Este link foi cancelado pela produção. Peça um novo para a produção do Benzadeus." }, 410);
      const { data: s } = await db.from("shows").select("id,data,titulo,inicio,fim,local,status,info,equip,contatos_evento").eq("id", id).maybeSingle();
      if (!s || s.status === "EXCLUIDO") return out({ erro: "Show não encontrado." }, 404);
      if (b.acao === "form_ver") {
        const { data: ult } = await db.from("mural").select("criado_em").eq("show_id", id).in("autor", FORM_AUTORES).order("criado_em", { ascending: false }).limit(1);
        const F = faltaForm(s);
        return out({ show: { data: s.data, titulo: s.titulo, inicio: s.inicio || "", fim: s.fim || "", local: s.local || "" }, falta: F.falta, ok: F.ok, respondido: (ult && ult[0] && ult[0].criado_em) || "" });
      }
      const texto = textoForm(b.resp);
      if (texto.split("\n").length < 2) return out({ erro: "Preencha pelo menos um campo." }, 400);
      const { error } = await db.from("mural").insert({ show_id: id, autor: FORM_AUTOR, texto, tipo: "texto" });
      if (error) throw error;
      return out({ ok: true });
    }
    let { data: eu } = await (euP as any);
    if (!eu) { await db.from("login_falhas").insert({ ip, funcao: "bzd" }); return out({ erro: "Código inválido" }, 401); }
    _USU = eu.nome;
    let COMO: any = null;
    if (b.como != null && b.como !== "") {
      if (eu.papel !== "admin") return out({ erro: "Só o admin usa o modo ver como." }, 403);
      const { data: alvo } = await db.from("equipe").select("*").eq("id", Number(b.como)).eq("ativo", true).maybeSingle();
      if (!alvo) return out({ erro: "Essa pessoa não está mais ativa na equipe." }, 404);
      const escreve = !SO_LER.has(b.acao) || (b.acao === "equipe" && (b.editar || b.novo)) || (b.acao === "gs" && !["getData", "getMarks", "getAgenda"].includes(b.fn));
      if (escreve) return out({ erro: "Você está vendo o app como " + alvo.nome + ". Neste modo nada é salvo. Saia do modo para mexer." }, 403);
      _USU = eu.nome + " como " + alvo.nome;
      COMO = { id: alvo.id, nome: alvo.nome };
      eu = alvo;
    }
    const admin = eu.papel === "admin";
    const P: any = await permDe(db, eu);
    const NEC: Record<string, [string, number]> = { shows: ["agenda", 1], salvar_show: ["agenda", 2], excluir_show: ["agenda", 3], analisar: ["lancar", 1], aplicar: ["lancar", 1], rider_casa: ["lancar", 1], mural_upload_url: ["mural", 2], mural_postar: ["mural", 2], mural_listar: ["mural", 1], contatos: ["contatos", 1], salvar_contato: ["contatos", 2], equipe: ["equipe", 1], perfis: ["equipe", 1], perfil_salvar: ["equipe", 1], perfil_excluir: ["equipe", 1], rider_get: ["rider", 1], rider_hist: ["rider", 1], rider_ia: ["rider", 2], rider_salvar: ["rider", 2], rider_restaurar: ["rider", 2], show_contatos: ["agenda", 2], show_alertas: ["agenda", 2] };
    Object.assign(NEC, { voz: ["lancar", 1], casa_ficha_salvar: ["agenda", 2] });
    // lixeira: cada item confere quem pode recuperar (mesma regra de quem pode apagar)
    Object.assign(NEC, { pasta_listar: ["agenda", 1], pasta_upload_url: ["agenda", 2], pasta_salvar: ["agenda", 2], pasta_link: ["agenda", 2], pasta_excluir: ["agenda", 2], show_hist: ["agenda", 1], voos_ler: ["agenda", 2], voos_salvar: ["agenda", 2], voo_excluir: ["agenda", 2], cartoes_todos: ["agenda", 1] });
    const nec = NEC[b.acao];
    if (nec && !admin && (P[nec[0]] || 0) < nec[1]) return out({ erro: "Seu perfil não tem acesso a isso" }, 403);
    if (b.acao === "gs" && !admin) {
      const w = ["setMark", "setMarksOn", "addPend", "resolvePend"].includes(b.fn);
      if (w ? (P.checklist || 0) < 2 : ((P.checklist || 0) < 1 && (P.rider || 0) < 1)) return out({ erro: "Seu perfil não tem acesso a isso" }, 403);
    }

    switch (b.acao) {
      case "form_link": case "form_cancelar": case "form_estado": {
        if (!admin && (P.agenda || 0) < 2) return out({ erro: "Seu perfil não tem acesso a isso" }, 403);
        if (!b.id) return out({ erro: "Falta o show" }, 400);
        const sid = String(b.id);
        const { data: fl } = await db.from("form_links").select("versao,cancelado").eq("show_id", sid).maybeSingle();
        if (b.acao === "form_estado") return out({ existe: !!fl, cancelado: !!(fl && fl.cancelado) });
        if (b.acao === "form_cancelar") {
          const { error } = await db.from("form_links").upsert({ show_id: sid, versao: (fl && fl.versao) || 0, cancelado: true, atualizado_em: new Date().toISOString(), atualizado_por: eu.nome });
          if (error) throw error;
          await hGravar(sid, eu.nome, [{ campo: "link do formulário técnico", para: "cancelado" }]);
          return out({ ok: true });
        }
        // enviar: se o link estava cancelado, nasce um novo (o antigo continua sem valer)
        const v = fl ? (fl.cancelado ? fl.versao + 1 : fl.versao) : 0;
        if (!fl || fl.cancelado) { const { error } = await db.from("form_links").upsert({ show_id: sid, versao: v, cancelado: false, atualizado_em: new Date().toISOString(), atualizado_por: eu.nome }); if (error) throw error; }
        if (fl && fl.cancelado) await hGravar(sid, eu.nome, [{ campo: "link do formulário técnico", para: "novo link" }]);
        return out({ t: await tokForm(sid, v) });
      }

      case "login":
        return out({ nome: eu.nome, papel: eu.papel, perfil: eu.perfil || "", perm: P, ...(COMO ? { como: COMO } : {}) });

      case "ics_link": {
        if (!admin && (P.agenda || 0) < 1) return out({ erro: "Seu perfil não tem acesso a isso" }, 403);
        return out({ url: ICS_BASE + "?ics=" + eu.id + "&t=" + await icsToken(eu) });
      }

      case "shows": {
        const desde = b.todos ? "2000-01-01" : hojeBR(-3);
        const { data, error } = await db.from("shows").select("*").gte("data", desde).order("data").order("inicio");
        if (error) throw error;
        const lista = (data || []).filter((x: any) => x.status !== "EXCLUIDO");
        // contatos do evento: cada função guarda uma lista de ids (vários produtores etc.)
        for (const x of lista as any[]) x.contatos_evento = cevNorm(x.contatos_evento);
        const ids = [...new Set(lista.flatMap((x: any) => Object.values(x.contatos_evento || {}).flat()).map((v: any) => Number(v)).filter((v: number) => v > 0))];
        if (ids.length) {
          const { data: cs } = await db.from("contatos").select("id,nome,telefone,funcao,empresa").in("id", ids);
          const M: any = Object.fromEntries((cs || []).map((c: any) => [String(c.id), c]));
          for (const x of lista as any[]) { const d: any = {}; for (const [k, v] of Object.entries(x.contatos_evento || {})) { const l = (v as any[]).map((i) => M[String(i)]).filter(Boolean); if (l.length) d[k] = l; } x.contatos_evento_det = d; }
        }
        // mural do formulário, nomes da equipe e situação do checklist saem em paralelo
        const fut = (lista as any[]).filter((x: any) => x.data >= hojeBR(-7)).map((x: any) => x.id);
        const pMural = (async () => {
          if (!fut.length) return;
          const { data: fm } = await db.from("mural").select("show_id,criado_em").in("autor", FORM_AUTORES).in("show_id", fut);
          const ult: any = {};
          for (const f of (fm || []) as any[]) if (!ult[f.show_id] || f.criado_em > ult[f.show_id]) ult[f.show_id] = f.criado_em;
          for (const x of lista as any[]) if (ult[x.id] && (!x.atualizado_em || ult[x.id] > x.atualizado_em)) x.form_novo = ult[x.id];
        })();
        // nomes da equipe para marcar quem é afetado por um alerta do show
        const pEq = db.from("equipe").select("nome").eq("ativo", true).order("nome").then((r: any) => (r.data || []).map((e: any) => String(e.nome || "")).filter((n: string) => n && !/^sync\b/i.test(n)));
        // checklist: quantos itens já marcados em cada etapa dos próximos shows (para mostrar "faltam N" no Início e no show)
        const pCk = (async () => {
          if (!(admin || (P.checklist || 0) >= 1)) return null;
          const prox = (lista as any[]).filter((x: any) => x.data >= hojeBR(-2)).map((x: any) => x.id);
          const cnt = db.from("itens").select("id", { count: "exact", head: true }).then((r: any) => r.count || 0);
          const por: any = {};
          if (prox.length) {
            for (let de = 0; ; de += 1000) {
              const { data: mk } = await db.from("marcacoes").select("show_id,etapa").eq("checked", true).in("show_id", prox).range(de, de + 999);
              for (const m of (mk || []) as any[]) { const o = por[m.show_id] || (por[m.show_id] = {}); o[m.etapa] = (o[m.etapa] || 0) + 1; }
              if (!mk || mk.length < 1000) break;
            }
          }
          return { total: await cnt, por };
        })();
        // voos dos shows listados (localizador só para quem edita a agenda)
        const pVoos = db.from("voos").select("id,show_id,meio,cia,numero,origem,destino,data,partida,chegada,localizador,pessoas").gte("data", desde).order("data").order("partida").then((r: any) => (r.data || []).map((v: any) => (admin || (P.agenda || 0) >= 3) ? v : { ...v, localizador: undefined }));
        // ficha técnica de cada casa (o que o local oferece)
        const pFichas = db.from("casa_fichas").select("chave,nome,pa,mesa,monitores,energia,outros,fonte,atualizado_por,atualizado_em").then((r: any) => r.data || []);
        const [, eqNomes, ck, voos, fichas] = await Promise.all([pMural, pEq, pCk, pVoos, pFichas]);
        return out({ shows: lista, eqNomes, ck, voos, fichas });
      }

      case "salvar_show": {
        // Um caminho só (gravarShow). Formato novo: { id, mudou, antes }; show novo: { novo }.
        // App antigo no celular ainda manda { show } inteiro: vira "mudou" sem "antes" (só os campos permitidos, só o que difere).
        const podeStatus = admin || P.agenda >= 3;
        if (b.novo) { const r = await criarShow(b.novo, eu.nome, { podeStatus }); return out(r, r.erro ? 400 : 200); }
        const s = b.show || null, id = String(b.id || s?.id || "");
        if (!id) return out({ erro: "Falta o id do show" }, 400);
        if (s) {
          const { data: ja } = await db.from("shows").select("id").eq("id", id).maybeSingle();
          if (!ja) { const r = await criarShow(s, eu.nome, { podeStatus }); return out(r, r.erro ? 400 : 200); }
        }
        const r = await gravarShow(id, s || b.mudou || {}, eu.nome, { antes: s ? null : (b.antes || null), podeStatus });
        if (r.erro) return out(r, 404);
        if (r.conflito) { const quem = r.show?.atualizado_por || "outra pessoa"; return out({ conflito: r.conflito, show: r.show, aviso: quem + " mudou " + r.conflito.map((c: string) => ({ data: "a data", inicio: "o início", fim: "o fim", titulo: "o título", local: "o local", status: "o status", hotel: "o hotel", transporte: "o transporte" } as any)[c] || c).join(", ") + " enquanto você editava. A tela foi atualizada: confira e salve de novo." }); }
        return out({ ok: true, nada: !!r.nada, mudou: r.mudou || [], show: r.show });
      }

      case "excluir_show": {
        if (!admin && P.agenda < 3) return out({ erro: "Só admin" }, 403);
        if (!b.id) return out({ erro: "Falta o id do show" }, 400);
        const { data: sx } = await db.from("shows").select("id,data,titulo,status").eq("id", b.id).maybeSingle();
        if (sx && sx.status !== "EXCLUIDO") await lixo("show", sx.titulo || "Show", sx.id, { status: sx.status, data: sx.data, titulo: sx.titulo }, [], eu.nome);
        const { error } = await db.from("shows").update({ status: "EXCLUIDO", atualizado_por: eu.nome, atualizado_em: new Date().toISOString() }).eq("id", b.id);
        if (error) throw error;
        await hGravar(String(b.id), eu.nome, [{ campo: "excluido" }]);
        return out({ ok: true });
      }

      case "voz": {
        // Lançar por voz: o Gemini ouve o áudio (WAV 16 kHz feito no celular), transcreve e diz se é uma ação ou informação de show.
        const au = b.audio || {};
        if (typeof au.b64 !== "string" || au.b64.length < 2000) return out({ erro: "Não ouvi nada. Segure o botão e fale de novo." }, 400);
        if (au.b64.length > 7000000) return out({ erro: "Áudio longo demais. Fale até 1 minuto." }, 400);
        IMGS = [{ mime: /^audio\/[a-z0-9.+-]+$/i.test(String(au.mime || "")) ? String(au.mime) : "audio/wav", b64: au.b64 }];
        const { data: pes } = await db.from("equipe").select("id,nome,perfil").eq("ativo", true).not("perfil", "is", null).order("nome");
        const pessoas = (pes || []).map((x: any) => ({ id: x.id, nome: x.nome }));
        const SETORES = ["Produção", "Capas", "Técnica", "Direção musical", "Banda"], TEMAS = ["Comunicação", "Horários", "Técnica", "Show"];
        const hoje = hojeBR(0), dsem = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"][new Date(hoje + "T12:00:00Z").getUTCDay()];
        const prompt = "Você é o assistente de produção da banda de samba BENZADEUS. O áudio anexo é uma pessoa da equipe falando no celular, em português do Brasil. Hoje é " + dsem + ", " + hoje + " (horário de Brasília).\n" +
          "1) Transcreva fielmente o que foi dito (corrija só pontuação; nomes de equipamento como estão).\n" +
          "2) Classifique: \"acao\" se for uma tarefa para alguém fazer (ex.: \"Raul tem que trocar o cabo do baixo até sexta\"), \"show\" se for informação sobre um show (data, local, horário, equipamento da casa, contato, hotel, transporte) ou \"nada\" se não der para entender.\n" +
          "3) Se for ação, preencha: texto (a tarefa curta, no infinitivo, sem o nome da pessoa e sem o prazo, ex.: \"Trocar o cabo do baixo\"), responsavel_id (o id da pessoa da lista abaixo que corresponde ao nome falado; aceite apelido ou só o primeiro nome; se não tiver certeza, null), responsavel_falado (o nome como foi dito), prazo_data (AAAA-MM-DD: \"até sexta\" = a próxima sexta a partir de hoje, \"amanhã\" = amanhã; sem prazo falado = null), prazo_texto (o prazo como foi dito, ou \"A definir\"), setor (um de: " + SETORES.join(", ") + ", o mais provável) e tema (um de: " + TEMAS.join(", ") + ").\n" +
          "Nunca invente pessoa, data ou equipamento que não foi dito. Linguagem neutra e inclusiva.\n" +
          "PESSOAS DA EQUIPE (id: nome): " + pessoas.map((x: any) => x.id + ": " + x.nome).join("; ") + "\n" +
          "RESPONDA SÓ com JSON: {\"transcricao\":\"...\",\"tipo\":\"acao|show|nada\",\"acao\":{\"texto\":\"\",\"responsavel_id\":null,\"responsavel_falado\":\"\",\"prazo_data\":null,\"prazo_texto\":\"\",\"setor\":\"\",\"tema\":\"\"}}";
        const r: any = await gemini(prompt);
        IMGS = [];
        const tr = String((r && r.transcricao) || "").trim().slice(0, 4000);
        if (!tr) return out({ erro: "Não consegui entender o áudio. Fale mais perto do celular e tente de novo." }, 422);
        const tipo = ["acao", "show"].includes(r.tipo) ? r.tipo : "nada";
        let acao: any = null;
        if (tipo === "acao" && r.acao) {
          const a = r.acao, rid = pessoas.some((x: any) => String(x.id) === String(a.responsavel_id)) ? a.responsavel_id : null;
          acao = { texto: String(a.texto || tr).trim().slice(0, 300), responsavel_id: rid, responsavel_falado: String(a.responsavel_falado || "").slice(0, 60),
            prazo_data: /^\d{4}-\d{2}-\d{2}$/.test(String(a.prazo_data || "")) && String(a.prazo_data) >= hoje ? String(a.prazo_data) : null,
            prazo_texto: String(a.prazo_texto || "").slice(0, 120) || "A definir",
            setor: SETORES.includes(a.setor) ? a.setor : "Produção", tema: TEMAS.includes(a.tema) ? a.tema : "Show" };
        }
        return out({ transcricao: tr, tipo, acao, pessoas, setores: SETORES, temas: TEMAS, cria_acao: admin || (P.acoes || 0) >= 3 });
      }
      case "revisar": {
        // Toda entrada de texto do app passa por aqui antes de salvar: a IA corrige, organiza e põe cada coisa no lugar.
        // Não grava nada: devolve a sugestão para a pessoa conferir.
        const tipo = String(b.tipo || "texto").replace(/[^a-z_]/g, "").slice(0, 20) || "texto";
        const C0: Record<string, string> = {}, ROT: Record<string, string> = {};
        for (const [k, v] of Object.entries(b.campos || {})) {
          if (!/^[a-z_][a-z0-9_]{0,30}$/i.test(k)) continue;
          if (v == null || typeof v === "object") continue;
          C0[k] = String(v).slice(0, 8000);
          ROT[k] = String((b.rotulos || {})[k] || k).slice(0, 60);
        }
        const chaves = Object.keys(C0).slice(0, 14);
        if (!chaves.length || !chaves.some((k) => C0[k].trim())) return out({ campos: C0, notas: [], mudou: false });
        IMGS = (Array.isArray(b.imagens) ? b.imagens : []).filter((i: any) => i && typeof i.b64 === "string" && i.b64.length < 6000000).slice(0, 4).map((i: any) => ({ mime: String(i.mime || "image/jpeg"), b64: i.b64 }));
        const hoje = hojeBR(0), dsem = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"][new Date(hoje + "T12:00:00Z").getUTCDay()];
        let sh: any = null;
        if (b.show_id) { const { data } = await db.from("shows").select("id,data,titulo,inicio,fim,local,hotel,transporte,info,equip").eq("id", String(b.show_id)).maybeSingle(); sh = data; }
        const SETORES = ["Produção", "Capas", "Técnica", "Direção musical", "Banda"], TEMAS = ["Comunicação", "Horários", "Técnica", "Show"];
        const EQ_ITENS = EQ_NOMES;
        const querAcao = tipo === "mural" || tipo === "acao";
        let pessoas: any[] = [];
        if (querAcao) { const { data: pes } = await db.from("equipe").select("id,nome").eq("ativo", true).not("perfil", "is", null).order("nome"); pessoas = (pes || []).map((x: any) => ({ id: x.id, nome: x.nome })); }
        const ONDE: Record<string, string> = {
          mural: "uma mensagem para o MURAL de um show (a equipe lê). Corrija o texto e mantenha o tom de quem escreveu. Além disso, veja se a mensagem traz informação que deve ir para o SHOW (horário do show, endereço, hotel, nome do evento, equipamento que o contratante tem ou não tem, montagem, passagem, contato técnico, outra informação técnica) e se traz uma TAREFA para alguém fazer.",
          show: "campos de um SHOW da agenda (título, horários, endereço, hotel, transporte, informações técnicas). Em \"info\" vêm só as linhas novas que a pessoa escreveu: uma informação por linha, linguagem técnica correta (ex.: \"Dm7\" vira \"Yamaha DM7\", \"pá\" vira \"PA\"). Horários no formato HH:MM (21:30). Local: reconheça a casa mesmo com sigla ou erro de digitação (ex.: CCIB = CICB, Centro Internacional de Convenções do Brasil) comparando com os LOCAIS JÁ USADOS e use o nome igual ao da lista; nunca invente rua ou número. Se uma linha de info for na verdade horário do show, endereço ou hotel e o campo certo estiver na lista, mova para ele.",
          alerta: "um ALERTA de show (algo fora do normal naquele show). Uma ou duas frases claras e curtas.",
          contato: "um CONTATO da agenda da banda (técnico(a), fornecedor, produção, casa de show). Nome com iniciais maiúsculas; telefone brasileiro no formato (61) 99999-9999 (mantenha o DDD que veio; se vier sem DDD, deixe como está); função curta (ex.: \"Técnico(a) de som\", \"Produção\", \"Luz\"); empresa e cidade (Cidade/UF) arrumadas. Se a pessoa escreveu tudo num campo só (ex.: nome com telefone e empresa), separe cada coisa no campo certo, se esse campo estiver na lista.",
          ficha: "a FICHA TÉCNICA fixa de uma casa de show (equipamentos, PA, mesas, palco, energia, acesso). Uma informação por linha, nomes de equipamento corretos.",
          acao: "uma AÇÃO (tarefa da equipe). Texto curto no infinitivo, sem o nome da pessoa e sem o prazo (ex.: \"Trocar o cabo do baixo\"). Se o texto citar a pessoa ou o prazo e os campos responsavel_id ou prazo_data estiverem vazios na lista, preencha esses campos (responsavel_id = id da lista de pessoas; prazo_data AAAA-MM-DD; \"até sexta\" = próxima sexta a partir de hoje). Setor e tema: só sugira se estiverem vazios.",
          evolucao: "um registro de andamento de uma AÇÃO (o que foi feito). Frase clara e curta.",
          conversa: "uma mensagem de CONVERSA entre a equipe numa ação. Corrija só erros de digitação, acentos e pontuação; mantenha o jeito de falar e as menções com @.",
          pendencia: "a observação de um item do CHECKLIST de equipamentos (danificado, faltando, manutenção). Curta e técnica.",
          midia: "um item de MÍDIA SOCIAL do grupo de samba Benzadeus (post, ideia ou acervo). Corrija e organize; legenda com tom do grupo, sem inventar fatos, datas ou números; hashtags sem acento e em minúsculas.",
          texto: "um texto lançado no app da equipe.",
        };
        let LOCAIS: string[] = [];
        if (tipo === "mural" || tipo === "show") { const { data: _l } = await db.from("shows").select("local").neq("status", "EXCLUIDO").not("local", "is", null).gte("data", hojeBR(-730)).limit(2000); LOCAIS = [...new Set((_l || []).map((x: any) => String(x.local || "").trim()).filter((x: string) => x.length >= 4))].slice(0, 160) as string[]; }
        const lista = chaves.map((k) => `- ${k} (${ROT[k]}): ${JSON.stringify(C0[k])}`).join("\n");
        const shTxt = (sh ? `SHOW: ${sh.data} · ${sh.titulo} · início ${sh.inicio || "?"} fim ${sh.fim || "?"} · local ${sh.local || "?"} · hotel ${sh.hotel || "-"}\nINFORMAÇÕES JÁ SALVAS NO SHOW (uma por linha; não repita):\n${infoCompleto(sh).slice(0, 2500)}` : "") + (LOCAIS.length ? "\nLOCAIS JÁ USADOS PELA BANDA: " + LOCAIS.join(" | ") : "");
        const prompt = `Você é o assistente de produção da banda de samba BENZADEUS (Brasil). Hoje é ${dsem}, ${hoje} (horário de Brasília). Escreva com linguagem de gênero neutra e inclusiva.
Uma pessoa da equipe (${eu.nome}) vai salvar ${ONDE[tipo] || ONDE.texto}
${b.contexto ? "CONTEXTO: " + String(b.contexto).slice(0, 600) + "\n" : ""}${shTxt}
${querAcao ? "PESSOAS DA EQUIPE (id: nome): " + pessoas.map((x) => x.id + ": " + x.nome).join("; ") + "\nSETORES: " + SETORES.join(", ") + "\nTEMAS: " + TEMAS.join(", ") + "\n" : ""}${IMGS.length ? "Há " + IMGS.length + " imagem(ns) anexada(s): leia o que estiver escrito nelas.\n" : ""}
REGRAS:
- Corrija ortografia, acentos, maiúsculas, pontuação e nomes técnicos. Organize (uma informação por linha quando for lista).
- Põe cada informação no campo certo da lista (se um campo tiver algo que é de outro campo da lista, mova).
- NUNCA invente nada (nome, número, data, horário, modelo, quantidade). NUNCA apague informação: tudo que a pessoa escreveu continua, só arrumado. Telefones, códigos, links e valores ficam exatamente iguais (só o formato do telefone pode mudar).
- Campo vazio continua vazio, a não ser que a informação esteja escrita em outro campo.
- Se estiver tudo certo, devolva igual.
- notas: até 3 frases bem curtas dizendo o que você mudou ou moveu (ex.: "Separei o telefone do nome."). Vazio se não mudou nada.
- avisos: até 2 frases curtas se algo parecer errado ou faltar (ex.: data no passado, telefone sem DDD). Vazio se nada.
CAMPOS (chave (rótulo): valor):
${lista}

Responda só JSON: {"campos":{${chaves.map((k) => JSON.stringify(k) + ":\"...\"").join(",")}},"notas":[],"avisos":[]${tipo === "mural" ? `,"show":{"titulo":"nome do evento só se a mensagem disser explicitamente, senão vazio","inicio":"horário de início do SHOW em HH:MM (não da passagem) só se dito, senão vazio; show depois da meia-noite continua na data da noite","fim":"HH:MM ou vazio","local":"local do show para o Waze se dito: se for uma casa dos LOCAIS JÁ USADOS (mesmo escrita com sigla ou erro), copie igual à lista; senão nome oficial e cidade/UF; nunca invente rua ou número; senão vazio","hotel":"","remover":["linha EXATA das informações já salvas que ficou errada ou velha por causa desta mensagem (ex.: horário antigo); senão vazio"],"equipamentos":{"Item":"SIM|NÃO ou modelo para Mesa de som"},"info":["linhas técnicas novas para as informações do show: montagem, passagem, PA, monitor, palco, energia, contato técnico etc.; não repita o que já está salvo"]},"acao":{"texto":"tarefa no infinitivo se a mensagem pedir que alguém faça algo, senão vazio","responsavel_id":null,"prazo_data":null,"prazo_texto":"","setor":"","tema":""}` : ""}}
${tipo === "mural" ? "Itens de equipamento possíveis: " + EQ_ITENS.join(", ") + ". Só inclua item citado claramente para este show." : ""}`;
        let r: any;
        // resposta estruturada: o Gemini é obrigado a devolver exatamente estes campos
        const S = (props: any, req?: string[]) => ({ type: "OBJECT", properties: props, ...(req ? { required: req } : {}) });
        const TX = { type: "STRING" }, LTX = { type: "ARRAY", items: TX };
        const sc: any = { campos: S(Object.fromEntries(chaves.map((k) => [k, TX])), chaves), notas: LTX, avisos: LTX };
        if (tipo === "mural") {
          sc.show = S({ titulo: TX, inicio: TX, fim: TX, local: TX, hotel: TX, equipamentos: S(Object.fromEntries(EQ_ITENS.map((k) => [k, TX]))), info: LTX, remover: LTX });
          sc.acao = S({ texto: TX, responsavel_id: { type: "STRING", nullable: true }, prazo_data: { type: "STRING", nullable: true }, prazo_texto: TX, setor: TX, tema: TX });
        }
        try { r = await gemini(prompt, { ...(["mural", "acao", "show", "contato", "ficha"].includes(tipo) ? { forte: true } : { medio: true }), schema: S(sc, ["campos"]) }); } finally { IMGS = []; }
        const rc = (r && r.campos) || {};
        const C: Record<string, string> = {};
        for (const k of chaves) {
          let v = rc[k];
          if (v == null || typeof v === "object") v = C0[k];
          v = String(v).replace(/\r/g, "").replace(/[ \t]+\n/g, "\n").trim();
          // proteção: a IA não pode encolher demais um texto (seria perda de informação) nem esvaziar um campo cheio
          if (C0[k].trim() && !v) v = C0[k];
          if (C0[k].length > 40 && v.length < C0[k].length * 0.55) v = C0[k];
          C[k] = v.slice(0, 8000);
        }
        // números (telefone, valores) precisam continuar os mesmos
        const digs = (t: string) => (t.match(/\d{3,}/g) || []).map((x) => x.replace(/\D/g, ""));
        const todosAntes = chaves.map((k) => C0[k]).join(" ").replace(/[\s().-]/g, ""), todosDepois = chaves.map((k) => C[k]).join(" ").replace(/[\s().-]/g, "");
        for (const k of chaves) for (const d of digs(C[k])) if (d.length >= 4 && !todosAntes.includes(d)) { C[k] = C0[k]; break; }
        void todosDepois;
        const arr = (x: any, n: number) => (Array.isArray(x) ? x : []).map((t: any) => String(t || "").trim()).filter(Boolean).slice(0, n).map((t: string) => t.slice(0, 200));
        const mudou = chaves.some((k) => C[k].trim() !== C0[k].trim());
        const res: any = { campos: C, original: C0, notas: mudou ? arr(r && r.notas, 3) : [], avisos: arr(r && r.avisos, 2), mudou, modelo: ULT_MOD };
        if (tipo === "mural" && r && r.show && typeof r.show === "object") {
          const s = r.show, o: any = {};
          const hr = (t: any) => { const m = String(t || "").match(/^(\d{1,2})\s*[:hH]\s*(\d{2})?/); if (!m || +m[1] > 29 || +(m[2] || 0) > 59) return ""; return String(+m[1] % 24).padStart(2, "0") + ":" + (m[2] || "00"); };
          if (s.titulo && String(s.titulo).trim().length >= 2) o.titulo = String(s.titulo).trim().slice(0, 80);
          if (hr(s.inicio)) o.inicio = hr(s.inicio);
          if (hr(s.fim)) o.fim = hr(s.fim);
          for (const k of ["local", "hotel"]) if (s[k] && String(s[k]).trim().length >= 4) o[k] = String(s[k]).trim().slice(0, 200);
          const eq: any = {};
          for (const [k, v] of Object.entries(s.equipamentos || {})) {
            if (!EQ_ITENS.includes(k)) continue; const t = String(v || "").trim();
            if (/^sim$/i.test(t)) eq[k] = "SIM"; else if (/^n[ãa]o$/i.test(t)) eq[k] = "NÃO"; else if (k === "Mesa de som" && t.length >= 2 && !/^(null|-)$/i.test(t)) eq[k] = t.slice(0, 60);
          }
          if (Object.keys(eq).length) o.equipamentos = eq;
          const jaInfo = String((sh && sh.info) || "").toLowerCase();
          const inf = arr(s.info, 12).filter((l: string) => !jaInfo.includes(l.toLowerCase()));
          if (inf.length) o.info = inf;
          for (const k of ["inicio", "fim", "local", "hotel", "titulo"]) if (sh && o[k] && (String(sh[k] || "").trim().toLowerCase() === String(o[k]).toLowerCase() || ((k === "inicio" || k === "fim") && hr(sh[k]) === o[k]))) delete o[k];
          const infoL = String((sh && sh.info) || "").split("\n").map((x: string) => x.trim());
          const rem = arr(s.remover, 10).map((x: string) => x.replace(/⏎/g, "").trim()).filter((x: string) => infoL.includes(x));
          if (rem.length) o.remover = rem;
          if (Object.keys(o).length) res.show = o;
        }
        if (querAcao && r && r.acao && typeof r.acao === "object" && String(r.acao.texto || "").trim() && tipo === "mural") {
          const a = r.acao, rid = pessoas.some((x: any) => String(x.id) === String(a.responsavel_id)) ? a.responsavel_id : null;
          res.acao = { texto: String(a.texto).trim().slice(0, 300), responsavel_id: rid, responsavel: rid ? (pessoas.find((x: any) => String(x.id) === String(rid)) || {}).nome : "",
            prazo_data: /^\d{4}-\d{2}-\d{2}$/.test(String(a.prazo_data || "")) && String(a.prazo_data) >= hoje ? String(a.prazo_data) : null,
            prazo_texto: String(a.prazo_texto || "").slice(0, 120), setor: SETORES.includes(a.setor) ? a.setor : "Produção", tema: TEMAS.includes(a.tema) ? a.tema : "Show" };
          res.cria_acao = !!admin; // só o admin cria ações (regra do bzd-acoes)
        }
        if (tipo === "acao") {
          if ("responsavel_id" in C && C.responsavel_id && !pessoas.some((x: any) => String(x.id) === String(C.responsavel_id))) C.responsavel_id = C0.responsavel_id;
          if ("prazo_data" in C && C.prazo_data && !/^\d{4}-\d{2}-\d{2}$/.test(C.prazo_data)) C.prazo_data = C0.prazo_data;
          if ("setor" in C && C.setor && !SETORES.includes(C.setor)) C.setor = C0.setor;
          if ("tema" in C && C.tema && !TEMAS.includes(C.tema)) C.tema = C0.tema;
          res.pessoas = pessoas;
          res.mudou = chaves.some((k) => C[k].trim() !== C0[k].trim());
        }
        return out(res);
      }
      case "analisar": {
        GLOG.push("inicio " + (Date.now() - _REQ) + "ms");
        IMGS = (Array.isArray(b.imagens) ? b.imagens : []).filter((i: any) => i && typeof i.b64 === "string" && i.b64.length < 8000000).slice(0, 4).map((i: any) => ({ mime: String(i.mime || "image/jpeg"), b64: i.b64 }));
      let _tx = String(b.texto || "");
      if (IMGS.length) _tx = (_tx.trim() ? _tx + "\n\n" : "") + "[" + IMGS.length + " imagem(ns) anexada(s): leia com atenção todo o conteúdo das imagens (tabelas, listas de equipamentos, horários, contatos, riders) e trate como mensagem recebida sobre o show]";
        if (!_tx.trim()) return out({ erro: "Mensagem vazia" }, 400);
        const texto = _tx.length > 150000 ? _tx.slice(0, 5000) + "\n[...]\n" + _tx.slice(-145000) : _tx;
        const exportada = /\n/.test(texto) && (texto.match(/^\[?\d{1,2}\/\d{1,2}\/\d{2,4}[ ,]/gm) || []).length > 8;
        const _dm = _tx.slice(0, 400).match(/(\d{1,2})[-\/.](\d{1,2})(?:[-\/.](\d{2,4}))?/);
        const dica = _dm ? `O cabeçalho/nome da conversa indica a data ${_dm[0]} (dia-mês) — provavelmente a data de um show.` : "";
        const { data: shows } = await db.from("shows").select("id,data,inicio,fim,status,titulo,local,hotel,info,equip")
          .gte("data", hojeBR(exportada ? -3 : -7)).lte("data", hojeBR(150)).order("data");
        // casas/locais já usados pela banda: a IA reconhece mesmo com sigla ou erro de digitação (CCIB = CICB)
        const { data: _locs } = await db.from("shows").select("local").neq("status", "EXCLUIDO").not("local", "is", null).gte("data", hojeBR(-730)).limit(2000);
        const LOCAIS = [...new Set((_locs || []).map((x: any) => String(x.local || "").trim()).filter((x: string) => x.length >= 4))].slice(0, 160);
        const vivos = (shows || []).filter((s: any) => s.status !== "EXCLUIDO");
        const _ta = Date.now(); GLOG.push("shows " + (Date.now() - _REQ) + "ms");
        // contatos: nomes dos remetentes + palavras da mensagem
        const rem = [...new Set((texto.match(/^\[?\d{1,2}\/\d{1,2}\/\d{2,4}[^\n]*?(?:-|\])\s*([^:\n]{2,40}):/gm) || [])
          .map((l: string) => l.replace(/^.*?(?:-|\])\s*/, "").replace(/:$/, "")))].slice(0, 6);
        const palavras = [...new Set((rem.join(" ") + " " + texto.slice(-3000)).toLowerCase().match(/[a-zà-ú0-9]{4,}/g) || [])].slice(0, 40);
        let contatos: any[] = [];
        if (palavras.length) {
          const filtro = palavras.map((p) => `nome.ilike.%${p}%`).join(",");
          const { data } = await db.from("contatos").select("nome,funcao,empresa,cidade,datas,telefone").or(filtro).limit(25);
          contatos = data || [];
        }
        GLOG.push("contatos " + Math.round((Date.now() - _ta) / 1000) + "s");
        const _ds = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
        const lista = vivos.map((s: any) =>
          `- id=${s.id} | ${s.data} (${_ds[new Date(s.data + "T12:00:00Z").getUTCDay()]}) | início ${s.inicio || "?"} fim ${s.fim || "?"} | ${s.status || ""} | ${s.titulo} | local: ${s.local || "?"} | info: ${infoCompleto(s).slice(0, 700).replace(/\n/g, " ⏎ ")}`
        ).join("\n");
        const EQ_ITENS = EQ_NOMES_SIM_NAO;
        const prompt = `Escreva com linguagem de gênero neutra e inclusiva, que contemple mulheres (ex.: técnico(a), produtor(a), a equipe técnica, a produção). Você é o assistente de produção técnica da banda Benzadeus (Brasil). Hoje é ${hojeBR()}. ${dica}
A equipe compartilhou ${exportada ? "uma CONVERSA EXPORTADA do WhatsApp (várias mensagens, cada uma com data DD/MM/AAAA e remetente)" : "uma mensagem (geralmente do WhatsApp)"}.
TAREFA: descubra TODOS os shows da agenda de que a conversa trata e, para CADA show, extraia só o que importa para a produção técnica.
- IMPORTANTE: só interessam shows de ${hojeBR(-3)} em diante. IGNORE tudo o que for sobre shows que já aconteceram (datas anteriores), mesmo que a conversa tenha muita informação sobre eles; equipamento combinado para um show antigo NÃO vale para os próximos, a não ser que a conversa diga isso de novo para o show futuro.
- PRIORIDADE: o show que importa é o ÚLTIMO de que a conversa trata (o assunto das mensagens mais recentes, do fim da conversa). Devolva esse show como o primeiro (e normalmente único) item. Só inclua outro show futuro se as mensagens recentes também trouxerem informação técnica clara sobre ele. Não se preocupe com os shows antigos.
- Para achar o show use: data citada, cidade, casa/local, nome do contato ou do grupo (ex.: "Jaja Som 21-11" = show de 21/11), e a data das mensagens (a conversa costuma acontecer dias antes do show). Só escolha um show da AGENDA cuja data bata; se o show não estiver na AGENDA, show_id = null com data_show e titulo_sugerido (casa ou cidade/UF).
- Quando a mesma coisa for dita várias vezes, vale a ÚLTIMA versão (o combinado final).
- registro: linhas curtas, uma informação por linha, linguagem técnica correta (ex.: "Dm7" -> "Yamaha DM7", "Pá" -> "PA"). Nada de narrar a conversa, nada de "fulano disse", datas/horas de mensagem ou nomes de grupo. Priorize equipamentos (PA, mesas FOH/monitor, monitoração, microfones, backline, bateria/percussão, luz, LED, estrutura, energia, medidas do palco), depois horários (montagem, passagem, show), pendências técnicas. O endereço do local do show NÃO vai no registro: vai no campo "endereco" (é ele que abre o Waze). NÃO repita o que já está nas informações do show. NÃO coloque no registro os itens que forem para "equipamentos".
- equipamentos: preencha só o que a conversa deixar claro PARA ESSE show (nunca use o que foi dito sobre outro show). Leia todas as mensagens sobre esse show: cada item citado (ex.: "tem corpo de bateria e ferragens" = Corpo de bateria SIM e Ferragens de bateria SIM; "não tem side fill" = Side fill NÃO). "Mesa de som" = modelo(s) da mesa que o contratante fornece (ex.: "Yamaha CL5", "Midas M32"; vários separados por vírgula); se fornece mas não diz o modelo use "SIM"; se a conversa diz que não tem mesa, "NÃO". Para os itens ${EQ_ITENS.join(", ")} use "SIM" (o contratante fornece/tem) ou "NÃO" (a conversa diz que não tem / a banda leva). Item que a conversa NÃO cita para esse show: deixe "" (vazio) — nunca chute NÃO.
- contato: "Nome (função/empresa) – telefone" de quem resolve a parte técnica (telefone da conversa ou da lista de contatos), ou vazio.
- MENSAGEM CURTA OU ANOTAÇÃO (ex.: "CCIB local / Sabin", "Evolve 21h30 Porto Real"): é a própria equipe anotando. Descubra de qual show se fala (nome do evento, contratante ou casa) e ponha cada pedaço no campo certo: lugar vai em "endereco", horário em "inicio"/"fim", nome do evento em "nome_evento". Nada disso vai para o registro.
- PROGRAMAÇÃO COM VÁRIOS SHOWS (ex.: a semana inteira): devolva UM item para CADA show citado, com o horário de cada um, mesmo que não tenha informação técnica.
- inicio / fim: horário do SHOW (não da passagem nem da montagem) no formato HH:MM 24h ("21h30" = "21:30", "15h15 às 17h" = início "15:15", fim "17:00"). Show que começa depois da meia-noite (ex.: "00h30 de sábado para domingo", "madrugada de sábado") pertence à NOITE anterior: data_show é o dia da noite (sábado) e inicio "00:30". Só preencha se a mensagem disser; senão vazio.
- endereco: o LOCAL do show como deve ir para o Waze. Reconheça a casa mesmo com sigla, apelido ou erro de digitação comparando com os LOCAIS JÁ USADOS (ex.: "CCIB" = "CICB – Centro Internacional de Convenções do Brasil"; "Porto Real" = "Porto Real Beira Lago"): se bater com um deles, devolva esse local exatamente como está na lista. Se for um lugar conhecido que não está na lista, devolva o nome oficial completo e a cidade/UF (ex.: "Clube Naval, Brasília/DF"). NUNCA invente rua ou número.
- remover: linhas que JÁ ESTÃO nas informações (info) do show e ficaram ERRADAS ou VELHAS por causa desta mensagem (ex.: "Horário: 17h (...)" quando o show passou a ser 15h15–17h; uma anotação solta como "CCIB local" que agora virou o campo local). Copie cada linha EXATAMENTE como está na info (o ⏎ separa as linhas). Nunca remova informação que continua valendo. Se nada, [].
- Se a mensagem trocar um show por outro (ex.: "Amsterdam no lugar do Apice"), o item vai para o show que está na agenda nessa data e horário, com nome_evento do novo.

LOCAIS JÁ USADOS PELA BANDA:
${LOCAIS.join(" | ") || "(nenhum)"}

AGENDA:
${lista}

CONTATOS QUE PODEM SER O REMETENTE:
${contatos.map((c) => `- ${c.nome} | ${c.funcao} | ${c.empresa} | ${c.cidade} | ${c.datas} | ${c.telefone || ""}`).join("\n") || "(nenhum)"}

${exportada ? "CONVERSA" : "MENSAGEM"}:
${texto}

Responda só JSON: {"itens":[{"show_id":"id da agenda ou null","data_show":"AAAA-MM-DD","titulo_sugerido":"casa ou cidade/UF, ou vazio","nome_evento":"nome do evento/festa SE a conversa disser explicitamente (ex.: 'Nome do evento: Confraternização', 'Evento: Casamento Ana e Leo'); nunca o nome da casa nem a cidade; senão vazio","endereco":"local do show para o Waze (ver regra), ou vazio","inicio":"HH:MM ou vazio","fim":"HH:MM ou vazio","remover":["linha exata da info que ficou velha"],"confianca":"alta|media|baixa","motivo":"por que é esse show, 1 frase","registro":"linhas de texto","equipamentos":{"Mesa de som":"","Multicabo":"SIM|NÃO"},"contato":""}],"pergunta":"se faltar algo para decidir, a pergunta; senão vazio"}`;
        const _tg = Date.now();
        const r: any = await gemini(prompt, { forte: true });
        GLOG.push("gemini total " + Math.round((Date.now() - _tg) / 1000) + "s");
        const _arr = Array.isArray(r) ? r : (r.itens || r.items || r.shows || r.resultado || null);
        let itens: any[] = Array.isArray(_arr) ? _arr : (r.show_id || r.registro ? [r] : []);
        itens = itens.map((it: any) => {
          let show = vivos.find((s: any) => s.id === it.show_id) || null;
          if (show && it.data_show && /^\d{4}-\d{2}-\d{2}$/.test(it.data_show) && show.data !== it.data_show) {
            it.motivo = `A conversa é do show de ${it.data_show.split("-").reverse().join("/")}, que não está na agenda. ` + (it.motivo || "");
            show = null; it.show_id = null; it.confianca = "baixa";
          }
          if (!show && /^\d{4}-\d{2}-\d{2}$/.test(it.data_show || "")) { const mesmos = vivos.filter((s: any) => s.data === it.data_show); if (mesmos.length === 1) { show = mesmos[0]; it.show_id = show.id; } }
          if (!show) it.show_id = null; else it.data_show = show.data;
          const eq: any = { ...(it.equipamentos || {}) };
          // se a IA escreveu o item só no texto, marca também o botão
          const regL = String(it.registro || "").toLowerCase().split("\n");
          const RX = EQ_LE_IA;
          const NEG = /\b(n[\u00e3a]o|sem|nenhum|banda leva|levamos|levar|falta|faltam)\b/;
          for (const n of EQ_ITENS) {
            if (String(eq[n] || "").trim()) continue;
            const l = regL.find((x) => RX[n] && RX[n].test(x) && !/^contato/.test(x) && (n !== "Corpo de bateria" || /corpo/.test(x) || !/ferrag|banco|banqueta|tapete|prato/.test(x)));
            if (l) eq[n] = NEG.test(l) ? "N\u00c3O" : "SIM";
          }
          if (!String(eq["Mesa de som"] || "").trim()) {
            const lm = String(it.registro || "").split("\n").find((x) => /mesa|console|foh/i.test(x) && /(cl ?5|ql ?[15]|pm5d|m7cl|ls ?9|x ?32|m ?32|sq-? ?[567]|dlive|digico|sd ?\d|sc ?48|venue|vi ?\d|dm ?7|tf ?\d|rivage)/i.test(x));
            if (lm) eq["Mesa de som"] = lm.replace(/^[^:]*:\s*/, "").replace(/^[-•*]\s*/, "").slice(0, 60);
          }
          const linhas: string[] = [];
          const ms = String(eq["Mesa de som"] || "").trim();
          if (/^sim$/i.test(ms)) linhas.push("Mesa de som: SIM"); else if (/^n[ãa]o$/i.test(ms)) { if (/mesa|console|foh/.test(texto.toLowerCase())) linhas.push("Mesa de som: NÃO"); } else if (ms && !/^(null|-)$/i.test(ms)) linhas.push("Mesa de som: " + ms);
          const _low = texto.toLowerCase();
          const CHAVE: Record<string, RegExp> = { "Multicabo": /multi ?cabo|multivia|snake|medusa/, "Monitores": /monitor/, "Side fill": /side/, "Corpo de bateria": /bateria|batera/, "Ferragens de bateria": /ferrag/, "Banco de bateria": /banco|banqueta/, "Tapete para bateria": /tapete/, "Kit de percussão": /percuss/, "Estantes de percussão": /estante|pedestal/, "Praticáveis": /pratic/, "Luz": /\bluz|ilumina/, "Camarim": /camarim/ };
          for (const n of EQ_ITENS) {
            if (CHAVE[n] && !CHAVE[n].test(_low)) continue;
            const v = String(eq[n] || "").trim().toUpperCase();
            if (v === "SIM") linhas.push(n + ": SIM"); else if (v === "NÃO" || v === "NAO") linhas.push(n + ": NÃO");
          }
          const partes: string[] = [];
          if (linhas.length) partes.push("Equipamentos do contratante:\n" + linhas.join("\n"));
          if (String(it.registro || "").trim()) partes.push(String(it.registro).trim());
          if (String(it.contato || "").trim() && !String(it.registro || "").includes(String(it.contato).trim())) partes.push("Contato: " + String(it.contato).trim().replace(/^contato:\s*/i, ""));
          it.registro = partes.join("\n\n");
          it.n_equip = linhas.length;
          it.nome_evento = String(it.nome_evento || "").replace(/\s+/g, " ").trim().replace(/^(null|-|vazio|a definir)$/i, "").slice(0, 80);
          const hhmm = (t: any) => { const m = String(t || "").trim().match(/^(\d{1,2})\s*[:hH]\s*(\d{2})?\s*(?:h|min)?$/); if (!m || +m[1] > 29 || +(m[2] || 0) > 59) return ""; return String(+m[1] % 24).padStart(2, "0") + ":" + (m[2] || "00"); };
          it.inicio = hhmm(it.inicio); it.fim = hhmm(it.fim);
          it.endereco = String(it.endereco || "").replace(/\s+/g, " ").trim().replace(/^(null|-|vazio)$/i, "").slice(0, 200);
          // só remove linha que existe mesmo na info do show
          const infoL = String((show && show.info) || "").split("\n").map((x: string) => x.trim());
          it.remover = (Array.isArray(it.remover) ? it.remover : []).map((x: any) => String(x || "").replace(/⏎/g, "").trim()).filter((x: string) => x && infoL.includes(x)).slice(0, 12);
          if (show) {
            if (it.inicio && hhmm(show.inicio) === it.inicio) it.inicio = "";
            if (it.fim && hhmm(show.fim) === it.fim) it.fim = "";
            if (it.endereco && String(show.local || "").trim().toLowerCase() === it.endereco.toLowerCase()) it.endereco = "";
            it.atual = { inicio: show.inicio || "", fim: show.fim || "", local: show.local || "", titulo: show.titulo || "" };
          }
          return it;
        }).filter((it: any) => (it.registro || it.show_id || it.data_show || it.inicio || it.endereco) && !(/^\d{4}-\d{2}-\d{2}$/.test(it.data_show || "") && it.data_show < hojeBR(-3)));
        const p0 = itens[0] || {};
        const _ti = Date.now();
        const { data: ent } = await db.from("entradas").insert({ autor: eu.nome, texto: texto.slice(0, 200000), show_id: p0.show_id || null, resumo: itens.map((i: any) => i.registro).join("\n---\n") }).select("id").single();
        GLOG.push("gravar " + (Date.now() - _ti) + "ms");
        return out({ ...p0, itens, modelo: ULT_MOD || MODELO_FORTE, tentativas: GLOG.splice(0), chaves: Object.keys(r || {}).slice(0, 8), pergunta: (r && r.pergunta) || p0.pergunta || "", entrada_id: ent?.id, opcoes: vivos.map((s: any) => ({ id: s.id, data: s.data, titulo: s.titulo })) });
      }

      
case "limpar_info": {
        if (!admin) return out({ erro: "Só admin" }, 403);
        const { data: s } = await db.from("shows").select("id,titulo,data,local,info,equip").eq("id", b.show_id).maybeSingle();
        if (!s) return out({ erro: "Show não encontrado" }, 404);
        const antigo = String(s.info || "").trim();
        if (!antigo) return out({ ok: true, vazio: true, info: "" });
        const prompt = `Escreva com linguagem de gênero neutra e inclusiva, que contemple mulheres (ex.: técnico(a), produtor(a), a equipe técnica, a produção). Você organiza as informações técnicas de um show da banda Benzadeus (Brasil). Show: ${s.data} · ${s.titulo} · ${s.local || ""}.
Reescreva o TEXTO abaixo deixando SÓ as informações, em linhas curtas (uma informação por linha), sem narrar conversas.
REMOVA: quem falou/mandou/confirmou, "conversa com", "sobre o show de", marcações tipo "[25/11 13:09 · Nome]", "(Lançado pelo Claude…)", nomes de grupos de WhatsApp, datas/horas de mensagens, histórico de quando algo foi combinado ou enviado, linhas "Status:" e "Cidade:", e tudo que estiver repetido.
MANTENHA, sem inventar nada: todos os EQUIPAMENTOS (PA, mesas FOH e monitor, monitoração, microfones, RF, multicabo, backline, bateria/percussão, luz, LED, estrutura, energia, medidas do palco) — eles vêm primeiro —, depois local/endereço se houver, horários (montagem, passagem, show), hotel/transporte e pendências técnicas. No fim, os contatos, um por linha: "Contato: Nome (função/empresa) – telefone" (mantenha os telefones exatamente como estão; sem links wa.me). TODA pessoa ou empresa citada como fornecedor, técnico ou produção (ex. "alinhamento com Makarrão (GH&R Som)", "conversa com Frederico Olivieri (Sogni)", um nome solto numa linha) vira uma linha de Contato, mesmo sem telefone — nunca descarte um contato.
Corrija só a grafia de nomes técnicos (ex. "Dm7" -> "Yamaha DM7"), mas NUNCA acrescente marca, modelo ou detalhe que não esteja escrito no texto (ex. "Wing" continua "Wing"). Se nada útil sobrar, devolva o texto vazio.

TEXTO:
${antigo}

Responda só JSON: {"info": "texto limpo com quebras de linha"}`;
        const r = await gemini(prompt);
        const limpo = String((r && r.info) || "").trim();
        if (b.aplicar) {
          if (!limpo) return out({ erro: "A IA não devolveu texto" }, 500);
          await db.from("entradas").insert({ autor: "backup limpeza", texto: antigo, show_id: s.id, resumo: "info antes da limpeza", aplicado: false });
          const r = await gravarShow(s.id, { info: limpo }, eu.nome, { antes: { info: s.info }, hist: [{ campo: "limpeza", para: "texto organizado pela IA" }] });
          if (r.erro) return out(r, 404);
        }
        return out({ ok: true, info: limpo, antes: antigo.length });
      }

      // Pasta do show: fotos, PDFs e documentos no Storage privado (bzd-pastas) e links do Google Drive.
      // Arquivo "restrito" (contrato, nota) só aparece para quem edita shows.
      case "pasta_listar": {
        if (!b.show_id) return out({ erro: "Falta o show" }, 400);
        const edita = admin || (P.agenda || 0) >= 2;
        let qb = db.from("show_arquivos").select("id,show_id,nome,tipo,tamanho,caminho,link,restrito,autor,criado_em").eq("show_id", String(b.show_id)).order("criado_em", { ascending: false }).limit(200);
        if (!edita) qb = qb.eq("restrito", false);
        const { data, error } = await qb;
        if (error) throw error;
        const itens: any[] = data || [];
        const paths = itens.filter((x: any) => x.caminho).map((x: any) => x.caminho);
        if (paths.length) {
          const { data: su } = await db.storage.from("bzd-pastas").createSignedUrls(paths, 6 * 3600);
          const mp: Record<string, string> = {};
          (su || []).forEach((x: any) => { if (x.signedUrl && x.path) mp[x.path] = x.signedUrl; });
          itens.forEach((x: any) => { if (x.caminho) x.url = mp[x.caminho] || null; });
        }
        const r: any = { itens: itens.map((x: any) => ({ ...x, caminho: undefined, apaga: admin || (P.agenda || 0) >= 3 || x.autor === eu.nome })), edita };
        if (admin) {
          const { data: tt } = await db.from("show_arquivos").select("tamanho");
          r.uso = { bytes: (tt || []).reduce((a: number, x: any) => a + (Number(x.tamanho) || 0), 0), limite: PASTA_LIMITE };
        }
        return out(r);
      }
      case "pasta_upload_url": {
        if (!b.show_id) return out({ erro: "Falta o show" }, 400);
        const tipo = String(b.tipo || "").toLowerCase(), tam = Number(b.tamanho) || 0;
        if (!PASTA_TIPOS.test(tipo)) return out({ erro: "Esse tipo de arquivo não entra na pasta. Vídeo e arquivo grande: cole o link do Google Drive." }, 400);
        if (tam <= 0 || tam > 50 * 1024 * 1024) return out({ erro: "Arquivo acima de 50 MB. Suba no Google Drive e cole o link." }, 400);
        const { data: tt } = await db.from("show_arquivos").select("tamanho");
        const usado = (tt || []).reduce((a: number, x: any) => a + (Number(x.tamanho) || 0), 0);
        if (usado + tam > PASTA_LIMITE * 0.95) return out({ erro: "O espaço da pasta está quase cheio. Use um link do Google Drive." }, 400);
        const ext = (String(b.nome || "").match(/\.([a-z0-9]{1,5})$/i) || [, "bin"])[1].toLowerCase();
        const path = String(b.show_id).replace(/[^a-zA-Z0-9_-]/g, "_") + "/" + Date.now() + "-" + Math.random().toString(36).slice(2, 8) + "." + ext;
        const { data, error } = await db.storage.from("bzd-pastas").createSignedUploadUrl(path);
        if (error) throw error;
        return out({ path, signedUrl: data.signedUrl });
      }
      case "pasta_salvar": {
        if (!b.show_id || !b.caminho) return out({ erro: "Falta o arquivo" }, 400);
        const pre = String(b.show_id).replace(/[^a-zA-Z0-9_-]/g, "_") + "/";
        const cam = String(b.caminho);
        if (!cam.startsWith(pre) || cam.includes("..")) return out({ erro: "Arquivo inválido" }, 400);
        const nomeArq = cam.slice(pre.length);
        const { data: ls } = await db.storage.from("bzd-pastas").list(pre.slice(0, -1), { search: nomeArq, limit: 5 });
        const obj = (ls || []).find((o: any) => o.name === nomeArq);
        if (!obj) return out({ erro: "O arquivo não chegou. Tente de novo." }, 400);
        const tam = Number(obj.metadata?.size) || 0;
        if (tam > 50 * 1024 * 1024) { await db.storage.from("bzd-pastas").remove([cam]); return out({ erro: "Arquivo acima de 50 MB" }, 400); }
        const nome = String(b.nome || nomeArq).trim().slice(0, 140) || nomeArq;
        const { data, error } = await db.from("show_arquivos").insert({ show_id: String(b.show_id), nome, tipo: String(obj.metadata?.mimetype || b.tipo || "").slice(0, 100), tamanho: tam, caminho: cam, restrito: !!b.restrito, autor: eu.nome }).select("id").single();
        if (error) throw error;
        if (!b.restrito) await hGravar(String(b.show_id), eu.nome, [{ campo: "pasta", para: nome }]);
        return out({ ok: true, id: data.id });
      }
      case "pasta_link": {
        if (!b.show_id) return out({ erro: "Falta o show" }, 400);
        let u: URL;
        try { u = new URL(String(b.url || "").trim()); } catch (_) { return out({ erro: "Cole um link que comece com https://" }, 400); }
        if (u.protocol !== "https:") return out({ erro: "Cole um link que comece com https://" }, 400);
        const nome = String(b.nome || "").trim().slice(0, 140) || (/drive\.google\.com|docs\.google\.com/.test(u.hostname) ? "Arquivo no Google Drive" : u.hostname);
        const { data, error } = await db.from("show_arquivos").insert({ show_id: String(b.show_id), nome, tipo: "link", tamanho: 0, link: u.toString().slice(0, 2000), restrito: !!b.restrito, autor: eu.nome }).select("id").single();
        if (error) throw error;
        if (!b.restrito) await hGravar(String(b.show_id), eu.nome, [{ campo: "pasta", para: nome }]);
        return out({ ok: true, id: data.id });
      }
      case "pasta_excluir": {
        const { data: a } = await db.from("show_arquivos").select("*").eq("id", Number(b.id)).maybeSingle();
        if (!a) return out({ erro: "Arquivo não encontrado" }, 404);
        if (!admin && (P.agenda || 0) < 3 && a.autor !== eu.nome) return out({ erro: "Só quem adicionou ou o admin pode apagar" }, 403);
        await lixo("pasta", a.nome || "Arquivo", a.show_id, a, a.caminho ? [{ b: "bzd-pastas", p: a.caminho }] : [], eu.nome);
        const { error } = await db.from("show_arquivos").delete().eq("id", a.id);
        if (error) throw error;
        return out({ ok: true });
      }

      case "show_hist": {
        if (!b.show_id) return out({ erro: "Falta o show" }, 400);
        const { data, error } = await db.from("show_hist").select("id,quem,quando,campo,de,para").eq("show_id", String(b.show_id)).order("quando", { ascending: false }).limit(80);
        if (error) throw error;
        return out({ itens: data || [] });
      }

      case "voos_ler": {
        const arqs = (Array.isArray(b.arquivos) ? b.arquivos : []).filter((i: any) => i && typeof i.b64 === "string" && CARTAO_TIPOS.test(String(i.mime || ""))).slice(0, 8);
        if (arqs.reduce((a: number, i: any) => a + i.b64.length, 0) > 18e6) return out({ erro: "Os arquivos juntos passaram do limite. Mande em duas vezes." }, 400);
        const texto = String(b.texto || "").slice(0, 60000);
        if (!arqs.length && !texto.trim()) return out({ erro: "Mande a passagem, a mensagem da viagem ou os cartões de embarque." }, 400);
        const MEIOS = ["aviao", "onibus", "van"];
        const meioPedido = MEIOS.includes(String(b.meio)) ? String(b.meio) : "aviao";
        const pags = await Promise.all(arqs.map(async (a: any) => {
          if (a.mime !== "application/pdf") return 1;
          try { return (await PDFDocument.load(b64bytes(a.b64), { ignoreEncryption: true })).getPageCount(); } catch (_) { return 1; }
        }));
        IMGS = arqs.map((a: any) => ({ mime: String(a.mime), b64: a.b64 }));
        const [{ data: eq }, { data: shs }, { data: nomes }] = await Promise.all([
          db.from("equipe").select("id,nome").eq("ativo", true).order("nome"),
          db.from("shows").select("id,data,titulo,local,status").gte("data", hojeBR(-2)).lte("data", hojeBR(200)).order("data"),
          db.from("voo_nomes").select("chave,pessoa_id"),
        ]);
        const equipe = (eq || []).filter((e: any) => !/^sync\b/i.test(e.nome || ""));
        const vivos = (shs || []).filter((x: any) => x.status !== "EXCLUIDO");
        const prompt = `Você lê passagens e mensagens de viagem (avião, ônibus ou van) e cartões de embarque para a produção da banda Benzadeus (Brasil). Hoje é ${hojeBR()}. Quem mandou disse que a viagem é de ${meioPedido === "aviao" ? "avião" : meioPedido === "onibus" ? "ônibus" : "van"}; use outro meio só se o documento mostrar claramente.
${arqs.map((a: any, i: number) => `Arquivo ${i + 1}: ${a.mime === "application/pdf" ? "PDF com " + pags[i] + " página(s)" : "imagem"}${a.nome ? " (" + String(a.nome).slice(0, 80) + ")" : ""}`).join("\n") || "Sem arquivos."}
${texto.trim() ? "TEXTO COLADO (e-mail ou mensagem):\n" + texto : ""}

TAREFA:
1. voos: cada trecho da viagem (um por número e data; ônibus e van podem não ter número, então use "" e ponha a empresa ou o motorista em cia), com o meio ("aviao", "onibus" ou "van") e todos os passageiros desse trecho, como estão impressos. Inclua também os voos que aparecem só nos cartões de embarque.
2. cartoes: só de avião, e só documentos que são CARTÃO DE EMBARQUE (boarding pass, tem código de barras ou QR e nome de um passageiro). E-ticket, recibo ou confirmação de reserva NÃO é cartão. Um item por cartão: arquivo (1, 2…), página do PDF onde está (1 para imagem), passageiro, voo, data, partida e assento.
3. show_id: o show da AGENDA para o qual é a viagem (o voo de ida costuma ser no dia do show ou 1 a 2 dias antes; o de volta, no dia seguinte). Se não der para saber, null.
Horários em HH:MM no horário local impresso. Origem e destino em código IATA (ex.: BSB, GRU) quando houver, senão a cidade ou o lugar de saída (ex.: hotel).

AGENDA:
${vivos.map((x: any) => `- id=${x.id} | ${x.data} | ${x.titulo} | ${x.local || ""}`).join("\n") || "(vazia)"}

Responda só JSON: {"voos":[{"meio":"aviao","cia":"","numero":"ex.: G3 1234 ou vazio","origem":"","destino":"","data":"AAAA-MM-DD","partida":"HH:MM","chegada":"HH:MM","localizador":"","passageiros":["NOME COMO IMPRESSO"]}],"cartoes":[{"arquivo":1,"pagina":1,"passageiro":"","numero":"","origem":"","destino":"","data":"AAAA-MM-DD","partida":"HH:MM","assento":""}],"show_id":null}`;
        const r: any = await gemini(prompt);
        const NOM: Record<string, number> = Object.fromEntries((nomes || []).map((n: any) => [n.chave, n.pessoa_id]));
        const toks = (t: string) => nomeKey(t).replace(/\(.*?\)/g, " ").split(/[^a-z0-9]+/).filter((w) => w.length >= 4);
        const EQT = equipe.map((e: any) => ({ id: e.id, t: new Set(toks(e.nome)) }));
        const acha = (p: string) => {
          const k = nomeKey(p);
          if (NOM[k] && equipe.some((e: any) => e.id === NOM[k])) return { id: NOM[k], certeza: "aprendido" };
          const tp = toks(p), hits = EQT.filter((e) => tp.some((w) => e.t.has(w)));
          return hits.length === 1 ? { id: hits[0].id, certeza: "nome" } : { id: null, certeza: "" };
        };
        const dOk = (d: any) => /^\d{4}-\d{2}-\d{2}$/.test(String(d || "")) ? String(d) : "";
        const voos = (Array.isArray(r?.voos) ? r.voos : []).map((v: any) => ({
          meio: MEIOS.includes(String(v.meio)) ? String(v.meio) : meioPedido, cia: String(v.cia || "").slice(0, 40), numero: vooNum(v.numero), origem: String(v.origem || "").slice(0, 40), destino: String(v.destino || "").slice(0, 40),
          data: dOk(v.data), partida: hhmm(v.partida), chegada: hhmm(v.chegada), localizador: String(v.localizador || "").slice(0, 20),
          passageiros: (Array.isArray(v.passageiros) ? v.passageiros : []).map((p: any) => String(p || "").trim().slice(0, 80)).filter(Boolean).slice(0, 30),
        })).filter((v: any) => v.data && (v.numero || v.meio !== "aviao")).map((v: any) => ({ ...v, passageiros: v.passageiros.map((p: string) => ({ nome: p, pessoa_id: acha(p).id })) }));
        // guarda os arquivos que têm cartão, por até 1 dia, até alguém confirmar
        const tmpDe: Record<number, string> = {};
        const cartoes: any[] = [];
        for (const c of (Array.isArray(r?.cartoes) ? r.cartoes : []).slice(0, 40)) {
          const ai = Number(c.arquivo) - 1;
          if (!(ai >= 0 && ai < arqs.length)) continue;
          if (!tmpDe[ai]) {
            const a = arqs[ai], ext = a.mime === "application/pdf" ? "pdf" : a.mime.split("/")[1];
            const cam = "tmp/" + Date.now() + "-" + Math.random().toString(36).slice(2, 8) + "-" + ai + "." + ext;
            const { error } = await db.storage.from("bzd-cartoes").upload(cam, b64bytes(a.b64), { contentType: a.mime });
            if (error) continue;
            tmpDe[ai] = cam;
          }
          const m = acha(String(c.passageiro || ""));
          cartoes.push({ tmp: tmpDe[ai], arquivo: ai + 1, pagina: Math.min(Math.max(1, Number(c.pagina) || 1), pags[ai]), passageiro: String(c.passageiro || "").slice(0, 80), numero: vooNum(c.numero), origem: String(c.origem || "").slice(0, 40), destino: String(c.destino || "").slice(0, 40), data: dOk(c.data), partida: hhmm(c.partida), assento: String(c.assento || "").slice(0, 8), pessoa_id: m.id, certeza: m.certeza });
        }
        const sid = vivos.some((x: any) => x.id === r?.show_id) ? r.show_id : null;
        return out({ voos, cartoes, show_id: sid, equipe, shows: vivos.map((x: any) => ({ id: x.id, data: x.data, titulo: x.titulo })) });
      }

      case "voos_salvar": {
        const show_id = b.show_id ? String(b.show_id) : null;
        const { data: eq } = await db.from("equipe").select("id,nome").eq("ativo", true);
        const EQ: Record<number, string> = Object.fromEntries((eq || []).map((e: any) => [e.id, e.nome]));
        const dOk = (d: any) => /^\d{4}-\d{2}-\d{2}$/.test(String(d || "")) ? String(d) : "";
        const salvos: any[] = [];
        const guarda = async (v: any) => {
          const numero = vooNum(v.numero), data = dOk(v.data);
          const meio = ["aviao", "onibus", "van"].includes(String(v.meio)) ? String(v.meio) : "aviao";
          if (!data || (!numero && meio === "aviao")) return null;
          const pessoas = [...new Set((Array.isArray(v.pessoas) ? v.pessoas : []).map(Number))].filter((id: any) => EQ[id]).map((id: any) => ({ id, nome: EQ[id] }));
          let ja: any = numero ? salvos.find((x) => x.numero === numero && x.data === data) : null;
          if (!ja && numero) { const { data: ex } = await db.from("voos").select("*").eq("numero", numero).eq("data", data).limit(1); ja = (ex || [])[0] || null; }
          if (ja) {
            const ps = [...(ja.pessoas || [])]; for (const p of pessoas) if (!ps.some((q: any) => q.id === p.id)) ps.push(p);
            const upd: any = { pessoas: ps };
            for (const k of ["cia", "origem", "destino", "partida", "chegada", "localizador"]) if (!ja[k] && v[k]) upd[k] = String(v[k]).slice(0, 40);
            if (!ja.show_id && show_id) upd.show_id = show_id;
            const { data: up, error } = await db.from("voos").update(upd).eq("id", ja.id).select("*").single();
            if (error) throw error;
            const i = salvos.findIndex((x) => x.id === up.id); if (i >= 0) salvos[i] = up; else salvos.push(up);
            return up;
          }
          const { data: novo, error } = await db.from("voos").insert({ show_id, meio, numero, data, cia: String(v.cia || "").slice(0, 40), origem: String(v.origem || "").slice(0, 40), destino: String(v.destino || "").slice(0, 40), partida: hhmm(v.partida), chegada: hhmm(v.chegada), localizador: String(v.localizador || "").slice(0, 20), pessoas, criado_por: eu.nome }).select("*").single();
          if (error) throw error;
          salvos.push(novo);
          return novo;
        };
        const aprende = async (nome: any, pid: any) => { const ch = nomeKey(nome); if (ch && EQ[Number(pid)]) await db.from("voo_nomes").upsert({ chave: ch, pessoa_id: Number(pid), atualizado_em: new Date().toISOString() }); };
        for (const v of (Array.isArray(b.voos) ? b.voos : []).slice(0, 12)) {
          const ps = (Array.isArray(v.passageiros) ? v.passageiros : []).filter((p: any) => p && EQ[Number(p.pessoa_id)]);
          for (const p of ps) await aprende(p.nome, p.pessoa_id);
          await guarda({ ...v, pessoas: ps.map((p: any) => Number(p.pessoa_id)) });
        }
        let nc = 0;
        const usados = new Set<string>();
        for (const c of (Array.isArray(b.cartoes) ? b.cartoes : []).slice(0, 40)) {
          const pid = Number(c.pessoa_id), tmp = String(c.tmp || "");
          if (!EQ[pid] || !/^tmp\/[\w.-]+$/.test(tmp)) continue;
          usados.add(tmp);
          const voo = await guarda({ ...c, pessoas: [pid] });
          const data = dOk(c.data) || voo?.data;
          if (!data) continue;
          const { data: blob, error: e1 } = await db.storage.from("bzd-cartoes").download(tmp);
          if (e1 || !blob) continue;
          let bytes: Uint8Array = new Uint8Array(await blob.arrayBuffer());
          let tipo = tmp.endsWith(".pdf") ? "application/pdf" : (blob.type || "image/jpeg");
          if (tipo === "application/pdf") {
            try {
              const src = await PDFDocument.load(bytes, { ignoreEncryption: true }), n = src.getPageCount();
              if (n > 1) { const pg = Math.min(Math.max(1, Number(c.pagina) || 1), n) - 1; const nv = await PDFDocument.create(); const [cp] = await nv.copyPages(src, [pg]); nv.addPage(cp); bytes = await nv.save(); }
            } catch (_) { /* PDF que não abre: guarda inteiro */ }
          }
          const ext = tipo === "application/pdf" ? "pdf" : (tipo.split("/")[1] || "jpg");
          const cam = `c/${pid}/${data}-${vooNum(c.numero) || "voo"}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
          const { error: e2 } = await db.storage.from("bzd-cartoes").upload(cam, bytes, { contentType: tipo });
          if (e2) continue;
          await db.from("cartoes").insert({ voo_id: voo?.id || null, show_id: voo?.show_id || show_id, pessoa_id: pid, pessoa_nome: EQ[pid], numero: vooNum(c.numero) || voo?.numero || "", origem: String(c.origem || voo?.origem || "").slice(0, 40), destino: String(c.destino || voo?.destino || "").slice(0, 40), data, partida: hhmm(c.partida) || voo?.partida || "", assento: String(c.assento || "").slice(0, 8), caminho: cam, tipo, criado_por: eu.nome });
          nc++;
          await aprende(c.passageiro, pid);
        }
        if (usados.size) await db.storage.from("bzd-cartoes").remove([...usados]);
        const hs = show_id || salvos.find((v) => v.show_id)?.show_id;
        if (hs) await hGravar(hs, eu.nome, salvos.map((v) => ({ campo: "voo", para: `${v.numero || ({ onibus: "ônibus", van: "van" } as any)[v.meio] || "viagem"} ${v.origem || ""}→${v.destino || ""} ${String(v.data).split("-").reverse().slice(0, 2).join("/")} ${v.partida || ""} · ${(v.pessoas || []).length} pessoa(s)` })).concat(nc ? [{ campo: "cartoes", para: String(nc) }] : []));
        return out({ ok: true, voos: salvos.length, cartoes: nc });
      }

      case "voo_excluir": {
        const { data: v } = await db.from("voos").select("*").eq("id", Number(b.id)).maybeSingle();
        if (!v) return out({ erro: "Viagem não encontrada" }, 404);
        const { data: cs } = await db.from("cartoes").select("id,caminho").eq("voo_id", v.id);
        const cams = (cs || []).map((c: any) => c.caminho).filter(Boolean);
        if (cams.length) await db.storage.from("bzd-cartoes").remove(cams);
        if ((cs || []).length) await db.from("cartoes").delete().eq("voo_id", v.id);
        await lixo("viagem", [({ aviao: "Avião", onibus: "Ônibus", van: "Van" } as any)[v.meio] || "Viagem", v.cia, v.numero, (v.origem || "") + " → " + (v.destino || "")].filter(Boolean).join(" · "), v.show_id, v, [], eu.nome);
        const { error } = await db.from("voos").delete().eq("id", v.id);
        if (error) throw error;
        if (v.show_id) await hGravar(v.show_id, eu.nome, [{ campo: "voo_excluido", de: `${v.numero || ({ onibus: "ônibus", van: "van" } as any)[v.meio] || "viagem"} ${v.origem || ""}→${v.destino || ""}` }]);
        return out({ ok: true });
      }

      case "cartoes_meus":
      case "cartoes_todos": {
        let qb = db.from("cartoes").select("id,voo_id,show_id,pessoa_id,pessoa_nome,numero,origem,destino,data,partida,assento,caminho,tipo").order("data").order("partida");
        if (b.acao === "cartoes_meus") qb = qb.eq("pessoa_id", eu.id).gte("data", hojeBR(-1));
        else {
          // todos os cartões de um voo ou show: só o admin, e só quando pede
          if (!admin) return out({ erro: "Só o admin vê os cartões das outras pessoas" }, 403);
          if (b.voo_id) qb = qb.eq("voo_id", Number(b.voo_id)); else if (b.show_id) qb = qb.eq("show_id", String(b.show_id)); else return out({ erro: "Falta o voo" }, 400);
        }
        const { data, error } = await qb.limit(60);
        if (error) throw error;
        const itens: any[] = data || [];
        if (itens.length) {
          const { data: su } = await db.storage.from("bzd-cartoes").createSignedUrls(itens.map((c) => c.caminho), 6 * 3600);
          const mp: Record<string, string> = {}; (su || []).forEach((x: any) => { if (x.path && x.signedUrl) mp[x.path] = x.signedUrl; });
          itens.forEach((c) => { c.url = mp[c.caminho] || null; delete c.caminho; });
        }
        return out({ itens });
      }
      case "cartao_excluir": {
        const { data: c } = await db.from("cartoes").select("*").eq("id", Number(b.id)).maybeSingle();
        if (!c) return out({ erro: "Cartão não encontrado" }, 404);
        if (!admin && c.pessoa_id !== eu.id) return out({ erro: "Só a própria pessoa ou o admin" }, 403);
        await db.storage.from("bzd-cartoes").remove([c.caminho]);
        await db.from("cartoes").delete().eq("id", c.id);
        return out({ ok: true });
      }

      case "mural_upload_url": {
      if (!b.show_id) return out({ erro: "Falta o show" }, 400);
      const ext = String(b.ext || "bin").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 5) || "bin";
      const path = String(b.show_id).replace(/[^a-zA-Z0-9_-]/g, "_") + "/" + Date.now() + "-" + Math.random().toString(36).slice(2, 8) + "." + ext;
      const { data, error } = await db.storage.from("mural").createSignedUploadUrl(path);
      if (error) throw error;
      return out({ path, signedUrl: data.signedUrl });
    }

    case "mural_postar": {
      if (!b.show_id) return out({ erro: "Falta o show" }, 400);
      const texto = String(b.texto || "").trim().slice(0, 5000);
      const arquivo = b.arquivo ? String(b.arquivo) : null;
      if (!texto && !arquivo) return out({ erro: "Mensagem vazia" }, 400);
      const tipo = ["texto", "imagem", "video"].includes(b.tipo) ? b.tipo : (arquivo ? "imagem" : "texto");
      const { error } = await db.from("mural").insert({ show_id: b.show_id, autor: eu.nome, texto, arquivo, tipo });
      if (error) throw error;
      return out({ ok: true });
    }

    case "mural_listar": {
      const { data, error } = await db.from("mural").select("*").eq("show_id", b.show_id).order("criado_em", { ascending: false }).limit(100);
      if (error) throw error;
      const itens: any[] = data || [];
      const paths = itens.filter((x: any) => x.arquivo).map((x: any) => x.arquivo);
      if (paths.length) {
        const { data: su } = await db.storage.from("mural").createSignedUrls(paths, 6 * 3600);
        const mp: Record<string, string> = {};
        (su || []).forEach((x: any) => { if (x.signedUrl && x.path) mp[x.path] = x.signedUrl; });
        itens.forEach((x: any) => { if (x.arquivo) x.url = mp[x.arquivo] || null; });
      }
      return out({ itens });
    }

    case "mural_apagar": {
      const { data: mm } = await db.from("mural").select("*").eq("id", b.id).maybeSingle();
      if (!mm) return out({ erro: "Mensagem não encontrada" }, 404);
      if (!admin && (P.agenda || 0) < 3 && mm.autor !== eu.nome) return out({ erro: "Só quem postou ou o admin pode apagar" }, 403);
      await lixo("mural", String(mm.texto || (mm.arquivo ? "Foto ou arquivo" : "Mensagem")).slice(0, 120), mm.show_id || null, mm, mm.arquivo ? [{ b: "mural", p: mm.arquivo }] : [], eu.nome);
      const { error } = await db.from("mural").delete().eq("id", b.id);
      if (error) throw error;
      return out({ ok: true });
    }

    case "aplicar": {
        const { show_id, registro, entrada_id } = b;
      const _end = String(b.endereco || "").trim().slice(0, 200);
        const { data: s } = await db.from("shows").select("info,equip,titulo,inicio,fim,local").eq("id", show_id).maybeSingle();
        if (!s) return out({ erro: "Show não encontrado" }, 404);
        // linhas velhas que a IA mostrou e a pessoa deixou marcadas para sair
        const _rem = new Set((Array.isArray(b.remover) ? b.remover : []).map((x: any) => String(x || "").trim()).filter(Boolean));
        const _infoV = String(s.info || "").split("\n").filter((l: string) => !_rem.has(l.trim())).join("\n").replace(/\n{3,}/g, "\n\n").trim();
        // o registro do Lançar traz as linhas "Multicabo: SIM" que a pessoa conferiu: vão para shows.equip, o resto para o texto
        // texto novo = registro conferido + texto antigo sem as linhas marcadas; gravarShow tira as linhas de equipamento para shows.equip
        const info = `${String(registro || "").trim()}\n\n${_infoV}`.trim();
        const _hh = (t: any) => /^\d{2}:\d{2}$/.test(String(t || "")) ? String(t) : "";
        const _ini = _hh(b.inicio), _fim = _hh(b.fim);
        // nome do evento vindo do Lançar troca o título (mantém " – Cidade/UF" do título antigo) e manda para a agenda Google
        let _tit = String(b.titulo || "").trim().replace(/\s+/g, " ").slice(0, 90);
        if (_tit) { const suf = (String(s.titulo || "").match(/\s[–-]\s[^–]*\/[A-Z]{2}\s*$/) || [""])[0]; if (suf && !/\/[A-Z]{2}\s*$/.test(_tit)) _tit = (_tit + suf).slice(0, 90); }
        const mud: any = { info, ...(_end ? { local: _end } : {}), ...(_ini ? { inicio: _ini } : {}), ...(_fim ? { fim: _fim } : {}), ...(_tit ? { titulo: _tit } : {}) };
        const antes: any = {}; for (const k of Object.keys(mud)) antes[k] = (s as any)[k];
        const r = await gravarShow(show_id, mud, eu.nome, { antes, hist: hLinhas(registro).length ? [{ campo: "lancar", para: hLinhas(registro).slice(0, 4).map((l) => l.slice(0, 140)).join("\n") }] : [] });
        if (r.erro) return out(r, 404);
        if (r.conflito) return out({ erro: "Outra pessoa mudou " + r.conflito.join(", ") + " deste show agora há pouco. Abra o show, confira e lance de novo." }, 409);
        if (entrada_id) await db.from("entradas").update({ aplicado: true, show_id, resumo: registro }).eq("id", entrada_id);
        return out({ ok: true });
      }

      case "contatos": {
        const q = String(b.q || "").replace(/[,()%*\\:"]/g, " ").trim().slice(0, 80);
        const lim = Math.min(Number(b.limite) || 50, 8000);
        const todos: any[] = [];
        for (let de = 0; de < lim; de += 1000) {
          let qb = db.from("contatos").select("*").order("nome").order("id").range(de, Math.min(de + 999, lim - 1));
          if (!admin && (P.contatos || 0) < 2) qb = qb.or("grupo.is.null,grupo.neq.celular");
          if (q) qb = qb.or(`nome.ilike.%${q}%,empresa.ilike.%${q}%,cidade.ilike.%${q}%,funcao.ilike.%${q}%,notas.ilike.%${q}%,telefone.ilike.%${q}%`);
          const { data, error } = await qb;
          if (error) throw error;
          todos.push(...(data || []));
          if (!data || data.length < 1000) break;
        }
        return out({ contatos: todos });
      }

      case "salvar_contato": {
        if (!admin && P.contatos < 2) return out({ erro: "Só o Artur pode editar contatos" }, 403);
        const c = b.contato || {};
        const nome = String(c.nome || "").trim();
        if (!nome) return out({ erro: "Informe o nome" }, 400);
        const reg: any = { nome, tipo: c.tipo || "Técnico/fornecedor", funcao: c.funcao || "", area: c.area || "", empresa: c.empresa || "", cidade: c.cidade || "", datas: c.datas || "", telefone: c.telefone || "", notas: c.notas || "", grupo: "app" };
        if (c.id) {
          const { data: ant } = await db.from("contatos").select("fonte,estado").eq("id", c.id).maybeSingle();
          reg.fonte = (ant && ant.fonte) ? ant.fonte : "App – " + eu.nome;
          const { data, error } = await db.from("contatos").update(reg).eq("id", c.id).select("*").single();
          if (error) throw error;
          return out({ ok: true, contato: data });
        }
        reg.fonte = "App – " + eu.nome;
        const { data, error } = await db.from("contatos").insert(reg).select("*").single();
        if (error) throw error;
        return out({ ok: true, contato: data });
      }

      case "contatos_celular": {
        if (!admin) return out({ erro: "Só admin" }, 403);
        const itens = Array.isArray(b.itens) ? b.itens : [];
        const ex: any[] = [];
        for (let de = 0; ; de += 1000) { const { data } = await db.from("contatos").select("id,telefone,grupo").range(de, de + 999); ex.push(...(data || [])); if (!data || data.length < 1000) break; }
        const tem = new Set(ex.map((c) => telKey(c.telefone)).filter(Boolean));
        const novos: any[] = [];
        for (const it of itens) {
          const nome = String(it.nome || "").trim(), k = telKey(it.telefone);
          if (!nome || !k || tem.has(k)) continue;
          tem.add(k);
          novos.push({ nome, telefone: String(it.telefone || "").trim(), empresa: String(it.empresa || "").slice(0, 200), funcao: String(it.funcao || "").slice(0, 200), notas: String(it.notas || "").slice(0, 500), tipo: "Celular", area: "", cidade: "", datas: "", grupo: "celular", fonte: "Celular (Google)" });
        }
        for (let i = 0; i < novos.length; i += 200) { const { error } = await db.from("contatos").insert(novos.slice(i, i + 200)); if (error) throw error; }
        return out({ ok: true, novos: novos.length, total: itens.length });
      }

      case "contatos_app": {
        if (!admin) return out({ erro: "Só admin" }, 403);
        const { data, error } = await db.from("contatos").select("*").eq("grupo", "app");
        if (error) throw error;
        return out({ contatos: data || [] });
      }

      case "show_contatos": {
        // Duas formas: {id, k, add, rem} soma/tira/troca UM contato na função, lendo o que está salvo (não apaga o que outra pessoa pôs);
        // {id, contatos} grava o mapa inteiro (aceita id solto ou lista por função).
        if (!b.id) return out({ erro: "Falta o show" }, 400);
        let c: any;
        if (b.k) {
          if (!CEV_PAP.includes(b.k)) return out({ erro: "Função inválida" }, 400);
          const { data: atual, error: e0 } = await db.from("shows").select("contatos_evento").eq("id", b.id).maybeSingle();
          if (e0) throw e0;
          if (!atual) return out({ erro: "Show não encontrado" }, 404);
          c = cevNorm(atual.contatos_evento);
          const tem = (v: any) => v !== undefined && v !== null && v !== "";
          const add = tem(b.add) ? (Number(b.add) || String(b.add)) : null;
          const rem = tem(b.rem) ? String(b.rem) : null;
          let l: any[] = [...(c[b.k] || [])];
          const i = rem === null ? -1 : l.findIndex((x) => String(x) === rem);
          if (i >= 0 && add !== null) l[i] = add; // trocar um contato por outro, no mesmo lugar
          else if (i >= 0) l.splice(i, 1); // tirar do evento
          else if (add !== null) l.push(add); // somar à função
          l = [...new Map(l.map((x) => [String(x), x])).values()];
          if (l.length) c[b.k] = l; else delete c[b.k];
        } else c = cevNorm(b.contatos);
        const { error } = await db.from("shows").update({ contatos_evento: c, atualizado_por: eu.nome, atualizado_em: new Date().toISOString() }).eq("id", b.id);
        if (error) throw error;
        return out({ ok: true, contatos_evento: c });
      }
      case "show_alertas": {
        // Alertas de exceção do show: {id, add:{nivel,texto,quem}} | {id, upd:{id,nivel,texto,quem}} | {id, rem:idAlerta}
        // Lê o que está salvo antes de mudar, então não apaga o alerta que outra pessoa pôs.
        if (!b.id) return out({ erro: "Falta o show" }, 400);
        const { data: atual, error: e0 } = await db.from("shows").select("alertas").eq("id", b.id).maybeSingle();
        if (e0) throw e0;
        if (!atual) return out({ erro: "Show não encontrado" }, 404);
        let l: any[] = Array.isArray(atual.alertas) ? [...atual.alertas] : [];
        const limpa = (a: any) => {
          const texto = String(a?.texto || "").trim().slice(0, 500);
          if (!texto) return null;
          const quem = [...new Set((Array.isArray(a?.quem) ? a.quem : []).map((q: any) => String(q || "").trim().slice(0, 60)).filter(Boolean))].slice(0, 20);
          return { nivel: a?.nivel === "critico" ? "critico" : "aviso", texto, quem };
        };
        if (b.add) {
          const a = limpa(b.add);
          if (!a) return out({ erro: "Escreva o que vai ser diferente" }, 400);
          l.push({ id: "a" + Date.now().toString(36), ...a, por: eu.nome, em: new Date().toISOString() });
        } else if (b.upd) {
          const a = limpa(b.upd);
          if (!a) return out({ erro: "Escreva o que vai ser diferente" }, 400);
          const i = l.findIndex((x) => x && x.id === b.upd.id);
          if (i < 0) return out({ erro: "Esse alerta não existe mais. Abra o show de novo." }, 404);
          l[i] = { ...l[i], ...a, por: eu.nome, em: new Date().toISOString() };
        } else if (b.rem) {
          l = l.filter((x) => x && x.id !== String(b.rem));
        } else return out({ erro: "Nada para mudar" }, 400);
        const { error } = await db.from("shows").update({ alertas: l, atualizado_por: eu.nome, atualizado_em: new Date().toISOString() }).eq("id", b.id);
        if (error) throw error;
        return out({ ok: true, alertas: l });
      }
      // Busca geral: shows, casas e contatos que o perfil já pode ver (as ações vêm da função bzd-acoes)
      case "buscar": {
        const nz = (t: any) => String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
        const q = nz(b.q).replace(/\s+/g, " ").trim().slice(0, 60);
        if (q.length < 2) return out({ shows: [], casas: [], contatos: [] });
        const tk = q.split(" ").filter(Boolean), dq = q.replace(/\D/g, "");
        const bate = (txt: string, tel?: any) => tk.every((t) => txt.includes(t)) || (dq.length >= 4 && String(tel || "").replace(/\D/g, "").includes(dq));
        const res: any = { shows: [], casas: [], contatos: [] };
        const hj = hojeBR(0);
        if (admin || (P.agenda || 0) >= 1) {
          const { data: ss } = await db.from("shows").select("id,data,titulo,local,status,inicio").neq("status", "EXCLUIDO").order("data", { ascending: false }).limit(5000);
          const ach = (ss || []).filter((s: any) => bate(nz(s.titulo + " " + (s.local || "") + " " + s.data.split("-").reverse().join("/"))));
          const fut = ach.filter((s: any) => s.data >= hj).sort((a: any, c: any) => a.data.localeCompare(c.data));
          const pas = ach.filter((s: any) => s.data < hj);
          res.shows = [...fut, ...pas].slice(0, 8).map((s: any) => ({ id: s.id, data: s.data, titulo: s.titulo, local: s.local, status: s.status, inicio: s.inicio }));
          // casas: pelo nome da casa (antes de " – "), com quantos shows, o último e o próximo
          const G: Record<string, any> = {};
          for (const s of (ss || []) as any[]) {
            if (/^(ENSAIO|LEMBRETES)$/i.test(s.status || "")) continue;
            const k = casaKey(s.titulo); if (k.length < 2 || CASA_GENERICA.test(k)) continue;
            const nome = String(s.titulo || "").replace(/\[[^\]]*\]/g, "").split(/\s[–—-]\s/);
            const g = G[k] || (G[k] = { k, nome: nome[0].trim(), cidade: (nome[1] || "").trim(), n: 0, ultimo: null, proximo: null });
            g.n++;
            if (s.data < hj) { if (!g.ultimo || s.data > g.ultimo) g.ultimo = s.data; } else if (!g.proximo || s.data < g.proximo) g.proximo = s.data;
          }
          res.casas = Object.values(G).filter((g: any) => bate(nz(g.nome + " " + g.cidade))).sort((a: any, c: any) => c.n - a.n).slice(0, 6);
        }
        if (admin || (P.contatos || 0) >= 1) {
          let qb = db.from("contatos").select("id,nome,funcao,empresa,cidade,telefone,grupo").order("nome").limit(8000);
          if (!admin && (P.contatos || 0) < 2) qb = qb.or("grupo.is.null,grupo.neq.celular");
          const { data: cs } = await qb;
          res.contatos = (cs || []).filter((c: any) => bate(nz([c.nome, c.funcao, c.empresa, c.cidade].join(" ")), c.telefone)).slice(0, 8).map((c: any) => ({ id: c.id, nome: c.nome, funcao: c.funcao, empresa: c.empresa, cidade: c.cidade, telefone: c.telefone }));
        }
        return out(res);
      }
      // Rider da casa (PDF ou fotos) x o nosso rider: a IA lista só o que FALTA ou não bate, a partir do que está escrito nos dois
      case "lixeira_listar": {
        const desde = new Date(Date.now() - LIX_DIAS * 86400e3).toISOString();
        const { data } = await db.from("lixeira").select("id,tipo,rotulo,show_id,dados,apagado_por,apagado_em").gte("apagado_em", desde).order("apagado_em", { ascending: false }).limit(300);
        const L = ((data || []) as any[]).filter((l) => podeRestaurar(l, eu, admin, P));
        const ids = [...new Set(L.map((l) => l.show_id).filter(Boolean))];
        const { data: ss } = ids.length ? await db.from("shows").select("id,data,titulo").in("id", ids) : { data: [] };
        const SM: any = {}; for (const s of (ss || []) as any[]) SM[s.id] = s;
        return out({ dias: LIX_DIAS, itens: L.map((l) => ({ id: l.id, tipo: l.tipo, rotulo: l.rotulo, apagado_por: l.apagado_por, apagado_em: l.apagado_em, show: l.show_id && SM[l.show_id] ? { id: l.show_id, data: SM[l.show_id].data, titulo: SM[l.show_id].titulo } : null })) });
      }
      case "lixeira_restaurar": {
        const { data: l } = await db.from("lixeira").select("*").eq("id", Number(b.id)).maybeSingle();
        if (!l || Date.parse(l.apagado_em) < Date.now() - LIX_DIAS * 86400e3) return out({ erro: "Isso já saiu da lixeira." }, 404);
        if (!podeRestaurar(l, eu, admin, P)) return out({ erro: "Seu perfil não pode recuperar isso." }, 403);
        for (const a of l.arquivos || []) if (a && a.em) await db.storage.from(a.b).move(a.em, a.de);
        const d = l.dados || {};
        let er: any = null;
        if (l.tipo === "show") {
          ({ error: er } = await db.from("shows").update({ status: d.status || "A CONFIRMAR", atualizado_por: eu.nome, atualizado_em: new Date().toISOString() }).eq("id", l.show_id).eq("status", "EXCLUIDO"));
        } else if (l.tipo === "pasta") ({ error: er } = await db.from("show_arquivos").upsert(d));
        else if (l.tipo === "viagem") ({ error: er } = await db.from("voos").upsert(d));
        else if (l.tipo === "mural") ({ error: er } = await db.from("mural").upsert(d));
        else if (l.tipo === "perfil") ({ error: er } = await db.from("perfis").upsert(d));
        else if (l.tipo === "midia_post") ({ error: er } = await db.from("midia_posts").upsert(d));
        else if (l.tipo === "midia_ideia") ({ error: er } = await db.from("midia_ideias").upsert(d));
        else if (l.tipo === "midia_acervo") ({ error: er } = await db.from("midia_acervo").upsert(d));
        else if (l.tipo === "mensagem") {
          const { data: ax } = await db.from("acoes").select("id").eq("id", d.acao_id).maybeSingle();
          if (!ax) return out({ erro: "A ação dessa mensagem foi apagada. Recupere a ação primeiro." }, 409);
          ({ error: er } = await db.from("acao_mensagens").upsert(d));
        }
        else if (l.tipo === "acao") {
          ({ error: er } = await db.from("acoes").upsert(d.acao));
          if (!er && (d.evolucoes || []).length) ({ error: er } = await db.from("acao_evolucao").upsert(d.evolucoes));
          if (!er && (d.mensagens || []).length) ({ error: er } = await db.from("acao_mensagens").upsert(d.mensagens));
        }
        if (er) throw er;
        await db.from("lixeira").delete().eq("id", l.id);
        if (l.show_id) await hGravar(String(l.show_id), eu.nome, [{ campo: "recuperado", para: (l.tipo === "show" ? "o show" : l.rotulo).slice(0, 200) }]);
        return out({ ok: true, tipo: l.tipo, show_id: l.show_id || null });
      }
      case "casa_ficha_salvar": {
        const chave = String(b.chave || "").trim();
        if (!/^[a-z0-9 ]{2,120}$/.test(chave)) return out({ erro: "Casa inválida." }, 400);
        const f = b.ficha || {};
        const campo = (k: string) => String(f[k] || "").replace(/\r/g, "").trim().slice(0, 800);
        const row = { chave, nome: String(b.nome || "").trim().slice(0, 120), pa: campo("pa"), mesa: campo("mesa"), monitores: campo("monitores"), energia: campo("energia"), outros: campo("outros"), fonte: String(b.fonte || "").trim().slice(0, 120), atualizado_por: eu.nome, atualizado_em: new Date().toISOString() };
        const { data, error } = await db.from("casa_fichas").upsert(row).select("*").single();
        if (error) throw error;
        return out({ ok: true, ficha: data });
      }
      case "rider_casa": {
        const { data: sh } = await db.from("shows").select("id,data,titulo,local,info").eq("id", String(b.show_id || "")).maybeSingle();
        if (!sh) return out({ erro: "Escolha o show." }, 400);
        IMGS = (Array.isArray(b.arquivos) ? b.arquivos : []).filter((i: any) => i && typeof i.b64 === "string" && i.b64.length < 12000000 && /^(image\/(jpeg|png|webp)|application\/pdf)$/.test(String(i.mime || ""))).slice(0, 4).map((i: any) => ({ mime: String(i.mime), b64: i.b64 }));
        if (!IMGS.length) return out({ erro: "Mande o PDF ou a foto do rider da casa." }, 400);
        const { data: rd } = await db.from("rider").select("dados").eq("id", "bzd").maybeSingle();
        if (!rd || !rd.dados) return out({ erro: "O rider da banda ainda não está no app." }, 400);
        const prompt = `Escreva com linguagem de gênero neutra e inclusiva. Você é da produção técnica da banda Benzadeus (Brasil).
Show: ${sh.data} · ${sh.titulo} · ${sh.local || ""}.
Os ARQUIVOS anexados são o rider técnico / ficha técnica da CASA (o que o local ou o fornecedor oferece). Leia tudo: PA, mesas (FOH e monitor), monitoração (in-ear, side, spot), microfones, direct box, pedestais, multicabo e vias, praticáveis, palco (medidas, pé-direito), energia, luz, LED, camarim, backline.
Compare com o NOSSO RIDER (JSON abaixo: input list, saídas de monitor, bandejas e resumo de PA/luz/palco).
Liste SÓ o que a casa NÃO atende ou não deixa claro, cada um como uma ação curta para a produção resolver antes do show (ex.: "Pedir 4 vias de in-ear a mais: a casa tem 8, precisamos de 12").
Regras: use só o que está escrito nos arquivos e no nosso rider; nunca invente marca, modelo ou quantidade. Se a casa não cita um item que precisamos, é "confirmar com a casa". Quando a casa atende, não liste. Agrupe itens parecidos numa ação só. No máximo 12 ações, as mais importantes primeiro.
setor de cada ação: "Técnica" (som, luz, palco, energia, backline) ou "Produção" (camarim, horários, logística).

NOSSO RIDER:
${JSON.stringify(rd.dados).slice(0, 20000)}

Também monte a FICHA da casa só com o que está escrito nos arquivos (marca, modelo e quantidade como aparecem; campo vazio quando o arquivo não fala): pa (sistema de PA, subs, processador), mesa (mesas de FOH e monitor), monitores (in-ear, side, spots, vias), energia (voltagem, quadro, gerador), outros (palco, microfones, backline, luz, camarim, o que mais for útil).

Responda só JSON: {"casa":"nome da casa ou do fornecedor, se aparecer","resumo":"1 frase: o que a casa oferece de principal","ficha":{"pa":"","mesa":"","monitores":"","energia":"","outros":""},"atende":["até 6 pontos curtos que a casa atende"],"faltas":[{"acao":"ação curta, com o número quando houver","porque":"o que a casa tem x o que precisamos, curto","setor":"Técnica|Produção","tipo":"falta|confirmar"}]}`;
        const r: any = await gemini(prompt);
        const faltas = (Array.isArray(r && r.faltas) ? r.faltas : []).map((f: any) => ({ acao: String(f.acao || "").trim().slice(0, 160), porque: String(f.porque || "").trim().slice(0, 200), setor: f.setor === "Produção" ? "Produção" : "Técnica", tipo: f.tipo === "confirmar" ? "confirmar" : "falta" })).filter((f: any) => f.acao).slice(0, 12);
        const fr = (r && r.ficha) || {};
        const ficha = Object.fromEntries(["pa", "mesa", "monitores", "energia", "outros"].map((k) => [k, String(fr[k] || "").trim().slice(0, 800)]));
        return out({ show: { id: sh.id, data: sh.data, titulo: sh.titulo }, ficha, casa: String((r && r.casa) || "").slice(0, 80), resumo: String((r && r.resumo) || "").slice(0, 300), atende: (Array.isArray(r && r.atende) ? r.atende : []).map(String).slice(0, 6), faltas, modelo: MODELO });
      }
      case "rider_get": {
        const { data } = await db.from("rider").select("dados,atualizado_em,atualizado_por").eq("id", "bzd").maybeSingle();
        return out({ rider: data || null });
      }
      case "rider_hist": {
        const { data } = await db.from("rider_hist").select("id,quando,autor,pedido,resumo").order("id", { ascending: false }).limit(30);
        return out({ hist: data || [] });
      }
      case "rider_salvar":
      case "rider_restaurar": {
        let dados = b.dados, resumo = String(b.resumo || "").slice(0, 2000), pedido = String(b.pedido || "").slice(0, 4000);
        if (b.acao === "rider_restaurar") {
          const { data: h } = await db.from("rider_hist").select("dados,quando").eq("id", b.id).maybeSingle();
          if (!h) return out({ erro: "Versão não encontrada" }, 404);
          dados = h.dados; resumo = "Voltou para a versão de " + new Date(h.quando).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" }); pedido = "";
        }
        if (!dados || !Array.isArray(dados.input) || !Array.isArray(dados.output) || !Array.isArray(dados.bandejas) || typeof dados.resumo !== "object") return out({ erro: "Rider inválido" }, 400);
        const { error } = await db.from("rider").upsert({ id: "bzd", dados, atualizado_em: new Date().toISOString(), atualizado_por: eu.nome });
        if (error) throw error;
        await db.from("rider_hist").insert({ autor: eu.nome, pedido, resumo: resumo || "Rider atualizado", dados });
        return out({ ok: true });
      }
      case "rider_ia": {
        const pedido = String(b.pedido || "").trim().slice(0, 6000);
        if (!pedido && !(b.imagens || []).length) return out({ erro: "Escreva o que quer mudar" }, 400);
        IMGS = (Array.isArray(b.imagens) ? b.imagens : []).filter((i: any) => i && typeof i.b64 === "string" && i.b64.length < 12000000).slice(0, 4).map((i: any) => ({ mime: String(i.mime || "image/jpeg"), b64: i.b64 }));
        const { data: rd } = await db.from("rider").select("dados").eq("id", "bzd").maybeSingle();
        const atual = (rd && rd.dados) || b.atual;
        if (!atual) return out({ erro: "Rider ainda não carregado" }, 400);
        const prompt = "Escreva com linguagem de gênero neutra e inclusiva, que contemple mulheres (ex.: técnico(a), produtor(a), a equipe técnica, a produção). Você é o assistente de produção técnica da banda de samba/pagode BENZADEUS. Abaixo está o rider técnico atual em JSON e um pedido da equipe técnica (pode vir com imagens ou PDF anexos, como rider/mapa de palco de uma casa de show).\n\n" +
          "ESQUEMA DO JSON (mantenha exatamente):\n" +
          "- input: lista de [canal (número), nome (MAIÚSCULAS como os outros), microfone/fonte (ex.: \"Shure SM57\", \"Sem Fio\" para sem fio, \"Linha\", \"Linha / DI\"), fixação (\"Clamp\", \"Pedestal Grande\", \"Pedestal Médio\", \"Direto\", \"Linha\"), grupo (um de: BATERIA, PERCUSSÃO, HARMONIA, TECLADO/VS, VOZES, COMUNICAÇÃO, CLICK/TIME)]. Ordenada pelo canal, sem canal repetido.\n" +
          "- output: lista de [via (número), descrição, tipo (\"IN EAR\", \"POWER PLAY\" ou variação como \"IN EAR (3 bodypacks)\")].\n" +
          "- bandejas: lista de {nome: \"Bandeja N · Descrição (X vias)\", ch: [[rótulo curto, canal do input]]}. Canais sem fio não entram nas bandejas. Se mudar canais no input, atualize as bandejas para continuarem batendo (rótulo e número), e o (X vias) do nome.\n" +
          "- resumo: {pa_texto, pa: [[rótulo, valor]], palco: [[rótulo, valor]], backline: [[qtd com 2 dígitos, descrição]], luz_texto (trecho entre *asteriscos* aparece em destaque), luz: [[qtd, descrição]], diretrizes: [texto], contatos: [[nome · função, telefone]]}.\n\n" +
          "REGRAS:\n- Faça SOMENTE o que foi pedido; não invente nem altere outros itens.\n- Se o pedido for só uma pergunta ou análise (ex.: comparar com o rider de uma casa, ver o que falta), NÃO altere: devolva \"dados\": null e responda em \"resposta\".\n- Se algo for ambíguo, faça a interpretação mais provável e diga em \"resposta\".\n- Português do Brasil.\n\n" +
          "RESPONDA SÓ com JSON: {\"dados\": <rider completo já alterado, ou null>, \"mudancas\": [\"frase curta de cada mudança\"], \"resposta\": \"explicação curta para o técnico\"}\n\n" +
          "RIDER ATUAL:\n" + JSON.stringify(atual) + "\n\nPEDIDO:\n" + (pedido || "(veja os anexos)");
        const r: any = await gemini(prompt);
        let dados = r && r.dados;
        if (dados && (!Array.isArray(dados.input) || !Array.isArray(dados.output) || !Array.isArray(dados.bandejas) || typeof dados.resumo !== "object")) dados = null;
        return out({ dados: dados || null, mudancas: Array.isArray(r && r.mudancas) ? r.mudancas : [], resposta: String((r && r.resposta) || ""), modelo: MODELO });
      }


      case "erros": {
        if (!admin) return out({ erro: "Só admin" }, 403);
        const { data } = await db.from("erros").select("*").order("id", { ascending: false }).limit(50);
        const { data: bk } = await db.from("backups").select("id,quando").order("id", { ascending: false }).limit(30);
        return out({ erros: data || [], backups: bk || [] });
      }
      case "backup_agora": {
        if (!admin) return out({ erro: "Só admin" }, 403);
        const { data, error } = await db.rpc("bzd_backup");
        if (error) throw error;
        return out({ ok: true, id: data });
      }
      case "backup_baixar": {
        if (!admin) return out({ erro: "Só admin" }, 403);
        const c = await copiaBZD();
        return c ? out(c) : out({ erro: "Ainda não há cópia" }, 404);
      }
      /* ===== Mídia social: números das redes, calendário de posts dos shows, ideias, acervo =====
         nível da área "midia": 1 ver e aprovar posts, 2 ver e editar. Nada aqui publica nas redes. */
      case "midia_dados": case "midia_status": case "midia_post_salvar": case "midia_post_excluir": case "midia_publico":
      case "midia_ideia_salvar": case "midia_ideia_excluir": case "midia_ideias_ia": case "midia_acervo_salvar": case "midia_acervo_excluir":
      case "midia_leitura_salvar": case "midia_print": {
        const MD = admin ? 2 : Number(P.midia || 0);
        if (MD < 1) return out({ erro: "Seu perfil não tem acesso à Mídia." }, 403);
        const precisa2 = !["midia_dados", "midia_status"].includes(b.acao);
        if (precisa2 && MD < 2) return out({ erro: "Seu perfil só pode ver a Mídia e aprovar posts." }, 403);
        const txt = (v: any, n = 300) => String(v ?? "").trim().slice(0, n);
        const dataOk = (v: any) => /^\d{4}-\d{2}-\d{2}$/.test(String(v || "")) ? String(v) : null;
        const agora = new Date().toISOString();
        switch (b.acao) {
          case "midia_dados": {
            const [le, sh, pu, po, ide, ac] = await Promise.all([
              db.from("midia_leituras").select("*").order("lido_em", { ascending: false }).order("id", { ascending: false }).limit(400),
              db.from("shows").select("id,data,inicio,titulo,local,status").gte("data", hojeBR(-3)).lte("data", hojeBR(75)).order("data").order("inicio"),
              db.from("midia_shows").select("show_id,publico"),
              db.from("midia_posts").select("*").gte("data", hojeBR(-45)).order("data"),
              db.from("midia_ideias").select("*").order("id", { ascending: false }).limit(200),
              db.from("midia_acervo").select("*").order("id", { ascending: false }).limit(500),
            ]);
            for (const r of [le, sh, pu, po, ide, ac]) if (r.error) throw r.error;
            const shows = ((sh.data || []) as any[]).filter((s) => !/^(EXCLUIDO|OUTROS|ENSAIO|LEMBRETES|CANCELADO)$/i.test(String(s.status || "")) && String(s.status || "").trim());
            return out({ nivel: MD, nome: eu.nome, hoje: hojeBR(), leituras: le.data || [], shows, publico: Object.fromEntries(((pu.data || []) as any[]).map((x) => [x.show_id, x.publico])), posts: po.data || [], ideias: ide.data || [], acervo: ac.data || [] });
          }
          case "midia_status": {
            const st = Number(b.status);
            if (!(st >= 0 && st <= 4)) return out({ erro: "Status inválido" }, 400);
            let atual: any = null;
            if (b.id) ({ data: atual } = await db.from("midia_posts").select("*").eq("id", Number(b.id)).maybeSingle());
            else if (b.show_id && b.tipo) ({ data: atual } = await db.from("midia_posts").select("*").eq("show_id", String(b.show_id)).eq("tipo", String(b.tipo)).maybeSingle());
            if (b.id && !atual) return out({ erro: "Esse post não existe mais." }, 404);
            const de = atual ? Number(atual.status) : 0;
            // quem só vê (capas) aprova: de Editado para Aprovado, ou desfaz a aprovação
            if (MD < 2 && !((de === 2 && st === 3) || (de === 3 && st === 2))) return out({ erro: "Você pode aprovar posts já editados. O resto fica com quem cuida das redes." }, 403);
            if (atual) {
              const { data, error } = await db.from("midia_posts").update({ status: st, atualizado_por: eu.nome, atualizado_em: agora }).eq("id", atual.id).select().single();
              if (error) throw error; return out({ post: data });
            }
            if (!b.show_id || !b.tipo || !dataOk(b.data) || !txt(b.titulo)) return out({ erro: "Faltam dados do post" }, 400);
            const { data, error } = await db.from("midia_posts").insert({ show_id: String(b.show_id), tipo: txt(b.tipo, 40), data: dataOk(b.data), titulo: txt(b.titulo, 120), descricao: txt(b.descricao, 300) || null, status: st, criado_por: eu.nome, atualizado_por: eu.nome, atualizado_em: agora }).select().single();
            if (error) throw error; return out({ post: data });
          }
          case "midia_post_salvar": {
            const p = b.post || {};
            const d: any = { data: dataOk(p.data), titulo: txt(p.titulo, 120), descricao: txt(p.descricao, 600) || null, rede: txt(p.rede, 40) || null, show_id: txt(p.show_id, 120) || null, atualizado_por: eu.nome, atualizado_em: agora };
            if (!d.data || !d.titulo) return out({ erro: "Coloque o título e a data do post" }, 400);
            let r: any;
            if (p.id) r = await db.from("midia_posts").update(d).eq("id", Number(p.id)).select().single();
            else r = await db.from("midia_posts").insert({ ...d, tipo: null, status: 0, ideia_id: p.ideia_id ? Number(p.ideia_id) : null, criado_por: eu.nome }).select().single();
            if (r.error) throw r.error;
            if (!p.id && p.ideia_id) await db.from("midia_ideias").update({ status: "calendario" }).eq("id", Number(p.ideia_id));
            return out({ post: r.data });
          }
          case "midia_post_excluir": {
            const { data: x } = await db.from("midia_posts").select("*").eq("id", Number(b.id)).maybeSingle();
            if (!x) return out({ ok: true });
            if (x.tipo) return out({ erro: "Post do pacote do show não se apaga: marque o show como fechado para tirar os posts dele." }, 400);
            await lixo("midia_post", "Post " + (x.titulo || ""), x.show_id || null, x, [], eu.nome);
            await db.from("midia_posts").delete().eq("id", x.id);
            if (x.ideia_id) await db.from("midia_ideias").update({ status: "nova" }).eq("id", x.ideia_id).eq("status", "calendario");
            return out({ ok: true });
          }
          case "midia_publico": {
            if (!b.show_id) return out({ erro: "Falta o show" }, 400);
            const { error } = await db.from("midia_shows").upsert({ show_id: String(b.show_id), publico: !!b.publico, atualizado_por: eu.nome, atualizado_em: agora });
            if (error) throw error; return out({ ok: true });
          }
          case "midia_ideia_salvar": {
            const i = b.ideia || {};
            const d: any = { titulo: txt(i.titulo, 120), texto: txt(i.texto, 800) || null, base: txt(i.base, 200) || null };
            if (i.status && ["nova", "calendario", "descartada"].includes(i.status)) d.status = i.status;
            if (!i.id && !d.titulo) return out({ erro: "Coloque o título da ideia" }, 400);
            if (i.id && !d.titulo) delete d.titulo;
            if (i.id) { for (const k of ["texto", "base"]) if (!(k in i)) delete d[k]; }
            const r = i.id ? await db.from("midia_ideias").update(d).eq("id", Number(i.id)).select().single() : await db.from("midia_ideias").insert({ ...d, criado_por: eu.nome }).select().single();
            if (r.error) throw r.error; return out({ ideia: r.data });
          }
          case "midia_ideia_excluir": {
            const { data: x } = await db.from("midia_ideias").select("*").eq("id", Number(b.id)).maybeSingle();
            if (x) { await lixo("midia_ideia", "Ideia " + (x.titulo || ""), null, x, [], eu.nome); await db.from("midia_ideias").delete().eq("id", x.id); }
            return out({ ok: true });
          }
          case "midia_ideias_ia": {
            const [le, sh, ac, ide] = await Promise.all([
              db.from("midia_leituras").select("lido_em,rede,valor,rotulo,detalhe,dados").order("lido_em", { ascending: false }).limit(40),
              db.from("shows").select("data,titulo,status").gte("data", hojeBR()).lte("data", hojeBR(45)).order("data"),
              db.from("midia_acervo").select("titulo,tipo,detalhe").limit(60),
              db.from("midia_ideias").select("titulo,status").order("id", { ascending: false }).limit(40),
            ]);
            const prompt = `Você ajuda o videomaker do grupo de pagode Benzadeus (Brasília) a planejar posts nas redes (Instagram, TikTok, YouTube, Facebook).
Hoje é ${hojeBR()}. Use SÓ os dados abaixo. Não invente número nenhum: cite números só se estiverem nos dados.
NÚMEROS LIDOS (mais novos primeiro): ${JSON.stringify(le.data || []).slice(0, 6000)}
PRÓXIMOS SHOWS: ${JSON.stringify((sh.data || []).filter((s: any) => /CONFIRMADO|ON|PARTICIPA/i.test(s.status || ""))).slice(0, 3000)}
ACERVO DE VÍDEOS: ${JSON.stringify(ac.data || []).slice(0, 2000)}
IDEIAS QUE JÁ EXISTEM (não repita): ${JSON.stringify(ide.data || []).slice(0, 2000)}
Devolva JSON {"ideias":[{"titulo":"até 50 caracteres","texto":"2 frases em português do Brasil: o que gravar ou postar e por quê","base":"de onde veio a ideia, curto (ex.: YouTube 7,8 mi; Agenda 19/12)"}]} com 5 ideias práticas para os próximos 15 dias, ligadas aos shows e ao que já rende.`;
            const j = await gemini(prompt);
            const L = (Array.isArray(j?.ideias) ? j.ideias : []).slice(0, 6).map((i: any) => ({ titulo: txt(i.titulo, 120), texto: txt(i.texto, 800) || null, base: txt(i.base, 200) || null, criado_por: "IA · " + eu.nome })).filter((i: any) => i.titulo);
            if (!L.length) return out({ erro: "A IA não trouxe ideias desta vez. Tente de novo." }, 502);
            const { data, error } = await db.from("midia_ideias").insert(L).select();
            if (error) throw error; return out({ ideias: data || [] });
          }
          case "midia_acervo_salvar": {
            const a = b.item || {};
            let link = txt(a.link, 500);
            if (link && !/^https:\/\/[^\s]+$/i.test(link)) return out({ erro: "O link precisa começar com https://" }, 400);
            const d: any = { titulo: txt(a.titulo, 120), tipo: txt(a.tipo, 30) || null, detalhe: txt(a.detalhe, 200) || null, show_id: txt(a.show_id, 120) || null, data: dataOk(a.data), link: link || null, quem: txt(a.quem, 80) || null };
            if (!d.titulo) return out({ erro: "Coloque o nome do vídeo" }, 400);
            const r = a.id ? await db.from("midia_acervo").update(d).eq("id", Number(a.id)).select().single() : await db.from("midia_acervo").insert({ ...d, criado_por: eu.nome }).select().single();
            if (r.error) throw r.error; return out({ item: r.data });
          }
          case "midia_acervo_excluir": {
            const { data: x } = await db.from("midia_acervo").select("*").eq("id", Number(b.id)).maybeSingle();
            if (x) { await lixo("midia_acervo", "Vídeo " + (x.titulo || ""), x.show_id || null, x, [], eu.nome); await db.from("midia_acervo").delete().eq("id", x.id); }
            return out({ ok: true });
          }
          case "midia_leitura_salvar": {
            const L = (Array.isArray(b.leituras) ? b.leituras : [b.leitura]).filter(Boolean).slice(0, 8);
            const REDES = ["spotify", "youtube", "tiktok", "instagram", "facebook"];
            const rows = L.map((l: any) => ({ rede: String(l.rede || "").toLowerCase(), valor: Math.round(Number(l.valor)), rotulo: txt(l.rotulo, 40) || null, detalhe: txt(l.detalhe, 120) || null, lido_em: dataOk(l.lido_em) || hojeBR(), fonte: ["print", "à mão"].includes(l.fonte) ? l.fonte : "à mão", autor: eu.nome }))
              .filter((l: any) => REDES.includes(l.rede) && Number.isFinite(l.valor) && l.valor >= 0);
            if (!rows.length) return out({ erro: "Coloque a rede e o número" }, 400);
            const { data, error } = await db.from("midia_leituras").insert(rows).select();
            if (error) throw error; return out({ leituras: data || [] });
          }
          case "midia_print": {
            IMGS = (Array.isArray(b.imagens) ? b.imagens : []).filter((i: any) => i && typeof i.b64 === "string" && i.b64.length < 8000000 && /^image\//.test(String(i.mime || ""))).slice(0, 3).map((i: any) => ({ mime: String(i.mime), b64: i.b64 }));
            if (!IMGS.length) return out({ erro: "Mande um print (imagem)." }, 400);
            const j = await gemini(`Leia o(s) print(s) de redes sociais ou do Spotify for Artists do grupo Benzadeus. Devolva só números que aparecem escritos na imagem, sem estimar.
JSON {"leituras":[{"rede":"spotify|youtube|tiktok|instagram|facebook","valor":número inteiro (ex.: 74,7 mil = 74700),"rotulo":"ouvintes mensais|seguidores|inscritos|...","detalhe":"outra informação curta da mesma tela, ou vazio"}],"obs":"uma frase se algo não deu para ler"}`);
            const L = (Array.isArray(j?.leituras) ? j.leituras : []).slice(0, 8).map((l: any) => ({ rede: String(l.rede || "").toLowerCase(), valor: Math.round(Number(l.valor)), rotulo: txt(l.rotulo, 40), detalhe: txt(l.detalhe, 120) })).filter((l: any) => Number.isFinite(l.valor));
            return out({ leituras: L, obs: txt(j?.obs, 200) });
          }
        }
        return out({ erro: "Ação desconhecida" }, 400);
      }

      case "perfis": {
        const { data } = await db.from("perfis").select("*").order("ordem");
        return out({ perfis: data || [] });
      }
      case "perfil_salvar": {
        const p = b.perfil || {};
        const chave = String(p.chave || p.nome || "").trim().toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
        if (!chave || !String(p.nome || "").trim()) return out({ erro: "Coloque o nome do perfil" }, 400);
        const { error } = await db.from("perfis").upsert({ chave, nome: String(p.nome).trim(), perm: p.perm || {}, setores: p.setores || [], ordem: p.ordem ?? 99 });
        if (error) throw error;
        const { data } = await db.from("perfis").select("*").order("ordem");
        return out({ perfis: data || [], chave });
      }
      case "perfil_excluir": {
        const { count } = await db.from("equipe").select("id", { count: "exact", head: true }).eq("perfil", b.chave);
        if (count) return out({ erro: "Tem " + count + " pessoa(s) nesse perfil. Mude o perfil delas antes." }, 400);
        const { data: pfx } = await db.from("perfis").select("*").eq("chave", b.chave).maybeSingle();
        if (pfx) await lixo("perfil", "Perfil " + (pfx.nome || pfx.chave), null, pfx, [], eu.nome);
        await db.from("perfis").delete().eq("chave", b.chave);
        const { data } = await db.from("perfis").select("*").order("ordem");
        return out({ perfis: data || [] });
      }


      case "equipe": {
        if (!admin && P.equipe < 1) return out({ erro: "Sem acesso" }, 403);
        if (b.editar && b.editar.id) {
          const e = b.editar, up = {};
          if (!admin) { const { data: alvo } = await db.from("equipe").select("papel").eq("id", e.id).maybeSingle(); if (alvo && alvo.papel === "admin") return out({ erro: "Só o admin edita o admin" }, 403); if (Number(e.id) === eu.id) { delete e.perm; delete e.perfil; } }
          for (const k of ["nome", "cargo", "perfil", "codigo", "ativo", "perm", "telefone"]) if (k in e) up[k] = typeof e[k] === "string" ? e[k].trim() || null : e[k];
          if ("codigo" in up && !up.codigo) delete up.codigo;
          if ("nome" in up && !up.nome) delete up.nome;
          const { error } = await db.from("equipe").update(up).eq("id", e.id);
          if (error) throw error;
        }
        if (b.novo) {
          if (!admin) b.novo.papel = "equipe";
          const { error } = admin ? await db.from("equipe").upsert(b.novo, { onConflict: "codigo" }) : await db.from("equipe").insert(b.novo);
          if (error) throw error;
        }
        const { data } = await db.from("equipe").select("*").order("nome");
        return out({ equipe: admin ? data : (data || []).map((x: any) => x.papel === "admin" ? { ...x, codigo: null } : x) });
      }

      case "sync_pendentes": {
        if (!admin) return out({ erro: "Só admin" }, 403);
        const { data: ents } = await db.from("entradas").select("id,criado_em,autor,resumo,show_id").eq("aplicado", true).eq("enviado_cal", false);
        const ids = [...new Set((ents || []).map((e) => e.show_id).filter(Boolean))];
        const { data: sh1 } = ids.length ? await db.from("shows").select("id,cal_id").in("id", ids) : { data: [] };
        const cal = Object.fromEntries((sh1 || []).map((s) => [s.id, s.cal_id]));
        const { data: shows } = await db.from("shows").select("*").eq("cal_pendente", true).gte("data", hojeBR(-7));
        // a agenda Google só tem texto: os equipamentos vão no topo das informações
        return out({ entradas: (ents || []).map((e) => ({ ...e, cal_id: cal[e.show_id] || null })), shows: (shows || []).map((s: any) => ({ ...s, info: infoCompleto(s) })) });
      }

      case "sync_confirmar": {
        if (!admin) return out({ erro: "Só admin" }, 403);
        if ((b.entradas || []).length) await db.from("entradas").update({ enviado_cal: true }).in("id", b.entradas);
        for (const s of b.shows || []) await db.from("shows").update({ cal_id: s.cal_id, cal_pendente: false }).eq("id", s.id);
        return out({ ok: true });
      }

      case "sync_calendario": {
        if (!admin) return out({ erro: "Só admin" }, 403);
        const evs = b.eventos || [];
        const { data: todos } = await db.from("shows").select("id,data,titulo,cal_id,cal_pendente,status,equip");
        const norm = (t: string) => String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\(.*?\)/g, "").replace(/[^a-z0-9]+/g, " ").trim();
        // Itens que o Artur tirou da lista da casa (pratos, gerador/energia) não voltam pela descrição da agenda
        const semTirados = (t: string) => String(t ?? "").replace(/^[ \t]*(?:pratos|gerador|energia)[ \t]*:[ \t]*(?:sim|n[ãa]o)[ \t]*\r?\n?/gim, "");
        let novos = 0, atual = 0;
        for (const e of evs) {
          let s = (todos || []).find((x) => x.cal_id === e.cal_id) ||
            (todos || []).find((x) => !x.cal_id && x.data === e.data && (norm(x.titulo).includes(norm(e.titulo)) || norm(e.titulo).includes(norm(x.titulo))));
          if (!s) {
            // Show criado à mão no app, sem evento ainda: se for o único show sem vínculo nesse dia, vincula (não duplica)
            const livres = (todos || []).filter((x) => !x.cal_id && x.data === e.data && x.status !== "EXCLUIDO");
            const evDia = evs.filter((y: any) => y.data === e.data && !(todos || []).some((x) => x.cal_id === y.cal_id));
            if (livres.length === 1 && evDia.length === 1) s = livres[0];
          }
          if (s && s.status === "EXCLUIDO") continue;
        if (s && s.cal_pendente) { if (!s.cal_id) { await db.from("shows").update({ cal_id: e.cal_id }).eq("id", s.id); s.cal_id = e.cal_id; } continue; }
          const reg: any = { data: e.data, inicio: e.inicio, fim: e.fim, status: e.status, titulo: e.titulo, local: e.local, info: semTirados(e.info), cal_id: e.cal_id, atualizado_em: new Date().toISOString() };
          // Status: quem manda é a Mídia Sonora (linha "Status:" do evento). Se mudou, devolve para a agenda acertar o título [STATUS].
          if (s && /^Status:/m.test(e.info || "") && String(s.status || "").toUpperCase() !== String(e.status || "").toUpperCase()) reg.cal_pendente = true;
          // mesmo caminho das telas: grava só o que mudou, com histórico "Agenda Google"; linhas "Multicabo: SIM" vão para shows.equip
          const extra: any = { cal_id: e.cal_id, ...(reg.cal_pendente ? { cal_pendente: true } : {}) };
          if (s) { const r = await gravarShow(s.id, reg, "Agenda Google", { podeStatus: true, doCalendario: true, extra: s.cal_id === e.cal_id && !reg.cal_pendente ? {} : extra }); s.cal_id = e.cal_id; if (!r.nada) atual++; }
          else {
            reg.id = e.data + "-" + norm(e.titulo).replace(/ /g, "-").slice(0, 30);
            if ((todos || []).some((x) => x.id === reg.id)) reg.id += "-" + e.cal_id.slice(0, 5);
            const r = await criarShow(reg, "Agenda Google", { podeStatus: true, doCalendario: true, extra: { cal_id: e.cal_id }, casa: false }); if (r.criado) novos++;
          }
        }
        return out({ ok: true, novos, atual });
      }

      case "gs": {
        const a = b.args || [];
        const agora = () => { const d = new Date(Date.now() - 3 * 3600e3); const p = (n: number) => String(n).padStart(2, "0"); return `${p(d.getUTCDate())}/${p(d.getUTCMonth() + 1)} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}`; };
        const et = (e: string) => { e = String(e || "").trim(); return !e || e === "ida" ? "ida-origem" : e === "volta" ? "volta-origem" : e; };
        const marks = async () => {
          const o: any = {};
          let de = 0;
          while (true) {
            const { data } = await db.from("marcacoes").select("*").range(de, de + 999);
            (data || []).forEach((m: any) => o[m.show_id + "__" + m.etapa + "__" + m.item_id] = { checked: m.checked, quem: m.quem, quando: m.quando });
            if (!data || data.length < 1000) break; de += 1000;
          }
          return o;
        };
        const pends = async () => {
          const { data } = await db.from("pendencias").select("*").order("id");
          return (data || []).map((p: any) => ({ row: p.id, quando: p.quando, show: p.show_id, etapa: p.etapa, item: p.item_id, tipo: p.tipo, obs: p.obs, quem: p.quem, status: p.status }));
        };
        switch (b.fn) {
          case "getData": {
            const [it, sh, mk, pd] = await Promise.all([
              db.from("itens").select("*").order("ordem").then((r: any) => r.data),
              db.from("shows").select("id,data,titulo,alertas").or("status.is.null,status.neq.EXCLUIDO").order("data").then((r: any) => r.data),
              marks(), pends(),
            ]);
            return out({ r: { items: (it || []).map((i: any) => ({ cat: i.cat, name: i.nome, id: i.id, fixo: i.fixo })), shows: (sh || []).map((s: any) => ({ id: s.id, date: s.data, name: s.titulo, alertas: Array.isArray(s.alertas) ? s.alertas : [] })), marks: mk, user: { email: eu.nome, nome: eu.nome, canEdit: true }, pends: pd } });
          }
          case "getMarks": return out({ r: await marks() });
          case "setMark": {
            const [show_id, item_id] = a; const etapa = et(a[2]);
            const { data: cur } = await db.from("marcacoes").select("checked").match({ show_id, item_id, etapa }).maybeSingle();
            const checked = !(cur && cur.checked);
            const reg = { show_id, item_id, etapa, checked, quem: checked ? eu.nome : "", quando: checked ? agora() : "" };
            await db.from("marcacoes").upsert(reg);
            return out({ r: { checked, quem: reg.quem, quando: reg.quando } });
          }
          case "setMarksOn": {
            const [show_id, ids] = a; const etapa = et(a[2]); const q = agora(); const r: any = {};
            const regs = (ids || []).map((item_id: string) => { r[item_id] = { checked: true, quem: eu.nome, quando: q }; return { show_id, item_id, etapa, checked: true, quem: eu.nome, quando: q }; });
            if (regs.length) await db.from("marcacoes").upsert(regs);
            return out({ r });
          }
          case "addPend": {
            await db.from("pendencias").insert({ quando: agora(), show_id: a[0], item_id: a[1], etapa: et(a[2]), tipo: a[3] || "Problema", obs: a[4] || "", quem: eu.nome, status: "aberta" });
            return out({ r: await pends() });
          }
          case "resolvePend": {
            await db.from("pendencias").update({ status: "resolvida", resolvido_por: eu.nome, resolvido_em: agora() }).eq("id", Number(a[0]));
            return out({ r: await pends() });
          }
          case "getAgenda": {
            const { data } = await db.from("shows").select("*").order("data");
            return out({ r: (data || []).map((s: any) => ({ date: s.data, ini: s.inicio, fim: s.fim, status: s.status, title: s.titulo, local: s.local, det: infoCompleto(s), showId: s.id })) });
          }
        }
        return out({ erro: "Função desconhecida: " + b.fn }, 400);
      }

      case "importar": {
        if (!admin) return out({ erro: "Só admin" }, 403);
        const linhas = b.linhas || [];
        if (b.tabela === "shows") {
          const { error } = await db.from("shows").upsert(linhas.map((l: any) => eqNormalizar(l)));
          if (error) throw error;
        } else if (b.tabela === "contatos") {
          // Mescla mantendo os ids (contatos dos eventos apontam para eles). Contatos do celular não são apagados.
          const ex: any[] = [];
          for (let de = 0; ; de += 1000) { const { data } = await db.from("contatos").select("id,nome,telefone,grupo").range(de, de + 999); ex.push(...(data || [])); if (!data || data.length < 1000) break; }
          const porTel: any = {}, porNome: any = {}, usados = new Set<number>();
          for (const c of ex) { const k = telKey(c.telefone); if (k && !porTel[k]) porTel[k] = c; const n = nomeKey(c.nome); if (n && !porNome[n]) porNome[n] = c; }
          const novos: any[] = [];
          for (const l of linhas) {
            const k = telKey(l.telefone), n = nomeKey(l.nome);
            let c = (k && porTel[k]) || (n && porNome[n]);
            if (c && usados.has(c.id)) c = null;
            if (c) { usados.add(c.id); const up = { ...l }; delete up.id; if (!up.grupo && c.grupo) up.grupo = c.grupo === "celular" ? "" : c.grupo; const { error } = await db.from("contatos").update(up).eq("id", c.id); if (error) throw error; }
            else { const nv = { ...l }; delete nv.id; novos.push(nv); }
          }
          for (let i = 0; i < novos.length; i += 200) { const { error } = await db.from("contatos").insert(novos.slice(i, i + 200)); if (error) throw error; }
          const apagar = ex.filter((c) => !usados.has(c.id) && c.grupo !== "celular").map((c) => c.id);
          for (let i = 0; i < apagar.length; i += 200) await db.from("contatos").delete().in("id", apagar.slice(i, i + 200));
        } else if (["itens", "marcacoes", "pendencias"].includes(b.tabela)) {
          for (let i = 0; i < linhas.length; i += 500) {
            const { error } = await db.from(b.tabela).upsert(linhas.slice(i, i + 500));
            if (error) throw error;
          }
        } else return out({ erro: "tabela?" }, 400);
        return out({ ok: true, n: linhas.length });
      }
    }
    return out({ erro: "Ação desconhecida" }, 400);
  } catch (e) {
    const msg = String((e as Error).message || e);
    try { await db.from("erros").insert({ funcao: "bzd", acao: _ACAO, usuario: _USU, msg: msg.slice(0, 2000) }); } catch (_) { /* sem log */ }
    return out({ erro: msg }, 500);
  }
});
