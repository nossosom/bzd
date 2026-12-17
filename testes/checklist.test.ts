// Checklist: o pedido antigo ("gs", de versões do app guardadas no celular) vira o pedido novo com nomes.
import { CK_ESCREVE, CK_LER, gsParaNovo } from "../supabase/functions/bzd/checklist-nomes.ts";

function assertEquals(a: unknown, b: unknown) {
  if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error("esperava " + JSON.stringify(b) + ", veio " + JSON.stringify(a));
}

Deno.test("pedido novo passa sem mudar", () => {
  const b = { acao: "shows", codigo: "1" };
  assertEquals(gsParaNovo(b), b);
});

Deno.test("marcar item: argumentos viram campos com nome", () => {
  assertEquals(gsParaNovo({ acao: "gs", codigo: "1", fn: "setMark", args: ["s1", 7, "volta"] }), { acao: "checklist_marcar", codigo: "1", show_id: "s1", item_id: 7, etapa: "volta" });
  assertEquals(gsParaNovo({ acao: "gs", codigo: "1", fn: "setMarksOn", args: ["s1", [1, 2], "ida"] }), { acao: "checklist_marcar_todos", codigo: "1", show_id: "s1", itens: [1, 2], etapa: "ida" });
  assertEquals(gsParaNovo({ acao: "gs", fn: "addPend", args: ["s1", 3, "ida", "Problema", "cabo"] }), { acao: "pendencia_nova", show_id: "s1", item_id: 3, etapa: "ida", tipo: "Problema", obs: "cabo" });
  assertEquals(gsParaNovo({ acao: "gs", fn: "resolvePend", args: [9] }), { acao: "pendencia_resolver", id: 9 });
});

Deno.test("leituras e gravações separadas; função desconhecida não vira ação válida", () => {
  for (const fn of ["getData", "getMarks", "getAgenda"]) assertEquals(CK_LER.has(gsParaNovo({ acao: "gs", fn }).acao), true);
  for (const fn of ["setMark", "setMarksOn", "addPend", "resolvePend"]) assertEquals(CK_ESCREVE.has(gsParaNovo({ acao: "gs", fn, args: [] }).acao), true);
  const x = gsParaNovo({ acao: "gs", fn: "apagarTudo", args: [] });
  assertEquals(CK_LER.has(x.acao) || CK_ESCREVE.has(x.acao), false);
});
