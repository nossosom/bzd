// Teste da IA com um PDF de verdade, pedido pelo fluxo "Testar a IA" do GitHub (só ele, ver github.ts).
// Copia o PDF que já está num show para a pasta de entrada da IA, roda a mesma leitura do app ("analisar")
// em ensaio (nada é gravado) e apaga a cópia. Devolve só o que serve para conferir a leitura sem expor dados
// no registro público do GitHub: equipamentos marcados, quais horários e campos da ficha vieram e quantos
// contatos e alertas, nunca nomes, telefones ou o texto do arquivo. A leitura inteira fica em ia_trabalhos (quem 0).
import { areaIA } from "../bzd/area-ia.ts";
import { db, hojeBR } from "../bzd/base.ts";

const CAMINHO = /^\d{4}-\d{2}-\d{2}-[a-z0-9-]{1,80}\/[a-z0-9-]{6,40}\.pdf$/;

export async function testarIA(b: any) {
  const cam = String(b?.caminho || "");
  if (!CAMINHO.test(cam)) return { erro: "Caminho de PDF inválido" };
  const { data: arq } = await db.from("show_arquivos").select("show_id").eq("caminho", cam).maybeSingle();
  if (!arq) return { erro: "Esse PDF não está em nenhum show" };
  const tmp = "ia/" + hojeBR(0).replace(/-/g, "") + "/teste-" + crypto.randomUUID().replace(/-/g, "").slice(0, 12) + ".pdf";
  const { error: ec } = await db.storage.from("bzd-pastas").copy(cam, tmp);
  if (ec) return { erro: "Não consegui copiar o PDF" };
  try {
    const t0 = Date.now();
    const r = await areaIA({
      req: new Request("https://teste.invalid"), b: { acao: "analisar", texto: "", arquivos: [{ caminho: tmp }], show_id: arq.show_id },
      eu: { nome: "Teste da IA (GitHub)", papel: "admin" }, admin: true, P: {}, COMO: null, ip: "github", _REQ: t0, ensaio: true,
    });
    const o = r ? await r.json() : { erro: "sem resposta" };
    // a leitura inteira fica no banco (ia_trabalhos, só o servidor lê); o registro público do GitHub mostra só o resumo
    const { data: tb } = await db.from("ia_trabalhos").insert({ quem: 0, autor: "Teste da IA (GitHub)", show_id: arq.show_id, estado: o.erro ? "erro" : "pronto", resultado: o, erro: o.erro || null }).select("id").single();
    return {
      show: arq.show_id, trabalho: tb?.id, tentativas: o.tentativas, segundos: Math.round((Date.now() - t0) / 1000), modelo: o.modelo, erro: o.erro, viagem: !!o.viagem,
      itens: (o.itens || []).map((i: any) => ({
        show_id: i.show_id, equip: i.equip || {}, horarios: Object.keys(i.horarios || {}).filter((k) => i.horarios[k]),
        ficha: Object.keys(i.ficha || {}).filter((k) => i.ficha[k]), contatos: (i.contatos || []).length, alertas: (i.alertas || []).length,
        inicio: !!i.inicio, endereco: !!i.endereco, hotel: !!i.hotel, transporte: !!i.transporte,
      })),
    };
  } finally {
    await db.storage.from("bzd-pastas").remove([tmp]);
  }
}
