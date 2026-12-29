// Servidor do app BZD, área: agenda pessoal de cada pessoa na Agenda do app (29/12/2026).
// Parte da função bzd (etapa 7: servidor por área). O index.ts confere quem chamou e passa para cá.
//
// Cada pessoa cola uma vez o endereço secreto iCal da própria agenda (Google, Outlook ou iCloud). O endereço fica
// cifrado (AES-GCM, chave derivada da chave do servidor, presa ao id da pessoa) em agenda_pessoal; os compromissos
// NÃO ficam no banco: a cada pedido o servidor busca o .ics, abre as repetições e devolve só a janela de hoje a
// 120 dias, só para a própria pessoa. No modo "ver como" nada é lido. Trocar a chave do servidor desliga todo mundo
// (cada um cola de novo). A tabela fica fora da cópia diária (bzd_backup).
import { endereco, eventos } from "../_shared/agenda-ics.ts";
import { Ctx, _ENC, db, hojeBR, out } from "./base.ts";

const MAX = 8 * 1024 * 1024;

let _K: CryptoKey | null = null;
async function chave() {
  if (_K) return _K;
  const base = await crypto.subtle.importKey("raw", _ENC.encode(Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || ""), "HKDF", false, ["deriveKey"]);
  _K = await crypto.subtle.deriveKey({ name: "HKDF", hash: "SHA-256", salt: _ENC.encode("bzd-agenda-pessoal"), info: _ENC.encode("v1") }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
  return _K;
}
const b64 = (u: Uint8Array) => btoa(String.fromCharCode(...u));
const deB64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
async function cifrar(txt: string, id: number) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: _ENC.encode("eq:" + id) }, await chave(), _ENC.encode(txt)));
  return "v1:" + b64(iv) + ":" + b64(ct);
}
async function decifrar(s: string, id: number) {
  const [v, iv, ct] = String(s || "").split(":");
  if (v !== "v1" || !iv || !ct) throw new Error("cifra");
  const p = await crypto.subtle.decrypt({ name: "AES-GCM", iv: deB64(iv), additionalData: _ENC.encode("eq:" + id) }, await chave(), deB64(ct));
  return new TextDecoder().decode(p);
}

class Aviso extends Error {}
async function baixar(url: string) {
  let u = url;
  for (let i = 0; i < 4; i++) {
    const r = await fetch(u, { redirect: "manual", signal: AbortSignal.timeout(12000), headers: { "User-Agent": "BZD-agenda/1" } });
    if (r.status >= 300 && r.status < 400) {
      const prox = endereco(new URL(r.headers.get("location") || "", u).toString());
      await r.body?.cancel();
      if (!prox) throw new Aviso("O endereço levou para fora da agenda. Confira se colou o endereço secreto iCal.");
      u = prox; continue;
    }
    if (r.status === 404 || r.status === 401 || r.status === 403) { await r.body?.cancel(); throw new Aviso("A agenda não abriu esse endereço. Ele pode ter sido trocado: copie o endereço secreto iCal de novo."); }
    if (!r.ok || !r.body) { await r.body?.cancel(); throw new Aviso("A agenda não respondeu agora. Tente daqui a pouco."); }
    const rd = r.body.getReader(), partes: Uint8Array[] = []; let n = 0;
    for (;;) { const { done, value } = await rd.read(); if (done) break; n += value.length; if (n > MAX) { await rd.cancel(); throw new Aviso("A agenda é grande demais para ler (mais de 8 MB)."); } partes.push(value); }
    const all = new Uint8Array(n); let o = 0; for (const p of partes) { all.set(p, o); o += p.length; }
    const txt = new TextDecoder().decode(all);
    if (!/^\s*BEGIN:VCALENDAR/i.test(txt)) throw new Aviso("Isso não é o endereço da agenda. Use o \"Endereço secreto no formato iCal\".");
    return txt;
  }
  throw new Aviso("O endereço redireciona demais.");
}

async function ler(url: string) {
  try { return { eventos: eventos(await baixar(url), hojeBR()) }; }
  catch (e) { return { aviso: e instanceof Aviso ? e.message : "Não consegui ler essa agenda agora." }; }
}

// Responde só às ações desta área; devolve null quando a ação é de outra área.
export async function areaPessoal(c: Ctx): Promise<Response | null> {
  const { b, eu, COMO } = c;
  switch (b.acao) {
    case "minha_agenda": {
      // no modo "ver como" a agenda de quem está sendo visto nunca é lida
      if (COMO) return out({ conectada: false, como: true });
      const { data: r, error: e0 } = await db.from("agenda_pessoal").select("url").eq("equipe_id", eu.id).maybeSingle();
      // tabela ainda não criada no banco: a tela esconde a opção em vez de mostrar um botão que falha
      if (e0 && /PGRST205|42P01/.test(String(e0.code))) return out({ conectada: false, indisponivel: true });
      if (e0) throw e0;
      if (!r) return out({ conectada: false });
      let url = "";
      try { url = await decifrar(r.url, eu.id); } catch (_) { await db.from("agenda_pessoal").delete().eq("equipe_id", eu.id); return out({ conectada: false, aviso: "Sua agenda foi desligada. Conecte de novo." }); }
      const x: any = await ler(url);
      await db.from("agenda_pessoal").update(x.aviso ? { erro: x.aviso } : { lido_em: new Date().toISOString(), erro: null }).eq("equipe_id", eu.id);
      return out({ conectada: true, quando: new Date().toISOString(), ...x });
    }
    case "minha_agenda_conectar": {
      const url = endereco(b.url);
      if (!url) return out({ aviso: "Esse endereço não serve. Cole o \"Endereço secreto no formato iCal\" da sua agenda (começa com https://calendar.google.com)." });
      const x: any = await ler(url);
      if (x.aviso) return out(x);
      const { error } = await db.from("agenda_pessoal").upsert({ equipe_id: eu.id, url: await cifrar(url, eu.id), lido_em: new Date().toISOString(), erro: null, criado_em: new Date().toISOString() });
      if (error) throw error;
      return out({ conectada: true, quando: new Date().toISOString(), eventos: x.eventos });
    }
    case "minha_agenda_desconectar": {
      await db.from("agenda_pessoal").delete().eq("equipe_id", eu.id);
      return out({ conectada: false });
    }
  }
  return null;
}
