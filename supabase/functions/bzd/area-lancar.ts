// Servidor do app BZD, área: voz (Falar) e revisão antes de salvar. A leitura de mensagem, print, PDF e conversa fica em area-ia.ts.
// Parte da função bzd (etapa 7: servidor por área). O index.ts confere quem chamou e passa para cá.
import { MESA_REGRA, infoCompleto } from "../_shared/equip.ts";
import { Ctx, REQ, db, hojeBR, out } from "./base.ts";
import { ULT_MOD, gemini } from "./ia.ts";

// Responde só às ações desta área; devolve null quando a ação é de outra área.
export async function areaLancar(c: Ctx): Promise<Response | null> {
  const { req, b, eu, admin, P, COMO, ip, _REQ } = c;
  switch (b.acao) {
      case "voz": {
        // Lançar por voz: o Gemini ouve o áudio (WAV 16 kHz feito no celular), transcreve e diz se é uma ação ou informação de show.
        const au = b.audio || {};
        if (typeof au.b64 !== "string" || au.b64.length < 2000) return out({ erro: "Não ouvi nada. Segure o botão e fale de novo." }, 400);
        if (au.b64.length > 7000000) return out({ erro: "Áudio longo demais. Fale até 1 minuto." }, 400);
        REQ.imgs = [{ mime: /^audio\/[a-z0-9.+-]+$/i.test(String(au.mime || "")) ? String(au.mime) : "audio/wav", b64: au.b64 }];
        const { data: pes } = await db.from("equipe").select("id,nome,perfil").eq("ativo", true).not("perfil", "is", null).order("nome");
        const pessoas = (pes || []).map((x: any) => ({ id: x.id, nome: x.nome }));
        const SETORES = ["Produção", "Capas", "Técnica", "Direção musical", "Banda"], TEMAS = ["Comunicação", "Horários", "Técnica", "Show"];
        const hoje = hojeBR(0), dsem = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"][new Date(hoje + "T12:00:00Z").getUTCDay()];
        const prompt = "Você é o assistente de produção da banda de samba BENZADEUS. O áudio anexo é uma pessoa da equipe falando no celular, em português do Brasil. Hoje é " + dsem + ", " + hoje + " (horário de Brasília).\n" +
          "1) Transcreva fielmente o que foi dito (corrija só pontuação; nomes de equipamento como estão).\n" +
          "2) Classifique: \"acao\" se for uma tarefa para alguém fazer (ex.: \"Raul tem que trocar o cabo do baixo até sexta\"), \"show\" se for informação sobre um show (data, local, horário, equipamento da casa, contato, hotel, transporte) ou \"nada\" se não der para entender.\n" +
          "3) Se for ação, preencha: texto (a tarefa curta, no infinitivo, sem o nome da pessoa e sem o prazo, ex.: \"Trocar o cabo do baixo\"), responsavel_id (o id da pessoa da lista abaixo que corresponde ao nome falado; aceite apelido ou só o primeiro nome; se não tiver certeza, null), responsavel_falado (o nome como foi dito), prazo_data (AAAA-MM-DD: \"até sexta\" = a próxima sexta a partir de hoje, \"amanhã\" = amanhã; sem prazo falado = null), prazo_texto (o prazo como foi dito, ou \"A definir\"), setor (um de: " + SETORES.join(", ") + ", o mais provável) e tema (um de: " + TEMAS.join(", ") + ").\n" +
          "Nunca invente pessoa, data ou equipamento que não foi dito. Linguagem neutra e inclusiva.\n" +
          "PESSOAS DA EQUIPE (id: nome): " + pessoas.map((x: any) => x.id + ": " + x.nome).join("; ") + "\n" +
          "RESPONDA SÓ com JSON: {\"transcricao\":\"...\",\"tipo\":\"acao|show|nada\",\"acao\":{\"texto\":\"\",\"responsavel_id\":null,\"responsavel_falado\":\"\",\"prazo_data\":null,\"prazo_texto\":\"\",\"setor\":\"\",\"tema\":\"\"}}";
        const r: any = await gemini(prompt);
        REQ.imgs = [];
        const tr = String((r && r.transcricao) || "").trim().slice(0, 4000);
        if (!tr) return out({ erro: "Não consegui entender o áudio. Fale mais perto do celular e tente de novo." }, 422);
        const tipo = ["acao", "show"].includes(r.tipo) ? r.tipo : "nada";
        let acao: any = null;
        if (tipo === "acao" && r.acao) {
          const a = r.acao, rid = pessoas.some((x: any) => String(x.id) === String(a.responsavel_id)) ? a.responsavel_id : null;
          acao = { texto: String(a.texto || tr).trim().slice(0, 300), responsavel_id: rid, responsavel_falado: String(a.responsavel_falado || "").slice(0, 60),
            prazo_data: /^\d{4}-\d{2}-\d{2}$/.test(String(a.prazo_data || "")) && String(a.prazo_data) >= hoje ? String(a.prazo_data) : null,
            prazo_texto: String(a.prazo_texto || "").slice(0, 120) || "A definir",
            setor: SETORES.includes(a.setor) ? a.setor : "Produção", tema: TEMAS.includes(a.tema) ? a.tema : "Show" };
        }
        return out({ transcricao: tr, tipo, acao, pessoas, setores: SETORES, temas: TEMAS, cria_acao: admin || (P.acoes || 0) >= 3 });
      }

      case "revisar": {
        // Toda entrada de texto do app passa por aqui antes de salvar: a IA corrige, organiza e põe cada coisa no lugar.
        // Não grava nada: devolve a sugestão para a pessoa conferir.
        const tipo = String(b.tipo || "texto").replace(/[^a-z_]/g, "").slice(0, 20) || "texto";
        const C0: Record<string, string> = {}, ROT: Record<string, string> = {};
        for (const [k, v] of Object.entries(b.campos || {})) {
          if (!/^[a-z_][a-z0-9_]{0,30}$/i.test(k)) continue;
          if (v == null || typeof v === "object") continue;
          C0[k] = String(v).slice(0, 8000);
          ROT[k] = String((b.rotulos || {})[k] || k).slice(0, 60);
        }
        const chaves = Object.keys(C0).slice(0, 14);
        if (!chaves.length || !chaves.some((k) => C0[k].trim())) return out({ campos: C0, notas: [], mudou: false });
        REQ.imgs = (Array.isArray(b.imagens) ? b.imagens : []).filter((i: any) => i && typeof i.b64 === "string" && i.b64.length < 6000000).slice(0, 4).map((i: any) => ({ mime: String(i.mime || "image/jpeg"), b64: i.b64 }));
        const hoje = hojeBR(0), dsem = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"][new Date(hoje + "T12:00:00Z").getUTCDay()];
        let sh: any = null;
        if (b.show_id) { const { data } = await db.from("shows").select("id,data,titulo,casa,inicio,fim,local,hotel,transporte,info,equip,horarios").eq("id", String(b.show_id)).maybeSingle(); sh = data; }
        const SETORES = ["Produção", "Capas", "Técnica", "Direção musical", "Banda"], TEMAS = ["Comunicação", "Horários", "Técnica", "Show"];
        const querAcao = tipo === "acao";
        let pessoas: any[] = [];
        if (querAcao) { const { data: pes } = await db.from("equipe").select("id,nome").eq("ativo", true).not("perfil", "is", null).order("nome"); pessoas = (pes || []).map((x: any) => ({ id: x.id, nome: x.nome })); }
        const ONDE: Record<string, string> = {
          show: "campos de um SHOW da agenda (título = nome do evento; casa = nome da casa de show, o lugar, que pode ser diferente do nome do evento: não troque um pelo outro; horários, endereço, hotel, transporte, informações técnicas). Em \"info\" vêm só as linhas novas que a pessoa escreveu: uma informação por linha, linguagem técnica correta (ex.: \"Dm7\" vira \"Yamaha DM7\", \"pá\" vira \"PA\"). Horários no formato HH:MM (21:30). Local: reconheça a casa mesmo com sigla ou erro de digitação (ex.: CCIB = CICB, Centro Internacional de Convenções do Brasil) comparando com os LOCAIS JÁ USADOS e use o nome igual ao da lista; nunca invente rua ou número. Se uma linha de info for na verdade horário do show, endereço ou hotel e o campo certo estiver na lista, mova para ele.",
          alerta: "um ALERTA de show (algo fora do normal naquele show). Uma ou duas frases claras e curtas.",
          contato: "um CONTATO da agenda da banda (técnico(a), fornecedor, produção, casa de show). Nome com iniciais maiúsculas; telefone brasileiro no formato (61) 99999-9999 (mantenha o DDD que veio; se vier sem DDD, deixe como está); função curta (ex.: \"Técnico(a) de som\", \"Produção\", \"Luz\"); empresa e cidade (Cidade/UF) arrumadas. Se a pessoa escreveu tudo num campo só (ex.: nome com telefone e empresa), separe cada coisa no campo certo, se esse campo estiver na lista.",
          ficha: "a FICHA TÉCNICA fixa de uma casa de show (equipamentos, PA, mesas, palco, energia, acesso). Uma informação por linha, nomes de equipamento corretos.",
          acao: "uma AÇÃO (tarefa da equipe). Texto curto no infinitivo, sem o nome da pessoa e sem o prazo (ex.: \"Trocar o cabo do baixo\"). Se o texto citar a pessoa ou o prazo e os campos responsavel_id ou prazo_data estiverem vazios na lista, preencha esses campos (responsavel_id = id da lista de pessoas; prazo_data AAAA-MM-DD; \"até sexta\" = próxima sexta a partir de hoje). Setor e tema: só sugira se estiverem vazios.",
          evolucao: "um registro de andamento de uma AÇÃO (o que foi feito). Frase clara e curta.",
          conversa: "uma mensagem de CONVERSA entre a equipe numa ação. Corrija só erros de digitação, acentos e pontuação; mantenha o jeito de falar e as menções com @.",
          pendencia: "a observação de um item do CHECKLIST de equipamentos (danificado, faltando, manutenção). Curta e técnica.",
          midia: "um item de MÍDIA SOCIAL do grupo de samba Benzadeus (post, ideia ou acervo). Corrija e organize; legenda com tom do grupo, sem inventar fatos, datas ou números; hashtags sem acento e em minúsculas.",
          texto: "um texto lançado no app da equipe.",
        };
        let LOCAIS: string[] = [];
        if (tipo === "show") { const { data: _l } = await db.from("shows").select("local").neq("status", "EXCLUIDO").not("local", "is", null).gte("data", hojeBR(-730)).limit(2000); LOCAIS = [...new Set((_l || []).map((x: any) => String(x.local || "").trim()).filter((x: string) => x.length >= 4))].slice(0, 160) as string[]; }
        const lista = chaves.map((k) => `- ${k} (${ROT[k]}): ${JSON.stringify(C0[k])}`).join("\n");
        const shTxt = (sh ? `SHOW: ${sh.data} · evento ${sh.titulo} · casa de show ${sh.casa || "?"} · início ${sh.inicio || "?"} fim ${sh.fim || "?"}${Object.entries(sh.horarios || {}).map(([k, v]) => ` · ${k} ${v}`).join("")} · local ${sh.local || "?"} · hotel ${sh.hotel || "-"}\nINFORMAÇÕES JÁ SALVAS NO SHOW (uma por linha; não repita):\n${infoCompleto(sh).slice(0, 2500)}` : "") + (LOCAIS.length ? "\nLOCAIS JÁ USADOS PELA BANDA: " + LOCAIS.join(" | ") : "");
        const prompt = `Você é o assistente de produção da banda de samba BENZADEUS (Brasil). Hoje é ${dsem}, ${hoje} (horário de Brasília). Escreva com linguagem de gênero neutra e inclusiva.
Uma pessoa da equipe (${eu.nome}) vai salvar ${ONDE[tipo] || ONDE.texto}
${b.contexto ? "CONTEXTO: " + String(b.contexto).slice(0, 600) + "\n" : ""}${shTxt}
${querAcao ? "PESSOAS DA EQUIPE (id: nome): " + pessoas.map((x) => x.id + ": " + x.nome).join("; ") + "\nSETORES: " + SETORES.join(", ") + "\nTEMAS: " + TEMAS.join(", ") + "\n" : ""}${REQ.imgs.length ? "Há " + REQ.imgs.length + " imagem(ns) anexada(s): leia o que estiver escrito nelas.\n" : ""}
REGRAS:
- Corrija ortografia, acentos, maiúsculas, pontuação e nomes técnicos. Organize (uma informação por linha quando for lista).
- Põe cada informação no campo certo da lista (se um campo tiver algo que é de outro campo da lista, mova).
- NUNCA invente nada (nome, número, data, horário, modelo, quantidade). NUNCA apague informação: tudo que a pessoa escreveu continua, só arrumado. Telefones, códigos, links e valores ficam exatamente iguais (só o formato do telefone pode mudar).
- Campo vazio continua vazio, a não ser que a informação esteja escrita em outro campo.
- Se estiver tudo certo, devolva igual.
- notas: até 3 frases bem curtas dizendo o que você mudou ou moveu (ex.: "Separei o telefone do nome."). Vazio se não mudou nada.
- avisos: até 2 frases curtas se algo parecer errado ou faltar (ex.: data no passado, telefone sem DDD). Vazio se nada.
- ${MESA_REGRA}
CAMPOS (chave (rótulo): valor):
${lista}

Responda só JSON: {"campos":{${chaves.map((k) => JSON.stringify(k) + ":\"...\"").join(",")}},"notas":[],"avisos":[]}
`;
        let r: any;
        // resposta estruturada: o Gemini é obrigado a devolver exatamente estes campos
        const S = (props: any, req?: string[]) => ({ type: "OBJECT", properties: props, ...(req ? { required: req } : {}) });
        const TX = { type: "STRING" }, LTX = { type: "ARRAY", items: TX };
        const sc: any = { campos: S(Object.fromEntries(chaves.map((k) => [k, TX])), chaves), notas: LTX, avisos: LTX };
        try { r = await gemini(prompt, { ...(["acao", "show", "contato", "ficha"].includes(tipo) ? { forte: true } : { medio: true }), schema: S(sc, ["campos"]) }); } finally { REQ.imgs = []; }
        const rc = (r && r.campos) || {};
        const C: Record<string, string> = {};
        for (const k of chaves) {
          let v = rc[k];
          if (v == null || typeof v === "object") v = C0[k];
          v = String(v).replace(/\r/g, "").replace(/[ \t]+\n/g, "\n").trim();
          // proteção: a IA não pode encolher demais um texto (seria perda de informação) nem esvaziar um campo cheio
          if (C0[k].trim() && !v) v = C0[k];
          if (C0[k].length > 40 && v.length < C0[k].length * 0.55) v = C0[k];
          C[k] = v.slice(0, 8000);
        }
        // números (telefone, valores) precisam continuar os mesmos
        const digs = (t: string) => (t.match(/\d{3,}/g) || []).map((x) => x.replace(/\D/g, ""));
        const todosAntes = chaves.map((k) => C0[k]).join(" ").replace(/[\s().-]/g, ""), todosDepois = chaves.map((k) => C[k]).join(" ").replace(/[\s().-]/g, "");
        for (const k of chaves) for (const d of digs(C[k])) if (d.length >= 4 && !todosAntes.includes(d)) { C[k] = C0[k]; break; }
        void todosDepois;
        const arr = (x: any, n: number) => (Array.isArray(x) ? x : []).map((t: any) => String(t || "").trim()).filter(Boolean).slice(0, n).map((t: string) => t.slice(0, 200));
        const mudou = chaves.some((k) => C[k].trim() !== C0[k].trim());
        const res: any = { campos: C, original: C0, notas: mudou ? arr(r && r.notas, 3) : [], avisos: arr(r && r.avisos, 2), mudou, modelo: ULT_MOD };
        if (tipo === "acao") {
          if ("responsavel_id" in C && C.responsavel_id && !pessoas.some((x: any) => String(x.id) === String(C.responsavel_id))) C.responsavel_id = C0.responsavel_id;
          if ("prazo_data" in C && C.prazo_data && !/^\d{4}-\d{2}-\d{2}$/.test(C.prazo_data)) C.prazo_data = C0.prazo_data;
          if ("setor" in C && C.setor && !SETORES.includes(C.setor)) C.setor = C0.setor;
          if ("tema" in C && C.tema && !TEMAS.includes(C.tema)) C.tema = C0.tema;
          res.pessoas = pessoas;
          res.mudou = chaves.some((k) => C[k].trim() !== C0[k].trim());
        }
        return out(res);
      }

  }
  return null;
}
