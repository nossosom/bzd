// Mesa de luz: item próprio do equipamento, nunca a "Mesa de som" (agenda/catalogo.js, que o servidor usa inteiro). Dados inventados.
// Rodar: deno test --config testes/deno-funcoes.json testes/mesa-luz.test.ts
import { eqDoTexto, eqNormalizar, eqPorChave, eqPorNome, ehMesaLuz, mesaLuzDoTexto, mesaSeparar } from "../supabase/functions/_shared/equip.ts";
import { igual } from "./igual.ts";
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

Deno.test("mesa de luz no campo da mesa de som vai para a Mesa de luz", () => {
  igual(eqPorNome({ mesa: "M.A", corpo: "SIM" }), { "Corpo de bateria": "SIM", "Mesa de luz": "M.A" });
  igual(eqPorNome({ mesa: "Behringer X32, grandMA2" }), { "Mesa de som": "Behringer X32", "Mesa de luz": "grandMA2" });
  igual(eqPorNome({ mesa: "grandMA2", mesaluz: "Avolites" }), { "Mesa de luz": "Avolites" }, "a Mesa de luz já marcada vale");
  igual(eqPorNome({ mesaluz: "mesa de luz" }), { "Mesa de luz": "SIM" }, "sem modelo é SIM");
  igual(eqPorChave({ "Mesa de som": "Yamaha CL5, Hog 4" }), { mesa: "Yamaha CL5", mesaluz: "Hog 4" });
});

Deno.test("linhas 'Mesa de som: grandMA' e 'Mesa de luz: ...' viram equipamento", () => {
  igual(eqDoTexto("Mesa de som: M.A\nMontagem às 18h"), { equip: { mesaluz: "M.A" }, resto: "Montagem às 18h", achou: true });
  igual(eqDoTexto("Mesa de som: Yamaha CL5, grandMA2"), { equip: { mesaluz: "grandMA2", mesa: "Yamaha CL5" }, resto: "", achou: true });
  igual(eqDoTexto("Mesa de luz: grandMA3 light\nMesa M.A. no comando"), { equip: { mesaluz: "grandMA3 light" }, resto: "Mesa M.A. no comando", achou: true });
  igual(eqDoTexto("Mesa de luz: NÃO").equip, { mesaluz: "NÃO" });
});

Deno.test("ao gravar, a mesa de luz fica confirmada no equipamento", () => {
  igual(eqNormalizar({ info: "obs", equip: { mesa: "grandMA3", corpo: "SIM" } }), { info: "obs", equip: { corpo: "SIM", mesaluz: "grandMA3" } });
  igual(eqNormalizar({ equip: { mesa: "Hog 4" } }, { info: "x" }), { equip: { mesaluz: "Hog 4" } });
  igual(eqNormalizar({ info: "— O que a casa tem —\nMesa de luz: Avolites Titan" }, { equip: { corpo: "SIM" } }), { info: "— O que a casa tem —", equip: { corpo: "SIM", mesaluz: "Avolites Titan" } }, "formulário do contratante");
});

Deno.test("mesa de luz citada num texto livre: o modelo, SIM ou nada", () => {
  const casos: [string, string][] = [
    ["Luz: 18 moving heads, 6 COBs, console GrandMA Command Wing e 2 máquinas de fumaça.", "GrandMA Command Wing"],
    ["• Mesa DMX Mini M.A. Command Wing: 1", "M.A. Command Wing"],
    ["Mesa M.A. no comando", "M.A."],
    ["Mesa de luz disponível", "SIM"],
    ["Mesa de luz pode ser a menor por causa do espaço", "SIM"],
    ["console ETC Eos Ti da casa", "ETC Eos Ti"],
    ["Contato: Fulano (Luz / LED) – 61 0000-0000", ""],
    ["Local: São Luís - MA", ""],
    ["Fornecedor leva PA, mesa, pedestais", ""],
    ["mesa M32 aceita", ""],
    ["Sistema de luz mantido da sexta-feira.", ""],
  ];
  for (const [t, m] of casos) igual(mesaLuzDoTexto(t), m, t);
});
