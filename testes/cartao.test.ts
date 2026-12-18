// "Mandar meu cartão": cada pessoa manda o próprio cartão de embarque e ele nunca vai para outra pessoa.
// Regras em supabase/functions/_shared/cartao.ts e nomes.ts. Dados inventados.
// Rodar: deno test --config testes/deno-funcoes.json testes/cartao.test.ts
import { conferirMeuCartao, vooNum } from "../supabase/functions/_shared/cartao.ts";
import { acharPessoa, nomeKey } from "../supabase/functions/_shared/nomes.ts";
import { igual } from "./igual.ts";

const EQ = [{ id: 1, nome: "Ana Teste Silva" }, { id: 2, nome: "Pedro Silva" }, { id: 3, nome: "Neném" }, { id: 4, nome: "Bruno Exemplo" }];
const HOJE = "2030-03-10";
const CART = (passageiro: string, o: Record<string, unknown> = {}) => ({ cartao: true, passageiro, numero: "G3 1234", data: "2030-03-12", ...o });
const conf = (eu: number, lido: any, o: Record<string, unknown> = {}) => conferirMeuCartao({ eu: EQ.find((e) => e.id === eu)!, lido, equipe: EQ, aprendidos: {}, hoje: HOJE, ...o } as any);
const erro = (r: any) => "erro" in r;

Deno.test("o próprio cartão vai para quem mandou", () => {
  igual(conf(1, CART("SILVA/ANA MS")), { dono: 1, aprende: true });
  igual(conf(2, CART("PEDRO SILVA")), { dono: 2, aprende: true });
  igual(conf(4, CART("Bruno Exemplo")), { dono: 4, aprende: true });
});

Deno.test("não dá para gravar o cartão de outra pessoa", () => {
  igual(erro(conf(1, CART("PEDRO SILVA"))), true, "sobrenome igual não basta: o cartão é do Pedro");
  igual(erro(conf(2, CART("SILVA/ANA"))), true, "o cartão é da Ana");
  igual(erro(conf(4, CART("PEDRO SILVA"))), true, "nome de outra pessoa da equipe");
  igual(erro(conf(4, CART("FULANO DE FORA"))), true, "nome que não é de ninguém do app");
  // nome que a produção já ensinou como de outra pessoa
  const r = conf(3, CART("JOSE DA SILVA SANTOS"), { aprendidos: { [nomeKey("JOSE DA SILVA SANTOS")]: 2 } });
  igual(erro(r), true, "nome aprendido de outra pessoa");
  // mesmo se o pedido disser outra pessoa, a regra só conhece quem está logado: o dono é sempre eu
  const ok: any = conf(1, CART("ANA TESTE SILVA"));
  igual(ok.dono, 1);
});

Deno.test("apelido no app: vale o nome que a produção já ensinou", () => {
  igual(erro(conf(3, CART("JOSE SANTOS"))), true, "sem nome aprendido, Neném não leva o cartão");
  igual(conf(3, CART("JOSE SANTOS"), { aprendidos: { [nomeKey("JOSE SANTOS")]: 3 } }), { dono: 3, aprende: false });
});

Deno.test("só cartão de embarque, legível e do voo certo", () => {
  igual(erro(conf(1, { ...CART("ANA SILVA"), cartao: false })), true, "e-ticket não é cartão");
  igual(erro(conf(1, CART(""))), true, "sem nome");
  igual(erro(conf(1, CART("ANA SILVA", { data: "" }))), true, "sem data");
  igual(erro(conf(1, CART("ANA SILVA", { numero: "" }))), true, "sem número");
  igual(erro(conf(1, CART("ANA SILVA", { data: "2030-03-01" }))), true, "voo que já passou");
  igual(erro(conf(1, CART("ANA SILVA"), { voo: { numero: "LA 3300", data: "2030-03-12" } })), true, "outro voo");
  igual(erro(conf(1, CART("ANA SILVA"), { voo: { numero: "G31234", data: "2030-03-13" } })), true, "outra data");
  igual(erro(conf(1, CART("ANA SILVA"), { voo: { numero: "G3 01234", data: "2030-03-12" } })), false, "mesmo voo escrito diferente");
  igual(erro(conf(1, CART("ANA SILVA"), { show: { data: "2030-03-20" } })), true, "longe da data do show");
  igual(erro(conf(1, CART("ANA SILVA"), { show: { data: "2030-03-13" } })), false, "voo na véspera do show");
});

Deno.test("nome impresso acha a pessoa da equipe (Lançar)", () => {
  igual(acharPessoa("BRUNO EXEMPLO", EQ, {}), { id: 4, certeza: "nome" });
  igual(acharPessoa("SILVA", EQ, {}), { id: null, certeza: "" }, "duas pessoas com Silva");
  igual(acharPessoa("X Y", EQ, { "x y": 3 }), { id: 3, certeza: "aprendido" });
  igual(vooNum("g3 01234"), "G31234");
});
