// Cartão de embarque mandado pela própria pessoa ("Mandar meu cartão"): regras sem banco, testadas em testes/cartao.test.ts.
// O cartão é sempre gravado em quem está logado; aqui só se decide se o cartão é mesmo dela e do voo certo.
import { nomeKey, nomePartes, type Pessoa } from "./nomes.ts";

export function vooNum(t: any) { return String(t || "").toUpperCase().replace(/\s+/g, "").replace(/^([A-Z0-9]{2})0*(\d)/, "$1$2").slice(0, 12); }

export function dataOk(d: any) { return /^\d{4}-\d{2}-\d{2}$/.test(String(d || "")) ? String(d) : ""; }

const dm = (d: string) => d.split("-").reverse().slice(0, 2).join("/");
const dias = (a: string, b: string) => Math.round((Date.parse(a + "T12:00:00Z") - Date.parse(b + "T12:00:00Z")) / 864e5);

// O que a IA leu do arquivo (resposta do Gemini, já limpa pelo servidor).
export type Lido = { cartao: boolean; passageiro: string; numero: string; data: string };

// Decide se o cartão lido pode ir para quem está logado (eu).
// voo: o trecho que a pessoa tocou, ou o que já existe com o mesmo número e data. show: o show de onde ela mandou.
// Nunca devolve outra pessoa: o dono é sempre eu.id. aprende = o nome impresso pode ser guardado como dela.
export function conferirMeuCartao(o: { eu: Pessoa; lido: Lido; equipe: Pessoa[]; aprendidos: Record<string, number>; voo?: { numero?: string; data?: string } | null; show?: { data?: string } | null; hoje: string }): { erro: string } | { dono: number; aprende: boolean } {
  const { eu, lido, equipe, aprendidos, voo, show, hoje } = o;
  if (!lido.cartao) return { erro: "Não achei um cartão de embarque nesse arquivo. Mande o cartão (o que tem o código de barras ou o QR), não a reserva nem o e-ticket." };
  const nome = String(lido.passageiro || "").trim();
  if (!nome) return { erro: "Não consegui ler o nome no cartão. Mande uma foto ou um print mais nítido." };
  const k = nomeKey(nome), dono = aprendidos[k];
  if (dono && dono !== eu.id) return { erro: `O cartão está no nome de ${nome}, que é outra pessoa da equipe. Ele não foi salvo. Cada um manda o próprio cartão.` };
  // sem nome aprendido: eu preciso ter mais partes do nome impresso que qualquer outra pessoa da equipe (Ana Silva não leva o cartão de Pedro Silva)
  const partes = nomePartes(nome, 3), pontos = (p: Pessoa) => { const t = new Set(nomePartes(p.nome, 3)); return partes.filter((w) => t.has(w)).length; };
  const meus = pontos(eu), melhorOutro = Math.max(0, ...equipe.filter((p) => p.id !== eu.id).map(pontos));
  if (dono !== eu.id && (meus === 0 || meus <= melhorOutro)) return { erro: `O nome no cartão (${nome}) não bate com o seu nome no app (${eu.nome}). Ele não foi salvo. Se o cartão é seu mesmo, peça para a produção mandar pelo Lançar uma vez: o app aprende seu nome impresso e da próxima vez você manda sozinho.` };
  const num = vooNum(lido.numero), data = dataOk(lido.data);
  if (!data) return { erro: "Não consegui ler a data do voo no cartão. Mande uma foto ou um print mais nítido." };
  if (data < hoje) return { erro: `Esse cartão é de um voo que já passou (${dm(data)}).` };
  if (voo && voo.data && (voo.data !== data || (voo.numero && num && vooNum(voo.numero) !== num))) return { erro: `Esse cartão é do voo ${num || "?"} de ${dm(data)}, e não do voo ${voo.numero || ""} de ${dm(voo.data)}. Confira se mandou o cartão certo.` };
  if (!voo && show && show.data && Math.abs(dias(data, show.data)) > 3) return { erro: `Esse cartão é de ${dm(data)}, longe da data do show (${dm(show.data)}). Confira se é o voo deste show.` };
  if (!num) return { erro: "Não consegui ler o número do voo no cartão. Mande uma foto ou um print mais nítido." };
  return { dono: eu.id, aprende: dono !== eu.id };
}
