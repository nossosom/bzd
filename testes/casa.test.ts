// Testes da casa de show (supabase/functions/_shared/casa.ts). Dados inventados.
// Rodar: deno test --config testes/deno-funcoes.json testes/casa.test.ts
import { casaKey, casaNome, casaPalpite, cidadeDe, enderecoCompleto } from "../supabase/functions/_shared/casa.ts";
import { igual } from "./igual.ts";

Deno.test("palpite: nome do lugar no começo do local vale mais que o nome do evento", () => {
  igual(casaPalpite("Festa da Firma – Brasília/DF", "Bar do Lago, Brasília/DF"), "Bar do Lago");
  igual(casaPalpite("Aniversário 30 anos – Goiânia/GO", "Espaço Jardim, Goiânia/GO"), "Espaço Jardim");
  igual(casaPalpite("Casa Azul – Recife/PE", "Casa Azul, Recife/PE"), "Casa Azul");
  igual(casaPalpite("Evento X – Brasília/DF", "Galpão 9, Ala Norte, Brasília/DF"), "Galpão 9, Ala Norte");
  igual(casaPalpite("Evento Y – Brasília/DF", "Quiosque da praia"), "Quiosque da praia");
  igual(casaPalpite("Evento Z – Brasília/DF", "Clube Sol, Brasília/DF texto solto depois"), "Clube Sol");
});

Deno.test("palpite: sem lugar no local, usa o título; sem lugar em nenhum, fica vazio", () => {
  igual(casaPalpite("Bar Central – Natal/RN", "Natal/RN"), "Bar Central");
  igual(casaPalpite("Bar Central – Natal/RN", ""), "Bar Central");
  igual(casaPalpite("Clube Mar - Rio de Janeiro/RJ", "Av. Atlântica, 100 - Copacabana, Rio de Janeiro - RJ, 22000-000"), "Clube Mar");
  igual(casaPalpite("Fulano – Corporativo – Brasília/DF", "Corporativo, Brasília/DF"), "Fulano");
  igual(casaPalpite("Corporativo", "Setor Norte, Brasília/DF"), "Setor Norte");
  igual(casaPalpite("Salvador/BA", "Salvador/BA"), "");
  igual(casaPalpite("Recesso – Brasília/DF", "Recesso, Brasília/DF"), "");
  igual(casaPalpite("RECESSO Banda", ""), "");
  igual(casaPalpite("Reunião Geral – Brasília/DF", "Reunião Geral, Brasília/DF"), "");
  igual(casaPalpite("Show – Brasília/DF", "local a definir"), "");
});

Deno.test("chave e nome: campo casa manda; show sem o campo usa o começo do título", () => {
  igual(casaNome({ titulo: "Noite Especial – Brasília/DF", casa: "Bar do Lago" }), "Bar do Lago");
  igual(casaKey({ titulo: "Noite Especial – Brasília/DF", casa: "Bár  do LAGO" }), "bar do lago");
  igual(casaNome({ titulo: "Bar do Lago – Brasília/DF" }), "Bar do Lago");
  igual(casaNome({ titulo: "Bar do Lago – Brasília/DF", casa: "" }), "");
  igual(cidadeDe({ titulo: "Noite – Brasília/DF", local: "" }), "Brasília/DF");
  igual(cidadeDe({ titulo: "Noite", local: "Bar, Goiânia/GO" }), "Goiânia/GO");
});

Deno.test("endereço completo: só a cidade não leva o Waze a lugar nenhum", () => {
  igual([{ local: "Cidade Teste/ZZ" }, { local: "Salão Inventado, Cidade Teste/ZZ" }, { local: "Rua Inventada, 10 – Cidade Teste/ZZ" }, { local: "" }, { local: "Local a definir" }].map(enderecoCompleto), [false, true, true, false, false]);
});
