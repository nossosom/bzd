// Testes dos horários do show num lugar só (supabase/functions/_shared/horarios.ts). Dados inventados.
// Rodar: deno test --config testes/deno-funcoes.json testes/horarios.test.ts
import { faixaNorm, horaNorm, horNormalizar } from "../supabase/functions/_shared/horarios.ts";
import { igual as eq } from "./igual.ts";

Deno.test("hora em formato único", () => {
  eq(["21h30", "21:30", "21h", "9", "00h30", "25h", "meia-noite"].map(horaNorm), ["21:30", "21:30", "21:00", "09:00", "00:30", "", ""]);
  eq(["16h às 17h", "16:00-17:00", "16h", "16h a 17h30", "depois do jantar"].map(faixaNorm), ["16:00–17:00", "16:00–17:00", "16:00", "16:00–17:30", ""]);
});

Deno.test("montagem e passagem saem do texto e viram campo", () => {
  const r = horNormalizar({ inicio: "21h", info: "Montagem às 18h30\nPalco 6x4\nPassagem de som: 16h às 17h", horarios: {} });
  eq(r, { inicio: "21:00", horarios: { montagem: "18:30", passagem: "16:00–17:00" }, info: "Palco 6x4" });
});

Deno.test("linha de horário igual ao campo sai; diferente fica para a tela avisar", () => {
  eq(horNormalizar({ inicio: "21:30", fim: "23:30", info: "Horário: 21h30 às 23h30 (Agência Inventada; término não informado)\nCamarim 2" }), { info: "Camarim 2" });
  eq(horNormalizar({ inicio: "21:30", fim: "23:30", info: "Horário: 21h às 23h (Agência Inventada)\nCamarim 2" }), {});
});

Deno.test("sem horário no campo: a anotação preenche", () => {
  eq(horNormalizar({ inicio: "", fim: "", info: "Show das 20h às 22h\nCamarim 2" }), { inicio: "20:00", fim: "22:00", info: "Camarim 2" });
});

Deno.test("montagem diferente da que já está no campo não apaga nada", () => {
  eq(horNormalizar({ inicio: "21:00", horarios: { montagem: "18:00" }, info: "Montagem às 19h" }), {});
});

Deno.test("status, cidade e local repetidos saem; o que traz algo a mais fica", () => {
  const s = { titulo: "Festa Inventada – Cidade Teste/ZZ", casa: "Salão Inventado", local: "Salão Inventado, Cidade Teste/ZZ", status: "CONFIRMADO", inicio: "22:00" };
  const r = horNormalizar({ ...s, info: "Status: CONFIRMADO\nCidade: CIDADE TESTE/ZZ\nLocal: FESTA INVENTADA\nCidade: CIDADE TESTE/ZZ (a confirmar)\nLocal: salão de cima, entrada pelos fundos\nLocal: indefinido" });
  eq(r, { info: "Cidade: CIDADE TESTE/ZZ (a confirmar)\nLocal: salão de cima, entrada pelos fundos" });
});

Deno.test("frases que só citam a montagem ficam no texto", () => {
  eq(horNormalizar({ inicio: "14:00", info: "Montagem no dia anterior\nChegada com instrumentos até as 9h do dia do evento" }), {});
});

Deno.test("o que veio do último show na casa não é mexido", () => {
  eq(horNormalizar({ inicio: "21:00", info: "Palco 6x4\n— Do último show aqui (01/01)\nMontagem às 17h" }), {});
});

Deno.test("linha de horário com nota que traz outro horário ou data fica inteira", () => {
  const s = { titulo: "Bar Inventado – Cidade Teste/ZZ", local: "Bar Inventado, Cidade Teste/ZZ", status: "CONFIRMADO" };
  eq(horNormalizar({ ...s, info: "Show às 0h (primeira banda acaba às 22h)" }), {});
  eq(horNormalizar({ ...s, inicio: "01:00", info: "Horário: 1h (madrugada de sáb 12/12 para dom 13/12)" }), {});
  eq(horNormalizar({ ...s, inicio: "21:00", info: "Horário: 21h (agenda da semana)" }), { info: "" });
});
