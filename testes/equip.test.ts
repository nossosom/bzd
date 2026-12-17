// Testes da leitura de equipamentos no servidor (supabase/functions/_shared/equip.ts). Dados inventados.
// Rodar: deno test --config testes/deno-funcoes.json testes/equip.test.ts
import { eqDoTexto, eqNormalizar, eqPorChave, eqPorNome, eqTexto, infoCompleto } from "../supabase/functions/_shared/equip.ts";

function igual(a: unknown, b: unknown, msg = "") {
  const x = JSON.stringify(a), y = JSON.stringify(b);
  if (x !== y) throw new Error(`${msg}\n  veio:     ${x}\n  esperado: ${y}`);
}

Deno.test("tira o bloco e as linhas do texto, vale a primeira de cada item", () => {
  const d = eqDoTexto("Equipamentos do contratante:\nMesa de som: Yamaha QL1\nMulticabo: NÃO\nCorpo de bateria: SIM\n\nMulticabo: não \n\nChegada 2h antes\nLuz: 12 par LED");
  igual(d.achou, true);
  igual(d.equip, { mesa: "Yamaha QL1", multicabo: "NÃO", corpo: "SIM" });
  igual(d.resto, "Chegada 2h antes\nLuz: 12 par LED", "linha que não é sim/não fica no texto");
});

Deno.test("cabeçalho com carimbo, blocos repetidos e segunda mesa diferente", () => {
  const d = eqDoTexto("[01/02 10:00 · Fulana] Equipamentos do contratante:\nMesa de som: X32\n\nPalco 6x4\n\nEquipamentos do contratante:\nMesa de som: X32\nMesa de som: Yamaha CL5 (monitor)\nTapete para bateria: SIM\nKit de Percussao: sim");
  igual(d.equip, { mesa: "X32", tapete: "SIM", percussao: "SIM" });
  igual(d.resto, "Palco 6x4\n\nMesa: Yamaha CL5 (monitor)");
});

Deno.test("texto sem equipamento fica como está", () => {
  const t = "Status: CONFIRMADO\nMulticabo splitado: fornecedor fornece\nMesa de monitor: banda leva";
  const d = eqDoTexto(t);
  igual(d.achou, false);
  igual(d.resto, t);
});

Deno.test("normalizar: o texto vale por cima do que o show tinha; sem linhas, nada muda", () => {
  const atual = { equip: { multicabo: "SIM", luz: "NÃO" } };
  igual(eqNormalizar({ info: "Luz: SIM\nobs" }, atual), { info: "obs", equip: { multicabo: "SIM", luz: "SIM" } });
  igual(eqNormalizar({ info: "só texto" }, atual), { info: "só texto" }, "sem linhas não mexe em equip");
  igual(eqNormalizar({ info: "x", equip: { corpo: "s", inventado: "SIM", mesa: "" } }), { info: "x", equip: { corpo: "SIM" } }, "equip enviado é limpo");
  igual(eqNormalizar({ info: "Camarim: SIM", equip: {} }, atual), { info: "", equip: { camarim: "SIM" } }, "equip vazio enviado vale (a pessoa limpou)");
});

Deno.test("conversões e texto para a IA e a agenda Google", () => {
  const eq = eqPorChave({ "Luz": "SIM", "Mesa de som": "Midas M32", "Corpo de bateria": "não", "Nada": "SIM" });
  igual(eq, { mesa: "Midas M32", corpo: "NÃO", luz: "SIM" });
  igual(eqPorNome(eq), { "Mesa de som": "Midas M32", "Corpo de bateria": "NÃO", "Luz": "SIM" });
  igual(eqTexto(eq), "Equipamentos do contratante:\nMesa de som: Midas M32\nCorpo de bateria: NÃO\nLuz: SIM");
  igual(infoCompleto({ equip: eq, info: "Palco 8x5" }), eqTexto(eq) + "\n\nPalco 8x5");
  igual(infoCompleto({ equip: {}, info: "Palco 8x5" }), "Palco 8x5");
  const volta = eqDoTexto(infoCompleto({ equip: eq, info: "Palco 8x5" }));
  igual([volta.equip, volta.resto], [eq, "Palco 8x5"], "o que vai para a agenda Google volta igual");
});
