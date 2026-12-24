// Servidor do app BZD, área: leitura da IA em segundo plano (ia_ler, ia_trabalho).
// 23/12/2026, pedido do Artur: "Eu possa sair da tela de IA, ir para outras telas, e quando eu voltar, ele está lá
// ainda lendo". ia_ler grava o trabalho (com a mensagem inteira em `entrada`), responde na hora com o número e roda a
// mesma leitura do "analisar" em EdgeRuntime.waitUntil; ia_trabalho diz como anda.
//
// 24/12/2026, lição: a leitura de um texto colado travou. O servidor que pegou o pedido já estava ligado havia um
// minuto (o aviso de "ping" de todo minuto acorda um), e o Supabase desliga cada servidor pelo tempo de parede
// (WallClockTime): a leitura morreu no meio, sem gravar nada, e ficou "lendo" até os 7 min. Por isso:
// - a leitura bate o ponto (`batida`) a cada 10 s; sem batida há 35 s, quem perguntar retoma a leitura no servidor
//   dele, com a mesma mensagem guardada em `entrada` (até 3 tentativas, até 10 min do pedido);
// - passou disso, vira erro com o motivo, a data de atualização e a mensagem de volta, para reenviar com um toque;
// - o motivo vai em `motivo`, nunca em `erro`: BZD.chamar trata `erro` como falha da chamada e a tela ficava
//   perguntando para sempre, mostrando "lendo" (era isso que prendia a tela).
import { Ctx, db, out } from "./base.ts";
import { areaIA } from "./area-ia.ts";
import { GLOG } from "./ia.ts";

const BATIDA = 10000, PARADA = 35000, TENTATIVAS = 3, MAXIMO = 10 * 60000;

/** a mensagem que chegou, sem as fotos em base64 (essas vão antes para o armazenamento) */
function entradaDe(b: any) {
  return {
    texto: String(b.texto || "").slice(0, 200000),
    arquivos: (Array.isArray(b.arquivos) ? b.arquivos : []).slice(0, 4),
    arquivos_nomes: (Array.isArray(b.arquivos_nomes) ? b.arquivos_nomes : []).slice(0, 8),
    show_id: b.show_id ? String(b.show_id).slice(0, 80) : undefined,
  };
}

/** roda a leitura (tentativa n) em segundo plano; só a tentativa que ainda vale grava o fim */
function rodar(c: Ctx, id: string, entrada: any, n: number, imagens?: unknown) {
  const agora = () => new Date().toISOString();
  const vale = () => db.from("ia_trabalhos").update({ batida: agora() }).eq("id", id).eq("estado", "lendo").eq("tentativas", n);
  const bate = setInterval(() => { vale().then(() => {}, () => {}); }, BATIDA);
  const fim = (o: Record<string, unknown>) => db.from("ia_trabalhos").update({ ...o, atualizado_em: agora(), batida: agora() }).eq("id", id).eq("estado", "lendo").eq("tentativas", n);
  const tarefa = (async () => {
    try {
      const r = await areaIA({ ...c, b: { ...entrada, imagens, acao: "analisar" }, _REQ: Date.now() });
      const j: any = r ? await r.json() : { erro: "A leitura não respondeu." };
      await fim(j.erro ? { estado: "erro", erro: String(j.erro).slice(0, 500) } : { estado: "pronto", resultado: j });
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      await fim({ estado: "erro", erro: msg.slice(0, 500) });
      try { await db.from("erros").insert({ funcao: "bzd", acao: "ia_ler", usuario: c.eu.nome, msg: (msg + " · tentativa " + n + " · " + GLOG.slice(-12).join(" | ")).slice(0, 2000) }); } catch (_) { /* sem log */ }
    } finally { clearInterval(bate); }
  })();
  const ER = (globalThis as any).EdgeRuntime;
  if (ER && typeof ER.waitUntil === "function") ER.waitUntil(tarefa); else return tarefa;
}

export async function areaIAFundo(c: Ctx): Promise<Response | null> {
  const { b, eu, admin } = c;
  switch (b.acao) {
    case "ia_ler": {
      await db.from("ia_trabalhos").delete().lt("criado_em", new Date(Date.now() - 7 * 864e5).toISOString());
      const entrada = entradaDe(b);
      const { data: t, error } = await db.from("ia_trabalhos").insert({ quem: eu.id, autor: eu.nome, show_id: entrada.show_id || null, entrada }).select("id").single();
      if (error || !t) throw new Error("Não consegui começar a leitura: " + (error?.message || "sem resposta"));
      await rodar(c, t.id, entrada, 1, b.imagens);
      return out({ trabalho: t.id });
    }

    case "ia_trabalho": {
      // como anda uma leitura em segundo plano; só quem pediu (ou admin) vê o resultado
      const id = String(b.id || "");
      if (!/^[0-9a-f-]{36}$/.test(id)) return out({ erro: "Leitura não encontrada." }, 404);
      const { data: t } = await db.from("ia_trabalhos").select("id,quem,estado,resultado,erro,criado_em,batida,tentativas,show_id,entrada").eq("id", id).maybeSingle();
      if (!t || (t.quem !== eu.id && !admin)) return out({ erro: "Leitura não encontrada." }, 404);
      const n = t.tentativas || 1, idade = Date.now() - new Date(t.criado_em).getTime();
      if (t.estado === "lendo" && Date.now() - new Date(t.batida || t.criado_em).getTime() > PARADA) {
        // a leitura parou (o servidor dela foi desligado): retoma aqui, com a mesma mensagem, ou desiste com o motivo
        if (t.quem === eu.id && t.entrada && n < TENTATIVAS && idade < MAXIMO) {
          const agora = new Date().toISOString();
          const { data: pego } = await db.from("ia_trabalhos").update({ tentativas: n + 1, batida: agora, atualizado_em: agora }).eq("id", id).eq("estado", "lendo").eq("tentativas", n).select("id");
          if (pego && pego.length) rodar(c, id, t.entrada, n + 1);
        } else {
          t.estado = "erro";
          t.erro = n >= TENTATIVAS ? "A leitura parou no meio " + n + " vezes. Mande de novo daqui a pouco." : "A leitura parou no meio. Mande de novo.";
          await db.from("ia_trabalhos").update({ estado: "erro", erro: t.erro, atualizado_em: new Date().toISOString() }).eq("id", id).eq("estado", "lendo");
        }
      }
      const e: any = t.entrada || {};
      return out({
        estado: t.estado, motivo: t.estado === "erro" ? (t.erro || "A leitura parou.") : "",
        resultado: t.estado === "pronto" ? t.resultado : null, show_id: t.show_id || "", desde: t.criado_em,
        tentativa: t.estado === "lendo" ? n : undefined,
        // a mensagem volta para a tela quando a leitura falha: um toque e ela vai de novo, sem colar outra vez
        texto: t.estado === "erro" ? String(e.texto || "") : undefined,
        arquivos: t.estado === "erro" ? (e.arquivos || []) : undefined,
      });
    }
  }
  return null;
}
