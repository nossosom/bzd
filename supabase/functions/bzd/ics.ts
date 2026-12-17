// Servidor do app BZD: agenda assinável (link .ics no celular).
// Parte da função bzd (etapa 7: servidor por área). O index.ts confere quem chamou e passa para cá.
import { assinar, db, hojeBR, permDe } from "./base.ts";

// ===== Agenda assinável (.ics): o celular puxa os shows sozinho, por um link pessoal assinado =====
export const ICS_BASE = "https://axbpgfktzmjtlntdhape.supabase.co/functions/v1/bzd";

export async function icsToken(eu: any) { return await assinar("ics:" + eu.id + ":" + (eu.codigo || "")); }

export function icsTxt(v: unknown) { return String(v ?? "").replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n"); }

export function icsDobra(l: string) { const enc = new TextEncoder(); const o: string[] = []; let cur = "", n = 0; for (const ch of l) { const b = enc.encode(ch).length; if (n + b > 73) { o.push(cur); cur = " "; n = 1; } cur += ch; n += b; } o.push(cur); return o.join("\r\n"); }

export function icsHora(data: string, h: string) {
  const m = String(h || "").match(/(\d{1,2})(?:\s*[:hH]\s*(\d{2}))?/); if (!m) return null;
  const H = +m[1], M = +(m[2] || 0); if (H > 29 || M > 59) return null;
  const d = new Date(data + "T00:00:00Z"); d.setUTCMinutes(H * 60 + M + (H < 6 ? 24 * 60 : 0));
  return d;
}

export function icsLocal(d: Date) { const p = (n: number) => String(n).padStart(2, "0"); return d.getUTCFullYear() + p(d.getUTCMonth() + 1) + p(d.getUTCDate()) + "T" + p(d.getUTCHours()) + p(d.getUTCMinutes()) + "00"; }

export async function icsFeed(pid: string, t: string, ip: string) {
  const { data: eu } = await db.from("equipe").select("*").eq("id", Number(pid) || -1).eq("ativo", true).maybeSingle();
  if (!eu || !t || t !== await icsToken(eu)) { await db.from("login_falhas").insert({ ip, funcao: "ics" }); return new Response("Link inválido", { status: 403 }); }
  const P: any = await permDe(db, eu);
  if (eu.papel !== "admin" && (P.agenda || 0) < 1) return new Response("Sem acesso à agenda", { status: 403 });
  const { data } = await db.from("shows").select("id,data,titulo,casa,inicio,fim,local,hotel,status").gte("data", hojeBR(-60)).order("data");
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
    // casa de show na frente do endereço, quando o local ainda não começa por ela
    const cs = String(s.casa || "").trim(), lc = String(s.local || "").trim();
    const onde = cs && !lc.toLowerCase().startsWith(cs.toLowerCase()) ? [cs, lc].filter(Boolean).join(", ") : lc;
    if (onde) L.push("LOCATION:" + icsTxt(onde));
    L.push("DESCRIPTION:" + icsTxt(desc), "STATUS:" + (/^(CONFIRMADO|ON|REALIZADO)$/.test(st) ? "CONFIRMED" : "TENTATIVE"), "END:VEVENT");
  }
  L.push("END:VCALENDAR");
  return new Response(L.map(icsDobra).join("\r\n") + "\r\n", { headers: { "Content-Type": "text/calendar; charset=utf-8", "Cache-Control": "max-age=900", "Access-Control-Allow-Origin": "*" } });
}
