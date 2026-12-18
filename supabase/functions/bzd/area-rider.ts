// Servidor do app BZD, área: Rider da banda e rider da casa.
// Parte da função bzd (etapa 7: servidor por área). O index.ts confere quem chamou e passa para cá.
import { Ctx, REQ, db, out } from "./base.ts";
import { MODELO, gemini } from "./ia.ts";

// Responde só às ações desta área; devolve null quando a ação é de outra área.
export async function areaRider(c: Ctx): Promise<Response | null> {
  const { req, b, eu, admin, P, COMO, ip, _REQ } = c;
  switch (b.acao) {
      case "rider_casa": {
        const { data: sh } = await db.from("shows").select("id,data,titulo,local,info").eq("id", String(b.show_id || "")).maybeSingle();
        if (!sh) return out({ erro: "Escolha o show." }, 400);
        REQ.imgs = (Array.isArray(b.arquivos) ? b.arquivos : []).filter((i: any) => i && typeof i.b64 === "string" && i.b64.length < 12000000 && /^(image\/(jpeg|png|webp)|application\/pdf)$/.test(String(i.mime || ""))).slice(0, 4).map((i: any) => ({ mime: String(i.mime), b64: i.b64 }));
        if (!REQ.imgs.length) return out({ erro: "Mande o PDF ou a foto do rider da casa." }, 400);
        const { data: rd } = await db.from("rider").select("dados").eq("id", "bzd").maybeSingle();
        if (!rd || !rd.dados) return out({ erro: "O rider da banda ainda não está no app." }, 400);
        const prompt = `Escreva com linguagem de gênero neutra e inclusiva. Você é da produção técnica da banda Benzadeus (Brasil).
Show: ${sh.data} · ${sh.titulo} · ${sh.local || ""}.
Os ARQUIVOS anexados são o rider técnico / ficha técnica da CASA (o que o local ou o fornecedor oferece). Leia tudo: PA, mesas (FOH e monitor), monitoração (in-ear, side, spot), microfones, direct box, pedestais, multicabo e vias, praticáveis, palco (medidas, pé-direito), energia, luz, LED, camarim, backline.
Compare com o NOSSO RIDER (JSON abaixo: input list, saídas de monitor, bandejas e resumo de PA/luz/palco).
Liste SÓ o que a casa NÃO atende ou não deixa claro, cada um como uma ação curta para a produção resolver antes do show (ex.: "Pedir 4 vias de in-ear a mais: a casa tem 8, precisamos de 12").
Regras: use só o que está escrito nos arquivos e no nosso rider; nunca invente marca, modelo ou quantidade. Se a casa não cita um item que precisamos, é "confirmar com a casa". Quando a casa atende, não liste. Agrupe itens parecidos numa ação só. No máximo 12 ações, as mais importantes primeiro.
setor de cada ação: "Técnica" (som, luz, palco, energia, backline) ou "Produção" (camarim, horários, logística).

NOSSO RIDER:
${JSON.stringify(rd.dados).slice(0, 20000)}

Também monte a FICHA da casa só com o que está escrito nos arquivos (marca, modelo e quantidade como aparecem; campo vazio quando o arquivo não fala): pa (sistema de PA, subs, processador), mesa (mesas de SOM de FOH e monitor; mesa de luz, como grandMA, Avolites, ChamSys ou Hog, vai em outros), monitores (in-ear, side, spots, vias), energia (voltagem, quadro, gerador), outros (palco, microfones, backline, luz, camarim, o que mais for útil).

Responda só JSON: {"casa":"nome da casa ou do fornecedor, se aparecer","resumo":"1 frase: o que a casa oferece de principal","ficha":{"pa":"","mesa":"","monitores":"","energia":"","outros":""},"atende":["até 6 pontos curtos que a casa atende"],"faltas":[{"acao":"ação curta, com o número quando houver","porque":"o que a casa tem x o que precisamos, curto","setor":"Técnica|Produção","tipo":"falta|confirmar"}]}`;
        const r: any = await gemini(prompt);
        const faltas = (Array.isArray(r && r.faltas) ? r.faltas : []).map((f: any) => ({ acao: String(f.acao || "").trim().slice(0, 160), porque: String(f.porque || "").trim().slice(0, 200), setor: f.setor === "Produção" ? "Produção" : "Técnica", tipo: f.tipo === "confirmar" ? "confirmar" : "falta" })).filter((f: any) => f.acao).slice(0, 12);
        const fr = (r && r.ficha) || {};
        const ficha = Object.fromEntries(["pa", "mesa", "monitores", "energia", "outros"].map((k) => [k, String(fr[k] || "").trim().slice(0, 800)]));
        return out({ show: { id: sh.id, data: sh.data, titulo: sh.titulo }, ficha, casa: String((r && r.casa) || "").slice(0, 80), resumo: String((r && r.resumo) || "").slice(0, 300), atende: (Array.isArray(r && r.atende) ? r.atende : []).map(String).slice(0, 6), faltas, modelo: MODELO });
      }

      case "rider_get": {
        const { data } = await db.from("rider").select("dados,atualizado_em,atualizado_por").eq("id", "bzd").maybeSingle();
        return out({ rider: data || null });
      }

      case "rider_hist": {
        const { data } = await db.from("rider_hist").select("id,quando,autor,pedido,resumo").order("id", { ascending: false }).limit(30);
        return out({ hist: data || [] });
      }

      case "rider_salvar":

      case "rider_restaurar": {
        let dados = b.dados, resumo = String(b.resumo || "").slice(0, 2000), pedido = String(b.pedido || "").slice(0, 4000);
        if (b.acao === "rider_restaurar") {
          const { data: h } = await db.from("rider_hist").select("dados,quando").eq("id", b.id).maybeSingle();
          if (!h) return out({ erro: "Versão não encontrada" }, 404);
          dados = h.dados; resumo = "Voltou para a versão de " + new Date(h.quando).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" }); pedido = "";
        }
        if (!dados || !Array.isArray(dados.input) || !Array.isArray(dados.output) || !Array.isArray(dados.bandejas) || typeof dados.resumo !== "object") return out({ erro: "Rider inválido" }, 400);
        const { error } = await db.from("rider").upsert({ id: "bzd", dados, atualizado_em: new Date().toISOString(), atualizado_por: eu.nome });
        if (error) throw error;
        await db.from("rider_hist").insert({ autor: eu.nome, pedido, resumo: resumo || "Rider atualizado", dados });
        return out({ ok: true });
      }

      case "rider_ia": {
        const pedido = String(b.pedido || "").trim().slice(0, 6000);
        if (!pedido && !(b.imagens || []).length) return out({ erro: "Escreva o que quer mudar" }, 400);
        REQ.imgs = (Array.isArray(b.imagens) ? b.imagens : []).filter((i: any) => i && typeof i.b64 === "string" && i.b64.length < 12000000).slice(0, 4).map((i: any) => ({ mime: String(i.mime || "image/jpeg"), b64: i.b64 }));
        const { data: rd } = await db.from("rider").select("dados").eq("id", "bzd").maybeSingle();
        const atual = (rd && rd.dados) || b.atual;
        if (!atual) return out({ erro: "Rider ainda não carregado" }, 400);
        const prompt = "Escreva com linguagem de gênero neutra e inclusiva, que contemple mulheres (ex.: técnico(a), produtor(a), a equipe técnica, a produção). Você é o assistente de produção técnica da banda de samba/pagode BENZADEUS. Abaixo está o rider técnico atual em JSON e um pedido da equipe técnica (pode vir com imagens ou PDF anexos, como rider/mapa de palco de uma casa de show).\n\n" +
          "ESQUEMA DO JSON (mantenha exatamente):\n" +
          "- input: lista de [canal (número), nome (MAIÚSCULAS como os outros), microfone/fonte (ex.: \"Shure SM57\", \"Sem Fio\" para sem fio, \"Linha\", \"Linha / DI\"), fixação (\"Clamp\", \"Pedestal Grande\", \"Pedestal Médio\", \"Direto\", \"Linha\"), grupo (um de: BATERIA, PERCUSSÃO, HARMONIA, TECLADO/VS, VOZES, COMUNICAÇÃO, CLICK/TIME)]. Ordenada pelo canal, sem canal repetido.\n" +
          "- output: lista de [via (número), descrição, tipo (\"IN EAR\", \"POWER PLAY\" ou variação como \"IN EAR (3 bodypacks)\")].\n" +
          "- bandejas: lista de {nome: \"Bandeja N · Descrição (X vias)\", ch: [[rótulo curto, canal do input]]}. Canais sem fio não entram nas bandejas. Se mudar canais no input, atualize as bandejas para continuarem batendo (rótulo e número), e o (X vias) do nome.\n" +
          "- resumo: {pa_texto, pa: [[rótulo, valor]], palco: [[rótulo, valor]], backline: [[qtd com 2 dígitos, descrição]], luz_texto (trecho entre *asteriscos* aparece em destaque), luz: [[qtd, descrição]], diretrizes: [texto], contatos: [[nome · função, telefone]]}.\n\n" +
          "REGRAS:\n- Faça SOMENTE o que foi pedido; não invente nem altere outros itens.\n- Se o pedido for só uma pergunta ou análise (ex.: comparar com o rider de uma casa, ver o que falta), NÃO altere: devolva \"dados\": null e responda em \"resposta\".\n- Se algo for ambíguo, faça a interpretação mais provável e diga em \"resposta\".\n- Português do Brasil.\n\n" +
          "RESPONDA SÓ com JSON: {\"dados\": <rider completo já alterado, ou null>, \"mudancas\": [\"frase curta de cada mudança\"], \"resposta\": \"explicação curta para o técnico\"}\n\n" +
          "RIDER ATUAL:\n" + JSON.stringify(atual) + "\n\nPEDIDO:\n" + (pedido || "(veja os anexos)");
        const r: any = await gemini(prompt);
        let dados = r && r.dados;
        if (dados && (!Array.isArray(dados.input) || !Array.isArray(dados.output) || !Array.isArray(dados.bandejas) || typeof dados.resumo !== "object")) dados = null;
        return out({ dados: dados || null, mudancas: Array.isArray(r && r.mudancas) ? r.mudancas : [], resposta: String((r && r.resposta) || ""), modelo: MODELO });
      }
  }
  return null;
}
