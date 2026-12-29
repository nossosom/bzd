// Agenda pessoal (29/12/2026): lê um .ics (Google, Outlook, iCloud) e devolve os compromissos de uma janela,
// com as repetições abertas, exceções e cancelados, em hora de Brasília. Sem banco: testes em testes/agenda-ics.test.ts.
import ICAL from "npm:ical.js@2.1.0";

const HOSTS = /^(calendar\.google\.com|outlook\.live\.com|outlook\.office365\.com|outlook\.office\.com|[a-z0-9-]+\.icloud\.com)$/i;
const DIAS = 120;

/* só endereço https de agenda conhecida (webcal:// vira https://) */
export function endereco(u0: unknown) {
  const s = String(u0 || "").trim().replace(/^webcals?:\/\//i, "https://");
  let u: URL;
  try { u = new URL(s); } catch (_) { return null; }
  if (u.protocol !== "https:" || u.username || u.password || u.port || !HOSTS.test(u.hostname)) return null;
  return u.toString();
}

const FMT = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
function partesBR(d: Date) { const p: any = {}; for (const x of FMT.formatToParts(d)) p[x.type] = x.value; return { d: p.year + "-" + p.month + "-" + p.day, h: p.hour + ":" + p.minute }; }
const p2 = (n: number) => String(n).padStart(2, "0");
/* hora de Brasília de um ICAL.Time (hora "solta", sem fuso, fica como está) */
function br(t: any) {
  if (t.isDate) return { d: t.year + "-" + p2(t.month) + "-" + p2(t.day), h: "" };
  const solta = !t.zone || t.zone.tzid === "floating";
  return solta ? { d: t.year + "-" + p2(t.month) + "-" + p2(t.day), h: p2(t.hour) + ":" + p2(t.minute) } : partesBR(t.toJSDate());
}
function menos1(d: string) { const x = new Date(d + "T12:00:00Z"); x.setUTCDate(x.getUTCDate() - 1); return x.toISOString().slice(0, 10); }
const curto = (v: unknown, n: number) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, n);

/* compromissos de hoje a DIAS dias: [{d, a?, h?, f?, t, l?}] em hora de Brasília, ordenados */
export function eventos(txt: string, hoje: string, dias = DIAS) {
  const comp = new ICAL.Component(ICAL.parse(txt));
  for (const tz of comp.getAllSubcomponents("vtimezone")) { try { ICAL.TimezoneService.register(tz); } catch (_) { /* fuso ruim: segue */ } }
  const fimJ = new Date(Date.parse(hoje + "T00:00:00Z") + dias * 864e5).toISOString().slice(0, 10);
  const mestres = new Map<string, any>(), exc: any[] = [];
  for (const v of comp.getAllSubcomponents("vevent")) {
    if (v.hasProperty("recurrence-id")) exc.push(v);
    else { const uid = String(v.getFirstPropertyValue("uid") || Math.random()); if (!mestres.has(uid)) mestres.set(uid, new ICAL.Event(v)); }
  }
  for (const v of exc) { const m = mestres.get(String(v.getFirstPropertyValue("uid") || "")); if (m && m.isRecurring()) { try { m.relateException(v); } catch (_) { /* exceção solta */ } } else mestres.set(Math.random() + "", new ICAL.Event(v)); }
  const L: any[] = [];
  const pega = (item: any, ini: any, fim: any) => {
    if (String(item.component.getFirstPropertyValue("status") || "").toUpperCase() === "CANCELLED") return;
    const a = br(ini), b = fim ? br(fim) : a;
    let ate = b.d;
    if (ini.isDate) ate = fim && b.d > a.d ? menos1(b.d) : a.d;
    else if (b.h === "00:00" && b.d > a.d) ate = menos1(b.d);
    if (ate < hoje || a.d > fimJ) return;
    const e: any = { d: a.d, t: curto(item.summary, 120) || "Ocupado" };
    if (ate !== a.d) e.a = ate;
    if (a.h) { e.h = a.h; if (b.h && !(b.d === a.d && b.h === a.h)) e.f = b.h; }
    const l = curto(item.location, 120); if (l) e.l = l;
    L.push(e);
  };
  for (const ev of mestres.values()) {
    try {
      if (!ev.startDate) continue;
      if (!ev.isRecurring()) { pega(ev, ev.startDate, ev.endDate); continue; }
      const it = ev.iterator();
      for (let i = 0, nx; i < 20000 && (nx = it.next()); i++) {
        const k = br(nx).d; if (k > fimJ) break;
        const o = ev.getOccurrenceDetails(nx);
        pega(o.item, o.startDate, o.endDate);
      }
    } catch (_) { /* um compromisso estranho não derruba a agenda */ }
  }
  L.sort((x, y) => (x.d + (x.h || "")).localeCompare(y.d + (y.h || "")));
  return L.slice(0, 800);
}

