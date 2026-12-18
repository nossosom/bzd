// Mesa de luz nunca vira "Mesa de som" (supabase/functions/_shared/equip.ts e agenda/catalogo.js). Dados inventados.
// Rodar: deno test --config testes/deno-funcoes.json testes/mesa-luz.test.ts
import { eqDoTexto, eqNormalizar, eqPorNome, ehMesaLuz, mesaSeparar } from "../supabase/functions/_shared/equip.ts";
import "../agenda/catalogo.js";
import { igual } from "./igual.ts";

const CAT = (globalThis as any).BZD_CAT;
const LUZ = ["M.A", "MA", "Mesa M.A. no comando", "grandMA2", "GrandMA3 Light", "MA onPC", "dot2", "Avolites Tiger Touch", "Avolites Titan", "ChamSys MagicQ MQ80", "Hog 4", "Road Hog", "ETC Eos", "Jands Vista", "Mesa de luz Pilot 2000", "console de iluminação"];
const SOM = ["Behringer X32", "M32", "Midas M32, Yamaha DM3", "Yamaha CL5 (monitor) e DM7 (PA)", "Allen & Heath SQ7", "Allen & Heath Avantis", "Digico SD8", "Yamaha DM7 Compact ou Behringer M32", "Soundcraft Vi3000", "Yamaha"];

Deno.test("mesas de luz conhecidas são de luz; mesas de som não", () => {
  for (const t of LUZ) igual(ehMesaLuz(t), true, t);
  for (const t of SOM) igual(ehMesaLuz(t), false, t);
});

Deno.test("separa som de luz e deixa o texto de som como veio", () => {
  igual(mesaSeparar("Yamaha CL5, grandMA2"), { som: "Yamaha CL5", luz: "grandMA2" });
  igual(mesaSeparar("Yamaha CL5 e Avolites Titan"), { som: "Yamaha CL5", luz: "Avolites Titan" });
  igual(mesaSeparar("M.A"), { som: "", luz: "M.A" });
  igual(mesaSeparar("Yamaha CL5 (monitor) e DM7 (PA)"), { som: "Yamaha CL5 (monitor) e DM7 (PA)", luz: "" });
});

Deno.test("a mesa de luz nunca fica no campo da mesa de som", () => {
  igual(eqPorNome({ mesa: "M.A", corpo: "SIM" }), { "Corpo de bateria": "SIM" });
  igual(eqPorNome({ mesa: "Behringer X32, grandMA2" }), { "Mesa de som": "Behringer X32" });
});

Deno.test("linha 'Mesa de som: grandMA' vira 'Mesa de luz' nas informações", () => {
  igual(eqDoTexto("Mesa de som: M.A\nMontagem às 18h"), { equip: {}, resto: "Mesa de luz: M.A\nMontagem às 18h", achou: true });
  igual(eqDoTexto("Mesa de som: Yamaha CL5, grandMA2"), { equip: { mesa: "Yamaha CL5" }, resto: "Mesa de luz: grandMA2", achou: true });
  igual(eqDoTexto("Mesa de som: M.A\nMesa M.A. no comando").resto, "Mesa M.A. no comando", "não repete o que o texto já diz");
});

Deno.test("equip enviado com mesa de luz: sai do campo e vai para as informações", () => {
  igual(eqNormalizar({ info: "obs", equip: { mesa: "grandMA3", corpo: "SIM" } }), { info: "obs\nMesa de luz: grandMA3", equip: { corpo: "SIM" } });
  igual(eqNormalizar({ info: "console grandMA3 da casa", equip: { mesa: "grandMA3" } }), { info: "console grandMA3 da casa", equip: {} });
  igual(eqNormalizar({ equip: { mesa: "Hog 4" } }, { info: "x" }), { equip: {}, info: "x\nMesa de luz: Hog 4" });
});

Deno.test("app e servidor decidem igual", () => {
  for (const t of [...LUZ, ...SOM, "Yamaha CL5, grandMA2", "SIM", "não", ""]) {
    igual(CAT.ehMesaLuz(t), ehMesaLuz(t), t);
    igual(CAT.mesaSeparar(t), mesaSeparar(t), t);
  }
});
