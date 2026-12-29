// Testes da agenda pessoal no servidor (supabase/functions/_shared/agenda-ics.ts). Dados inventados.
// Rodar: deno test --config testes/deno-funcoes.json testes/agenda-ics.test.ts
import { endereco, eventos } from "../supabase/functions/_shared/agenda-ics.ts";
import { igual } from "./igual.ts";

const ics = `BEGIN:VCALENDAR
VERSION:2.0
PRODID:-//Google Inc//Google Calendar 70.9054//EN
BEGIN:VTIMEZONE
TZID:America/Sao_Paulo
BEGIN:STANDARD
TZOFFSETFROM:-0300
TZOFFSETTO:-0300
TZNAME:-03
DTSTART:19700101T000000
END:STANDARD
END:VTIMEZONE
BEGIN:VEVENT
DTSTART;TZID=America/Sao_Paulo:20261230T140000
DTEND;TZID=America/Sao_Paulo:20261230T150000
UID:a1@google.com
SUMMARY:Dentista
LOCATION:Asa Sul
END:VEVENT
BEGIN:VEVENT
DTSTART:20261231T230000Z
DTEND:20270101T010000Z
UID:a2@google.com
SUMMARY:Ceia UTC
END:VEVENT
BEGIN:VEVENT
DTSTART;VALUE=DATE:20270105
DTEND;VALUE=DATE:20270108
UID:a3@google.com
SUMMARY:Férias da Lia
END:VEVENT
BEGIN:VEVENT
DTSTART;TZID=America/Sao_Paulo:20250106T080000
DTEND;TZID=America/Sao_Paulo:20250106T090000
RRULE:FREQ=WEEKLY;BYDAY=MO
EXDATE;TZID=America/Sao_Paulo:20270111T080000
UID:a4@google.com
SUMMARY:Judô
END:VEVENT
BEGIN:VEVENT
DTSTART;TZID=America/Sao_Paulo:20270118T100000
DTEND;TZID=America/Sao_Paulo:20270118T110000
RECURRENCE-ID;TZID=America/Sao_Paulo:20270118T080000
UID:a4@google.com
SUMMARY:Judô (mudou)
END:VEVENT
BEGIN:VEVENT
DTSTART;TZID=America/Sao_Paulo:20261229T200000
DTEND;TZID=America/Sao_Paulo:20261229T210000
UID:a5@google.com
STATUS:CANCELLED
SUMMARY:Cancelado
END:VEVENT
END:VCALENDAR`;

Deno.test("abre repetições, tira exceções e cancelados, põe em hora de Brasília", () => {
  igual(eventos(ics, "2026-12-29", 25), [
    { d: "2026-12-30", t: "Dentista", h: "14:00", f: "15:00", l: "Asa Sul" },
    { d: "2026-12-31", t: "Ceia UTC", h: "20:00", f: "22:00" },
    { d: "2027-01-04", t: "Judô", h: "08:00", f: "09:00" },
    { d: "2027-01-05", t: "Férias da Lia", a: "2027-01-07" },
    { d: "2027-01-18", t: "Judô (mudou)", h: "10:00", f: "11:00" },
  ]);
});

Deno.test("só endereço https de agenda conhecida", () => {
  igual(endereco("webcal://calendar.google.com/calendar/ical/x%40gmail.com/private-abc/basic.ics"), "https://calendar.google.com/calendar/ical/x%40gmail.com/private-abc/basic.ics");
  igual(endereco("https://p01-caldav.icloud.com/published/2/abc"), "https://p01-caldav.icloud.com/published/2/abc");
  igual(endereco("https://evil.com/a.ics"), null);
  igual(endereco("https://calendar.google.com.evil.com/a.ics"), null);
  igual(endereco("https://calendar.google.com:8443/x"), null);
  igual(endereco("http://calendar.google.com/x"), null);
  igual(endereco("https://u:p@calendar.google.com/x"), null);
});
