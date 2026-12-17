// Servidor do app BZD: nomes das ações do checklist e tradução do pedido antigo ("gs").
// Arquivo sem banco, para o teste (testes/checklist.test.ts) poder importar.
// Até a etapa 7 o checklist vinha pela ação "gs", que imitava o Apps Script antigo; gsParaNovo() ainda traduz
// os pedidos de versões do app guardadas no celular (inclusive a fila do modo sem sinal).

// Leituras e gravações do checklist (a permissão é conferida no index.ts).
export const CK_LER = new Set(["checklist_dados", "checklist_marcas", "agenda_google"]);
export const CK_ESCREVE = new Set(["checklist_marcar", "checklist_marcar_todos", "pendencia_nova", "pendencia_resolver"]);

// Pedido antigo { acao: "gs", fn, args: [...] } vira o pedido novo com nomes.
const GS: Record<string, (a: any[]) => Record<string, unknown>> = {
  getData: () => ({ acao: "checklist_dados" }),
  getMarks: () => ({ acao: "checklist_marcas" }),
  getAgenda: () => ({ acao: "agenda_google" }),
  setMark: (a) => ({ acao: "checklist_marcar", show_id: a[0], item_id: a[1], etapa: a[2] }),
  setMarksOn: (a) => ({ acao: "checklist_marcar_todos", show_id: a[0], itens: a[1], etapa: a[2] }),
  addPend: (a) => ({ acao: "pendencia_nova", show_id: a[0], item_id: a[1], etapa: a[2], tipo: a[3], obs: a[4] }),
  resolvePend: (a) => ({ acao: "pendencia_resolver", id: a[0] }),
};
export function gsParaNovo(b: any) {
  if (!b || b.acao !== "gs") return b;
  const t = GS[String(b.fn)];
  const { fn: _fn, args, ...resto } = b;
  return t ? { ...resto, ...t(Array.isArray(args) ? args : []) } : { ...resto, acao: "gs_" + String(b.fn || "") };
}
