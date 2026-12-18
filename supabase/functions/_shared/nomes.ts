// Nomes de pessoas: chave sem acento e quem da equipe é dono de um nome impresso (passagem, cartão de embarque).
// Sem banco: testado em testes/cartao.test.ts.

export function nomeKey(t: any) { return String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim(); }

const LIGA = new Set(["da", "de", "do", "das", "dos", "del", "van", "von", "e", "mr", "mrs", "ms", "sr", "sra", "srta"]);

// partes do nome que contam para achar a pessoa ("SILVA/JOAO MR" -> silva, joao)
export function nomePartes(t: any, min = 4): string[] {
  return nomeKey(t).replace(/\(.*?\)/g, " ").split(/[^a-z0-9]+/).filter((w) => w.length >= min && !LIGA.has(w));
}

export type Pessoa = { id: number; nome: string };

// Quem da equipe é o nome impresso: primeiro o que a produção já ensinou (voo_nomes), depois uma parte do nome que só uma pessoa tem.
export function acharPessoa(impresso: any, equipe: Pessoa[], aprendidos: Record<string, number>): { id: number | null; certeza: "" | "aprendido" | "nome" } {
  const k = nomeKey(impresso);
  if (k && aprendidos[k] && equipe.some((e) => e.id === aprendidos[k])) return { id: aprendidos[k], certeza: "aprendido" };
  const tp = nomePartes(impresso), hits = equipe.filter((e) => { const t = new Set(nomePartes(e.nome)); return tp.some((w) => t.has(w)); });
  return hits.length === 1 ? { id: hits[0].id, certeza: "nome" } : { id: null, certeza: "" };
}
