// Servidor do app BZD: o básico de toda chamada (banco, respostas, datas, permissões, lixeira).
// Parte da função bzd (etapa 7: servidor por área). O index.ts confere quem chamou e passa para cá.
import { createClient } from "npm:@supabase/supabase-js@2";

export const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

export const GEMINI = Deno.env.get("GEMINI_API_KEY") || "";

export const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Max-Age": "86400",
};

export const out = (o: unknown, s = 200) =>
  new Response(JSON.stringify(o), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });

export function hojeBR(offsetDias = 0) {
  const d = new Date(Date.now() - 3 * 3600e3 + offsetDias * 86400e3);
  return d.toISOString().slice(0, 10);
}

export function carimbo(autor: string) {
  const d = new Date(Date.now() - 3 * 3600e3);
  const p = (n: number) => String(n).padStart(2, "0");
  return `[${p(d.getUTCDate())}/${p(d.getUTCMonth() + 1)} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())} · ${autor}]`;
}

export const PMAX: Record<string, number> = { agenda: 3, lancar: 1, mural: 2, contatos: 2, checklist: 2, rider: 2, acoes: 3, mais: 1, equipe: 1, midia: 2 };

export const PDEF: Record<string, number> = { agenda: 2, lancar: 1, mural: 2, contatos: 1, checklist: 2, rider: 1, acoes: 1, mais: 0, equipe: 0, midia: 0 };

export async function permDe(cli: any, u: any) {
  if (u.papel === "admin") return { ...PMAX, setores: null };
  const { data: pf } = await cli.from("perfis").select("perm,setores").eq("chave", u.perfil || "").maybeSingle();
  const p: any = { ...PDEF, ...((pf && pf.perm) || {}), ...(u.perm || {}) };
  p.setores = (pf && pf.setores) || [];
  return p;
}

export function telKey(t: any) {
  let d = String(t || "").replace(/\D/g, "");
  if (d.startsWith("55") && d.length >= 12) d = d.slice(2);
  if (d.startsWith("0")) d = d.replace(/^0+/, "");
  return d.length >= 10 ? d.slice(0, 2) + d.slice(-8) : "";
}

export { nomeKey } from "../_shared/nomes.ts";

export const _ENC = new TextEncoder();

export let _HK: CryptoKey | null = null;

export async function assinar(id: string) {
  if (!_HK) _HK = await crypto.subtle.importKey("raw", _ENC.encode("bzd-form:" + (Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "")), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", _HK, _ENC.encode(String(id))));
  return btoa(String.fromCharCode(...sig.slice(0, 18))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function hhmm(t: any) { const m = String(t || "").match(/(\d{1,2})[:hH](\d{2})/); return m ? m[1].padStart(2, "0") + ":" + m[2] : ""; }

// IP de quem chama: o da Cloudflare (cf-connecting-ip) não pode ser forjado; o X-Forwarded-For pode
export function ipDe(req: Request) { return (req.headers.get("cf-connecting-ip") || req.headers.get("x-real-ip") || (req.headers.get("x-forwarded-for") || "").split(",").pop() || "").trim() || "?"; }

/* ===== Lixeira: o que é apagado fica 30 dias e pode ser recuperado ===== */
export const LIX_DIAS = 30;
// usuário do app que o script "BZD - Sync Agenda Google" usa (não é um celular: não passa pela checagem de versão do app)
export const SYNC_USUARIO = "Sync Google";

export async function lixo(tipo: string, rotulo: string, show_id: string | null, dados: any, arqs: { b: string; p: string }[], autor: string) {
  const mov: any[] = [];
  for (const a of arqs || []) {
    if (!a || !a.p) continue;
    const em = "lixeira/" + Date.now() + "-" + String(a.p).replace(/^lixeira\//, "");
    const { error } = await db.storage.from(a.b).move(a.p, em);
    mov.push({ b: a.b, de: a.p, em: error ? null : em });
  }
  await db.from("lixeira").insert({ tipo, rotulo: String(rotulo || "").slice(0, 200), show_id, dados, arquivos: mov, apagado_por: autor });
}

export function podeRestaurar(l: any, eu: any, admin: boolean, P: any) {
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

export async function limparLixeira() {
  const ate = new Date(Date.now() - LIX_DIAS * 86400e3).toISOString();
  const { data: vl } = await db.from("lixeira").select("id,arquivos").lt("apagado_em", ate).limit(500);
  const porB: Record<string, string[]> = {};
  for (const l of (vl || []) as any[]) for (const a of l.arquivos || []) if (a && a.em) (porB[a.b] = porB[a.b] || []).push(a.em);
  for (const bk of Object.keys(porB)) await db.storage.from(bk).remove(porB[bk]);
  if ((vl || []).length) await db.from("lixeira").delete().in("id", (vl || []).map((l: any) => l.id));
  return (vl || []).length;
}

/* ===== Ver como outra pessoa (só o admin, só leitura) ===== */
export const SO_LER = new Set(["login", "shows", "ia_historico", "contatos", "buscar", "pasta_listar", "show_hist", "cartoes_meus", "cartoes_todos", "rider_get", "rider_hist", "perfis", "equipe", "checklist_dados", "checklist_marcas", "agenda_google", "lixeira_listar", "form_estado", "midia_dados", "ms_ignorados", "minha_agenda"]);
/** ações que gravam no show: só aceitas de cópia do app com versão (ver) igual ou mais nova que bzd_config app_min */
export const GRAVA_SHOW = new Set(["salvar_show", "excluir_show", "aplicar", "limpar_info", "show_contatos", "show_alertas", "casa_ficha_salvar"]);

// Estado da chamada em andamento (ação, quem chamou, arquivos mandados para a IA).
export const REQ = { acao: "", usu: "", imgs: [] as { mime: string; b64: string }[] };

// O que cada área recebe da chamada já conferida (código, perfil e permissões).
export type Ctx = { req: Request; b: any; eu: any; admin: boolean; P: any; COMO: any; ip: string; _REQ: number; ensaio?: boolean };
