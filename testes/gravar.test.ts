// Testes do caminho único de gravação do show (supabase/functions/_shared/gravar.ts). Dados inventados.
// Rodar: deno test --config testes/deno-funcoes.json testes/gravar.test.ts
import { igual, mesclar, soCampos } from "../supabase/functions/_shared/gravar.ts";

function eq(a: unknown, b: unknown, msg = "") {
  const x = JSON.stringify(a), y = JSON.stringify(b);
  if (x !== y) throw new Error(`${msg}\n  veio:     ${x}\n  esperado: ${y}`);
}
const banco = { id: "2099-01-10-casa-teste", data: "2099-01-10", titulo: "Casa Teste", inicio: "21:00", fim: "23:00", local: "Rua Inventada, 1", info: "Palco 6x4\nCamarim 2", equip: { mesa: "Yamaha QL1", multicabo: "SIM" }, contatos_evento: { locadora: [1] } };

Deno.test("só campos permitidos: contatos, alertas e cal_id da tela antiga não passam", () => {
  eq(Object.keys(soCampos({ ...banco, alertas: [1], cal_id: "x", cal_pendente: false })), ["data", "inicio", "fim", "titulo", "local", "info", "equip"]);
});

Deno.test("grava só o que mudou", () => {
  const r = mesclar(banco, soCampos({ ...banco, inicio: "22:00" }));
  eq(r, { mud: { inicio: "22:00" }, conflito: [] });
});

Deno.test("ordem das chaves do equipamento não conta como mudança", () => {
  eq(igual("equip", { multicabo: "SIM", mesa: "Yamaha QL1" }, banco.equip), true);
  eq(mesclar(banco, { equip: { multicabo: "SIM", mesa: "Yamaha QL1" } }, { equip: banco.equip }).mud, {});
});

Deno.test("texto: junta por linha o que outra pessoa pôs no meio tempo", () => {
  const agora = { ...banco, info: "Palco 6x4\nCamarim 2\nEnergia 220V" }; // outra pessoa acrescentou
  const r = mesclar(agora, { info: "Palco 8x6\nCamarim 2" }, { info: banco.info }); // esta tela trocou o palco
  eq(r.conflito, []);
  eq(r.mud.info, "Camarim 2\nEnergia 220V\n\nPalco 8x6");
});

Deno.test("equipamento: junta por item", () => {
  const agora = { ...banco, equip: { mesa: "Yamaha QL1", multicabo: "SIM", corpo: "SIM" } }; // outra pessoa marcou corpo
  const r = mesclar(agora, { equip: { mesa: "Yamaha QL1", multicabo: "NÃO" } }, { equip: banco.equip });
  eq(r.mud.equip, { mesa: "Yamaha QL1", multicabo: "NÃO", corpo: "SIM" });
});

Deno.test("mesmo campo mudado por duas pessoas: conflito, não grava por cima", () => {
  const agora = { ...banco, inicio: "20:30" };
  eq(mesclar(agora, { inicio: "22:00", fim: "23:30" }, { inicio: "21:00", fim: "23:00" }), { mud: { fim: "23:30" }, conflito: ["inicio"] });
});

Deno.test("outra pessoa já pôs o mesmo valor: nada a gravar, sem conflito", () => {
  eq(mesclar({ ...banco, inicio: "22:00" }, { inicio: "22:00" }, { inicio: "21:00" }), { mud: {}, conflito: [] });
});

Deno.test("sem antes (app antigo, agenda Google): grava como veio", () => {
  eq(mesclar({ ...banco, inicio: "20:30" }, { inicio: "22:00" }), { mud: { inicio: "22:00" }, conflito: [] });
});

Deno.test("horários: ordem e formato não contam como mudança; junta por item", () => {
  const b = { ...banco, horarios: { montagem: "18:30", passagem: "16:00" } };
  eq(igual("horarios", { passagem: "16h", montagem: "18h30" }, b.horarios), true);
  const agora = { ...b, horarios: { montagem: "18:30", passagem: "16:00", chegada: "15:00" } }; // outra pessoa pôs a chegada
  const r = mesclar(agora, { horarios: { montagem: "19:00", passagem: "16:00" } }, { horarios: b.horarios });
  eq(r, { mud: { horarios: { chegada: "15:00", montagem: "19:00", passagem: "16:00" } }, conflito: [] });
});
