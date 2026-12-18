// Servidor do app BZD, área: Lançar com IA: voz, revisão antes de salvar e leitura de conversa.
// Parte da função bzd (etapa 7: servidor por área). O index.ts confere quem chamou e passa para cá.
import { EQ_LE_IA, EQ_MESAS, EQ_NOMES, EQ_NOMES_SIM_NAO } from "../_shared/catalogo.ts";
import { MESA_REGRA, eqPorChave, eqPorNome, infoCompleto, mesaLuzDoTexto } from "../_shared/equip.ts";
import { Ctx, REQ, db, hhmm, hojeBR, out } from "./base.ts";
import { GLOG, MODELO_FORTE, ULT_MOD, gemini } from "./ia.ts";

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
        const EQ_ITENS = EQ_NOMES;
        const querAcao = tipo === "mural" || tipo === "acao";
        let pessoas: any[] = [];
        if (querAcao) { const { data: pes } = await db.from("equipe").select("id,nome").eq("ativo", true).not("perfil", "is", null).order("nome"); pessoas = (pes || []).map((x: any) => ({ id: x.id, nome: x.nome })); }
        const ONDE: Record<string, string> = {
          mural: "uma mensagem para o MURAL de um show (a equipe lê). Corrija o texto e mantenha o tom de quem escreveu. Além disso, veja se a mensagem traz informação que deve ir para o SHOW (horário do show, endereço, hotel, nome do evento, equipamento que o contratante tem ou não tem, montagem, passagem, contato técnico, outra informação técnica) e se traz uma TAREFA para alguém fazer.",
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
        if (tipo === "mural" || tipo === "show") { const { data: _l } = await db.from("shows").select("local").neq("status", "EXCLUIDO").not("local", "is", null).gte("data", hojeBR(-730)).limit(2000); LOCAIS = [...new Set((_l || []).map((x: any) => String(x.local || "").trim()).filter((x: string) => x.length >= 4))].slice(0, 160) as string[]; }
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

Responda só JSON: {"campos":{${chaves.map((k) => JSON.stringify(k) + ":\"...\"").join(",")}},"notas":[],"avisos":[]${tipo === "mural" ? `,"show":{"titulo":"nome do evento só se a mensagem disser explicitamente, senão vazio","inicio":"horário de início do SHOW em HH:MM (não da passagem) só se dito, senão vazio; show depois da meia-noite continua na data da noite","fim":"HH:MM ou vazio","local":"local do show para o Waze se dito: se for uma casa dos LOCAIS JÁ USADOS (mesmo escrita com sigla ou erro), copie igual à lista; senão nome oficial e cidade/UF; nunca invente rua ou número; senão vazio","hotel":"","remover":["linha EXATA das informações já salvas que ficou errada ou velha por causa desta mensagem (ex.: horário antigo); senão vazio"],"equipamentos":{"Item":"SIM|NÃO ou modelo para Mesa de som"},"info":["linhas técnicas novas para as informações do show: montagem, passagem, PA, monitor, palco, energia, contato técnico etc.; não repita o que já está salvo"]},"acao":{"texto":"tarefa no infinitivo se a mensagem pedir que alguém faça algo, senão vazio","responsavel_id":null,"prazo_data":null,"prazo_texto":"","setor":"","tema":""}` : ""}}
${tipo === "mural" ? "Itens de equipamento possíveis: " + EQ_ITENS.join(", ") + ". Só inclua item citado claramente para este show." : ""}`;
        let r: any;
        // resposta estruturada: o Gemini é obrigado a devolver exatamente estes campos
        const S = (props: any, req?: string[]) => ({ type: "OBJECT", properties: props, ...(req ? { required: req } : {}) });
        const TX = { type: "STRING" }, LTX = { type: "ARRAY", items: TX };
        const sc: any = { campos: S(Object.fromEntries(chaves.map((k) => [k, TX])), chaves), notas: LTX, avisos: LTX };
        if (tipo === "mural") {
          sc.show = S({ titulo: TX, inicio: TX, fim: TX, local: TX, hotel: TX, equipamentos: S(Object.fromEntries(EQ_ITENS.map((k) => [k, TX]))), info: LTX, remover: LTX });
          sc.acao = S({ texto: TX, responsavel_id: { type: "STRING", nullable: true }, prazo_data: { type: "STRING", nullable: true }, prazo_texto: TX, setor: TX, tema: TX });
        }
        try { r = await gemini(prompt, { ...(["mural", "acao", "show", "contato", "ficha"].includes(tipo) ? { forte: true } : { medio: true }), schema: S(sc, ["campos"]) }); } finally { REQ.imgs = []; }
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
        if (tipo === "mural" && r && r.show && typeof r.show === "object") {
          const s = r.show, o: any = {};
          const hr = (t: any) => { const m = String(t || "").match(/^(\d{1,2})\s*[:hH]\s*(\d{2})?/); if (!m || +m[1] > 29 || +(m[2] || 0) > 59) return ""; return String(+m[1] % 24).padStart(2, "0") + ":" + (m[2] || "00"); };
          if (s.titulo && String(s.titulo).trim().length >= 2) o.titulo = String(s.titulo).trim().slice(0, 80);
          if (hr(s.inicio)) o.inicio = hr(s.inicio);
          if (hr(s.fim)) o.fim = hr(s.fim);
          for (const k of ["local", "hotel"]) if (s[k] && String(s[k]).trim().length >= 4) o[k] = String(s[k]).trim().slice(0, 200);
          const eq: any = {};
          for (const [k, v] of Object.entries(s.equipamentos || {})) {
            if (!EQ_ITENS.includes(k)) continue; const t = String(v || "").trim();
            if (/^sim$/i.test(t)) eq[k] = "SIM"; else if (/^n[ãa]o$/i.test(t)) eq[k] = "NÃO"; else if (EQ_MESAS.includes(k) && t.length >= 2 && !/^(null|-)$/i.test(t)) eq[k] = t.slice(0, 60);
          }
          // a mesa de luz nunca fica na Mesa de som; se a IA não marcou, vale a que a mensagem cita
          const eqL = eqPorNome(eqPorChave(eq));
          if (!eqL["Mesa de luz"]) { const ml = mesaLuzDoTexto(Object.values(C).join("\n")); if (ml) eqL["Mesa de luz"] = ml; }
          if (Object.keys(eqL).length) o.equipamentos = eqL;
          const jaInfo = String((sh && sh.info) || "").toLowerCase();
          const inf = arr(s.info, 12).filter((l: string) => !jaInfo.includes(l.toLowerCase()));
          if (inf.length) o.info = inf;
          for (const k of ["inicio", "fim", "local", "hotel", "titulo"]) if (sh && o[k] && (String(sh[k] || "").trim().toLowerCase() === String(o[k]).toLowerCase() || ((k === "inicio" || k === "fim") && hr(sh[k]) === o[k]))) delete o[k];
          const infoL = String((sh && sh.info) || "").split("\n").map((x: string) => x.trim());
          const rem = arr(s.remover, 10).map((x: string) => x.replace(/⏎/g, "").trim()).filter((x: string) => infoL.includes(x));
          if (rem.length) o.remover = rem;
          if (Object.keys(o).length) res.show = o;
        }
        if (querAcao && r && r.acao && typeof r.acao === "object" && String(r.acao.texto || "").trim() && tipo === "mural") {
          const a = r.acao, rid = pessoas.some((x: any) => String(x.id) === String(a.responsavel_id)) ? a.responsavel_id : null;
          res.acao = { texto: String(a.texto).trim().slice(0, 300), responsavel_id: rid, responsavel: rid ? (pessoas.find((x: any) => String(x.id) === String(rid)) || {}).nome : "",
            prazo_data: /^\d{4}-\d{2}-\d{2}$/.test(String(a.prazo_data || "")) && String(a.prazo_data) >= hoje ? String(a.prazo_data) : null,
            prazo_texto: String(a.prazo_texto || "").slice(0, 120), setor: SETORES.includes(a.setor) ? a.setor : "Produção", tema: TEMAS.includes(a.tema) ? a.tema : "Show" };
          res.cria_acao = !!admin; // só o admin cria ações (regra do bzd-acoes)
        }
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

      case "analisar": {
        GLOG.push("inicio " + (Date.now() - _REQ) + "ms");
        REQ.imgs = (Array.isArray(b.imagens) ? b.imagens : []).filter((i: any) => i && typeof i.b64 === "string" && i.b64.length < 8000000).slice(0, 4).map((i: any) => ({ mime: String(i.mime || "image/jpeg"), b64: i.b64 }));
      let _tx = String(b.texto || "");
      if (REQ.imgs.length) _tx = (_tx.trim() ? _tx + "\n\n" : "") + "[" + REQ.imgs.length + " imagem(ns) anexada(s): leia com atenção todo o conteúdo das imagens (tabelas, listas de equipamentos, horários, contatos, riders) e trate como mensagem recebida sobre o show]";
        if (!_tx.trim()) return out({ erro: "Mensagem vazia" }, 400);
        const texto = _tx.length > 150000 ? _tx.slice(0, 5000) + "\n[...]\n" + _tx.slice(-145000) : _tx;
        const exportada = /\n/.test(texto) && (texto.match(/^\[?\d{1,2}\/\d{1,2}\/\d{2,4}[ ,]/gm) || []).length > 8;
        const _dm = _tx.slice(0, 400).match(/(\d{1,2})[-\/.](\d{1,2})(?:[-\/.](\d{2,4}))?/);
        const dica = _dm ? `O cabeçalho/nome da conversa indica a data ${_dm[0]} (dia-mês) — provavelmente a data de um show.` : "";
        const { data: shows } = await db.from("shows").select("id,data,inicio,fim,status,titulo,local,hotel,info,equip")
          .gte("data", hojeBR(exportada ? -3 : -7)).lte("data", hojeBR(150)).order("data");
        // casas/locais já usados pela banda: a IA reconhece mesmo com sigla ou erro de digitação (CCIB = CICB)
        const { data: _locs } = await db.from("shows").select("local").neq("status", "EXCLUIDO").not("local", "is", null).gte("data", hojeBR(-730)).limit(2000);
        const LOCAIS = [...new Set((_locs || []).map((x: any) => String(x.local || "").trim()).filter((x: string) => x.length >= 4))].slice(0, 160);
        const vivos = (shows || []).filter((s: any) => s.status !== "EXCLUIDO");
        const _ta = Date.now(); GLOG.push("shows " + (Date.now() - _REQ) + "ms");
        // contatos: nomes dos remetentes + palavras da mensagem
        const rem = [...new Set((texto.match(/^\[?\d{1,2}\/\d{1,2}\/\d{2,4}[^\n]*?(?:-|\])\s*([^:\n]{2,40}):/gm) || [])
          .map((l: string) => l.replace(/^.*?(?:-|\])\s*/, "").replace(/:$/, "")))].slice(0, 6);
        const palavras = [...new Set((rem.join(" ") + " " + texto.slice(-3000)).toLowerCase().match(/[a-zà-ú0-9]{4,}/g) || [])].slice(0, 40);
        let contatos: any[] = [];
        if (palavras.length) {
          const filtro = palavras.map((p) => `nome.ilike.%${p}%`).join(",");
          const { data } = await db.from("contatos").select("nome,funcao,empresa,cidade,datas,telefone").or(filtro).limit(25);
          contatos = data || [];
        }
        GLOG.push("contatos " + Math.round((Date.now() - _ta) / 1000) + "s");
        const _ds = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
        const lista = vivos.map((s: any) =>
          `- id=${s.id} | ${s.data} (${_ds[new Date(s.data + "T12:00:00Z").getUTCDay()]}) | início ${s.inicio || "?"} fim ${s.fim || "?"} | ${s.status || ""} | ${s.titulo} | local: ${s.local || "?"} | info: ${infoCompleto(s).slice(0, 700).replace(/\n/g, " ⏎ ")}`
        ).join("\n");
        const EQ_ITENS = EQ_NOMES_SIM_NAO;
        const prompt = `Escreva com linguagem de gênero neutra e inclusiva, que contemple mulheres (ex.: técnico(a), produtor(a), a equipe técnica, a produção). Você é o assistente de produção técnica da banda Benzadeus (Brasil). Hoje é ${hojeBR()}. ${dica}
A equipe compartilhou ${exportada ? "uma CONVERSA EXPORTADA do WhatsApp (várias mensagens, cada uma com data DD/MM/AAAA e remetente)" : "uma mensagem (geralmente do WhatsApp)"}.
TAREFA: descubra TODOS os shows da agenda de que a conversa trata e, para CADA show, extraia só o que importa para a produção técnica.
- IMPORTANTE: só interessam shows de ${hojeBR(-3)} em diante. IGNORE tudo o que for sobre shows que já aconteceram (datas anteriores), mesmo que a conversa tenha muita informação sobre eles; equipamento combinado para um show antigo NÃO vale para os próximos, a não ser que a conversa diga isso de novo para o show futuro.
- PRIORIDADE: o show que importa é o ÚLTIMO de que a conversa trata (o assunto das mensagens mais recentes, do fim da conversa). Devolva esse show como o primeiro (e normalmente único) item. Só inclua outro show futuro se as mensagens recentes também trouxerem informação técnica clara sobre ele. Não se preocupe com os shows antigos.
- Para achar o show use: data citada, cidade, casa/local, nome do contato ou do grupo (ex.: "Jaja Som 21-11" = show de 21/11), e a data das mensagens (a conversa costuma acontecer dias antes do show). Só escolha um show da AGENDA cuja data bata; se o show não estiver na AGENDA, show_id = null com data_show e titulo_sugerido (casa ou cidade/UF).
- Quando a mesma coisa for dita várias vezes, vale a ÚLTIMA versão (o combinado final).
- registro: linhas curtas, uma informação por linha, linguagem técnica correta (ex.: "Dm7" -> "Yamaha DM7", "Pá" -> "PA"). Nada de narrar a conversa, nada de "fulano disse", datas/horas de mensagem ou nomes de grupo. Priorize equipamentos (PA, mesas FOH/monitor, monitoração, microfones, backline, bateria/percussão, luz, LED, estrutura, energia, medidas do palco), depois horários (montagem, passagem, show), pendências técnicas. O endereço do local do show NÃO vai no registro: vai no campo "endereco" (é ele que abre o Waze). NÃO repita o que já está nas informações do show. NÃO coloque no registro os itens que forem para "equipamentos".
- equipamentos: preencha só o que a conversa deixar claro PARA ESSE show (nunca use o que foi dito sobre outro show). Leia todas as mensagens sobre esse show: cada item citado (ex.: "tem corpo de bateria e ferragens" = Corpo de bateria SIM e Ferragens de bateria SIM; "não tem side fill" = Side fill NÃO). "Mesa de som" = modelo(s) da mesa que o contratante fornece (ex.: "Yamaha CL5", "Midas M32"; vários separados por vírgula); se fornece mas não diz o modelo use "SIM"; se a conversa diz que não tem mesa, "NÃO". ${MESA_REGRA} Para os itens ${EQ_ITENS.join(", ")} use "SIM" (o contratante fornece/tem) ou "NÃO" (a conversa diz que não tem / a banda leva). Item que a conversa NÃO cita para esse show: deixe "" (vazio) — nunca chute NÃO.
- contato: "Nome (função/empresa) – telefone" de quem resolve a parte técnica (telefone da conversa ou da lista de contatos), ou vazio.
- MENSAGEM CURTA OU ANOTAÇÃO (ex.: "CCIB local / Sabin", "Evolve 21h30 Porto Real"): é a própria equipe anotando. Descubra de qual show se fala (nome do evento, contratante ou casa) e ponha cada pedaço no campo certo: lugar vai em "endereco", horário em "inicio"/"fim", nome do evento em "nome_evento". Nada disso vai para o registro.
- PROGRAMAÇÃO COM VÁRIOS SHOWS (ex.: a semana inteira): devolva UM item para CADA show citado, com o horário de cada um, mesmo que não tenha informação técnica.
- inicio / fim: horário do SHOW (não da passagem nem da montagem) no formato HH:MM 24h ("21h30" = "21:30", "15h15 às 17h" = início "15:15", fim "17:00"). Show que começa depois da meia-noite (ex.: "00h30 de sábado para domingo", "madrugada de sábado") pertence à NOITE anterior: data_show é o dia da noite (sábado) e inicio "00:30". Só preencha se a mensagem disser; senão vazio.
- endereco: o LOCAL do show como deve ir para o Waze. Reconheça a casa mesmo com sigla, apelido ou erro de digitação comparando com os LOCAIS JÁ USADOS (ex.: "CCIB" = "CICB – Centro Internacional de Convenções do Brasil"; "Porto Real" = "Porto Real Beira Lago"): se bater com um deles, devolva esse local exatamente como está na lista. Se for um lugar conhecido que não está na lista, devolva o nome oficial completo e a cidade/UF (ex.: "Clube Naval, Brasília/DF"). NUNCA invente rua ou número.
- remover: linhas que JÁ ESTÃO nas informações (info) do show e ficaram ERRADAS ou VELHAS por causa desta mensagem (ex.: "Horário: 17h (...)" quando o show passou a ser 15h15–17h; uma anotação solta como "CCIB local" que agora virou o campo local). Copie cada linha EXATAMENTE como está na info (o ⏎ separa as linhas). Nunca remova informação que continua valendo. Se nada, [].
- Se a mensagem trocar um show por outro (ex.: "Amsterdam no lugar do Apice"), o item vai para o show que está na agenda nessa data e horário, com nome_evento do novo.

LOCAIS JÁ USADOS PELA BANDA:
${LOCAIS.join(" | ") || "(nenhum)"}

AGENDA:
${lista}

CONTATOS QUE PODEM SER O REMETENTE:
${contatos.map((c) => `- ${c.nome} | ${c.funcao} | ${c.empresa} | ${c.cidade} | ${c.datas} | ${c.telefone || ""}`).join("\n") || "(nenhum)"}

${exportada ? "CONVERSA" : "MENSAGEM"}:
${texto}

Responda só JSON: {"itens":[{"show_id":"id da agenda ou null","data_show":"AAAA-MM-DD","titulo_sugerido":"casa ou cidade/UF, ou vazio","nome_evento":"nome do evento/festa SE a conversa disser explicitamente (ex.: 'Nome do evento: Confraternização', 'Evento: Casamento Ana e Leo'); nunca o nome da casa nem a cidade; senão vazio","endereco":"local do show para o Waze (ver regra), ou vazio","inicio":"HH:MM ou vazio","fim":"HH:MM ou vazio","remover":["linha exata da info que ficou velha"],"confianca":"alta|media|baixa","motivo":"por que é esse show, 1 frase","registro":"linhas de texto","equipamentos":{"Mesa de som":"","Mesa de luz":"","Multicabo":"SIM|NÃO"},"contato":""}],"pergunta":"se faltar algo para decidir, a pergunta; senão vazio"}`;
        const _tg = Date.now();
        const r: any = await gemini(prompt, { forte: true });
        GLOG.push("gemini total " + Math.round((Date.now() - _tg) / 1000) + "s");
        const _arr = Array.isArray(r) ? r : (r.itens || r.items || r.shows || r.resultado || null);
        let itens: any[] = Array.isArray(_arr) ? _arr : (r.show_id || r.registro ? [r] : []);
        itens = itens.map((it: any) => {
          let show = vivos.find((s: any) => s.id === it.show_id) || null;
          if (show && it.data_show && /^\d{4}-\d{2}-\d{2}$/.test(it.data_show) && show.data !== it.data_show) {
            it.motivo = `A conversa é do show de ${it.data_show.split("-").reverse().join("/")}, que não está na agenda. ` + (it.motivo || "");
            show = null; it.show_id = null; it.confianca = "baixa";
          }
          if (!show && /^\d{4}-\d{2}-\d{2}$/.test(it.data_show || "")) { const mesmos = vivos.filter((s: any) => s.data === it.data_show); if (mesmos.length === 1) { show = mesmos[0]; it.show_id = show.id; } }
          if (!show) it.show_id = null; else it.data_show = show.data;
          const eq: any = { ...(it.equipamentos || {}) };
          // se a IA escreveu o item só no texto, marca também o botão
          const regL = String(it.registro || "").toLowerCase().split("\n");
          const RX = EQ_LE_IA;
          const NEG = /\b(n[\u00e3a]o|sem|nenhum|banda leva|levamos|levar|falta|faltam)\b/;
          for (const n of EQ_ITENS) {
            if (String(eq[n] || "").trim()) continue;
            const l = regL.find((x) => RX[n] && RX[n].test(x) && !/^contato/.test(x) && (n !== "Corpo de bateria" || /corpo/.test(x) || !/ferrag|banco|banqueta|tapete|prato/.test(x)));
            if (l) eq[n] = NEG.test(l) ? "N\u00c3O" : "SIM";
          }
          if (!String(eq["Mesa de som"] || "").trim()) {
            const lm = String(it.registro || "").split("\n").find((x) => /mesa|console|foh/i.test(x) && /(cl ?5|ql ?[15]|pm5d|m7cl|ls ?9|x ?32|m ?32|sq-? ?[567]|dlive|digico|sd ?\d|sc ?48|venue|vi ?\d|dm ?7|tf ?\d|rivage)/i.test(x));
            if (lm) eq["Mesa de som"] = lm.replace(/^[^:]*:\s*/, "").replace(/^[-•*]\s*/, "").slice(0, 60);
          }
          { // mesa de luz: nunca na Mesa de som; se a IA não marcou, vale a que o registro cita
            const ml = eqPorNome(eqPorChave({ "Mesa de som": eq["Mesa de som"], "Mesa de luz": eq["Mesa de luz"] }));
            eq["Mesa de som"] = ml["Mesa de som"] || ""; eq["Mesa de luz"] = ml["Mesa de luz"] || mesaLuzDoTexto(it.registro);
          }
          const linhas: string[] = [];
          if (eq["Mesa de luz"]) linhas.push("Mesa de luz: " + eq["Mesa de luz"]);
          const ms = String(eq["Mesa de som"] || "").trim();
          if (/^sim$/i.test(ms)) linhas.push("Mesa de som: SIM"); else if (/^n[ãa]o$/i.test(ms)) { if (/mesa|console|foh/.test(texto.toLowerCase())) linhas.push("Mesa de som: NÃO"); } else if (ms && !/^(null|-)$/i.test(ms)) linhas.push("Mesa de som: " + ms);
          const _low = texto.toLowerCase();
          const CHAVE: Record<string, RegExp> = { "Multicabo": /multi ?cabo|multivia|snake|medusa/, "Monitores": /monitor/, "Side fill": /side/, "Corpo de bateria": /bateria|batera/, "Ferragens de bateria": /ferrag/, "Banco de bateria": /banco|banqueta/, "Tapete para bateria": /tapete/, "Kit de percussão": /percuss/, "Estantes de percussão": /estante|pedestal/, "Praticáveis": /pratic/, "Luz": /\bluz|ilumina/, "Camarim": /camarim/ };
          for (const n of EQ_ITENS) {
            if (CHAVE[n] && !CHAVE[n].test(_low)) continue;
            const v = String(eq[n] || "").trim().toUpperCase();
            if (v === "SIM") linhas.push(n + ": SIM"); else if (v === "NÃO" || v === "NAO") linhas.push(n + ": NÃO");
          }
          const partes: string[] = [];
          if (linhas.length) partes.push("Equipamentos do contratante:\n" + linhas.join("\n"));
          if (String(it.registro || "").trim()) partes.push(String(it.registro).trim());
          if (String(it.contato || "").trim() && !String(it.registro || "").includes(String(it.contato).trim())) partes.push("Contato: " + String(it.contato).trim().replace(/^contato:\s*/i, ""));
          it.registro = partes.join("\n\n");
          it.n_equip = linhas.length;
          it.nome_evento = String(it.nome_evento || "").replace(/\s+/g, " ").trim().replace(/^(null|-|vazio|a definir)$/i, "").slice(0, 80);
          const hhmm = (t: any) => { const m = String(t || "").trim().match(/^(\d{1,2})\s*[:hH]\s*(\d{2})?\s*(?:h|min)?$/); if (!m || +m[1] > 29 || +(m[2] || 0) > 59) return ""; return String(+m[1] % 24).padStart(2, "0") + ":" + (m[2] || "00"); };
          it.inicio = hhmm(it.inicio); it.fim = hhmm(it.fim);
          it.endereco = String(it.endereco || "").replace(/\s+/g, " ").trim().replace(/^(null|-|vazio)$/i, "").slice(0, 200);
          // só remove linha que existe mesmo na info do show
          const infoL = String((show && show.info) || "").split("\n").map((x: string) => x.trim());
          it.remover = (Array.isArray(it.remover) ? it.remover : []).map((x: any) => String(x || "").replace(/⏎/g, "").trim()).filter((x: string) => x && infoL.includes(x)).slice(0, 12);
          if (show) {
            if (it.inicio && hhmm(show.inicio) === it.inicio) it.inicio = "";
            if (it.fim && hhmm(show.fim) === it.fim) it.fim = "";
            if (it.endereco && String(show.local || "").trim().toLowerCase() === it.endereco.toLowerCase()) it.endereco = "";
            it.atual = { inicio: show.inicio || "", fim: show.fim || "", local: show.local || "", titulo: show.titulo || "" };
          }
          return it;
        }).filter((it: any) => (it.registro || it.show_id || it.data_show || it.inicio || it.endereco) && !(/^\d{4}-\d{2}-\d{2}$/.test(it.data_show || "") && it.data_show < hojeBR(-3)));
        const p0 = itens[0] || {};
        const _ti = Date.now();
        const { data: ent } = await db.from("entradas").insert({ autor: eu.nome, texto: texto.slice(0, 200000), show_id: p0.show_id || null, resumo: itens.map((i: any) => i.registro).join("\n---\n") }).select("id").single();
        GLOG.push("gravar " + (Date.now() - _ti) + "ms");
        return out({ ...p0, itens, modelo: ULT_MOD || MODELO_FORTE, tentativas: GLOG.splice(0), chaves: Object.keys(r || {}).slice(0, 8), pergunta: (r && r.pergunta) || p0.pergunta || "", entrada_id: ent?.id, opcoes: vivos.map((s: any) => ({ id: s.id, data: s.data, titulo: s.titulo })) });
      }
  }
  return null;
}
