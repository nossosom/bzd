// Servidor do app BZD, área: Shows: lista, gravar, excluir, formulário técnico, histórico, busca, alertas e sincronização com a agenda do Google.
// Parte da função bzd (etapa 7: servidor por área). O index.ts confere quem chamou e passa para cá.
import { infoCompleto } from "../_shared/equip.ts";
import { Ctx, SYNC_USUARIO, db, hojeBR, lixo, out } from "./base.ts";
import { gemini } from "./ia.ts";
import { ICS_BASE, icsToken } from "./ics.ts";
import { CASA_GENERICA, FORM_AUTORES, alertasMudar, casaKey, casaNome, casaPalpite, cevMudar, cevNorm, cidadeDe, criarShow, fichaSalvar, gravarShow, hGravar, tokForm } from "./show.ts";

// Responde só às ações desta área; devolve null quando a ação é de outra área.
export async function areaShows(c: Ctx): Promise<Response | null> {
  const { req, b, eu, admin, P, COMO, ip, _REQ } = c;
  switch (b.acao) {
      case "form_link":

 case "form_cancelar":

 case "form_estado": {
        if (!admin && (P.agenda || 0) < 2) return out({ erro: "Seu perfil não tem acesso a isso" }, 403);
        if (!b.id) return out({ erro: "Falta o show" }, 400);
        const sid = String(b.id);
        const { data: fl } = await db.from("form_links").select("versao,cancelado").eq("show_id", sid).maybeSingle();
        if (b.acao === "form_estado") return out({ existe: !!fl, cancelado: !!(fl && fl.cancelado) });
        if (b.acao === "form_cancelar") {
          const { error } = await db.from("form_links").upsert({ show_id: sid, versao: (fl && fl.versao) || 0, cancelado: true, atualizado_em: new Date().toISOString(), atualizado_por: eu.nome });
          if (error) throw error;
          await hGravar(sid, eu.nome, [{ campo: "link do formulário técnico", para: "cancelado" }]);
          return out({ ok: true });
        }
        // enviar: se o link estava cancelado, nasce um novo (o antigo continua sem valer)
        const v = fl ? (fl.cancelado ? fl.versao + 1 : fl.versao) : 0;
        if (!fl || fl.cancelado) { const { error } = await db.from("form_links").upsert({ show_id: sid, versao: v, cancelado: false, atualizado_em: new Date().toISOString(), atualizado_por: eu.nome }); if (error) throw error; }
        if (fl && fl.cancelado) await hGravar(sid, eu.nome, [{ campo: "link do formulário técnico", para: "novo link" }]);
        return out({ t: await tokForm(sid, v) });
      }

      case "ics_link": {
        if (!admin && (P.agenda || 0) < 1) return out({ erro: "Seu perfil não tem acesso a isso" }, 403);
        return out({ url: ICS_BASE + "?ics=" + eu.id + "&t=" + await icsToken(eu) });
      }

      case "shows": {
        const desde = b.todos ? "2000-01-01" : hojeBR(-3);
        const { data, error } = await db.from("shows").select("*").gte("data", desde).order("data").order("inicio");
        if (error) throw error;
        const lista = (data || []).filter((x: any) => x.status !== "EXCLUIDO");
        // contatos do evento: cada função guarda uma lista de ids (vários produtores etc.)
        for (const x of lista as any[]) x.contatos_evento = cevNorm(x.contatos_evento);
        const ids = [...new Set(lista.flatMap((x: any) => Object.values(x.contatos_evento || {}).flat()).map((v: any) => Number(v)).filter((v: number) => v > 0))];
        if (ids.length) {
          const { data: cs } = await db.from("contatos").select("id,nome,telefone,funcao,empresa").in("id", ids);
          const M: any = Object.fromEntries((cs || []).map((c: any) => [String(c.id), c]));
          for (const x of lista as any[]) { const d: any = {}; for (const [k, v] of Object.entries(x.contatos_evento || {})) { const l = (v as any[]).map((i) => M[String(i)]).filter(Boolean); if (l.length) d[k] = l; } x.contatos_evento_det = d; }
        }
        // mural do formulário, nomes da equipe e situação do checklist saem em paralelo
        const fut = (lista as any[]).filter((x: any) => x.data >= hojeBR(-7)).map((x: any) => x.id);
        const pMural = (async () => {
          if (!fut.length) return;
          const { data: fm } = await db.from("entradas").select("show_id,criado_em").in("autor", FORM_AUTORES).in("show_id", fut);
          const ult: any = {};
          for (const f of (fm || []) as any[]) if (!ult[f.show_id] || f.criado_em > ult[f.show_id]) ult[f.show_id] = f.criado_em;
          for (const x of lista as any[]) if (ult[x.id] && (!x.atualizado_em || ult[x.id] > x.atualizado_em)) x.form_novo = ult[x.id];
        })();
        // nomes da equipe para marcar quem é afetado por um alerta do show
        const pEq = db.from("equipe").select("nome").eq("ativo", true).order("nome").then((r: any) => (r.data || []).map((e: any) => String(e.nome || "")).filter((n: string) => n && !/^sync\b/i.test(n)));
        // checklist: quantos itens já marcados em cada etapa dos próximos shows (para mostrar "faltam N" no Início e no show)
        const pCk = (async () => {
          if (!(admin || (P.checklist || 0) >= 1)) return null;
          const prox = (lista as any[]).filter((x: any) => x.data >= hojeBR(-2)).map((x: any) => x.id);
          const cnt = db.from("itens").select("id", { count: "exact", head: true }).then((r: any) => r.count || 0);
          const por: any = {};
          if (prox.length) {
            for (let de = 0; ; de += 1000) {
              const { data: mk } = await db.from("marcacoes").select("show_id,etapa").eq("checked", true).in("show_id", prox).range(de, de + 999);
              for (const m of (mk || []) as any[]) { const o = por[m.show_id] || (por[m.show_id] = {}); o[m.etapa] = (o[m.etapa] || 0) + 1; }
              if (!mk || mk.length < 1000) break;
            }
          }
          return { total: await cnt, por };
        })();
        // voos dos shows listados (localizador só para quem edita a agenda)
        const pVoos = db.from("voos").select("id,show_id,meio,cia,numero,origem,destino,data,partida,chegada,localizador,pessoas").gte("data", desde).order("data").order("partida").then((r: any) => (r.data || []).map((v: any) => (admin || (P.agenda || 0) >= 3) ? v : { ...v, localizador: undefined }));
        // ficha técnica de cada casa (o que o local oferece)
        const pFichas = db.from("casa_fichas").select("chave,nome,pa,mesa,monitores,energia,outros,fonte,atualizado_por,atualizado_em").then((r: any) => r.data || []);
        const [, eqNomes, ck, voos, fichas] = await Promise.all([pMural, pEq, pCk, pVoos, pFichas]);
        return out({ shows: lista, eqNomes, ck, voos, fichas });
      }

      case "salvar_show": {
        // Um caminho só (gravarShow). Formato novo: { id, mudou, antes }; show novo: { novo }.
        // App antigo no celular ainda manda { show } inteiro: vira "mudou" sem "antes" (só os campos permitidos, só o que difere).
        const podeStatus = admin || P.agenda >= 3;
        if (b.novo) { const r = await criarShow(b.novo, eu.nome, { podeStatus }); return out(r, r.erro ? 400 : 200); }
        const s = b.show || null, id = String(b.id || s?.id || "");
        if (!id) return out({ erro: "Falta o id do show" }, 400);
        if (s) {
          const { data: ja } = await db.from("shows").select("id").eq("id", id).maybeSingle();
          if (!ja) { const r = await criarShow(s, eu.nome, { podeStatus }); return out(r, r.erro ? 400 : 200); }
        }
        const r = await gravarShow(id, s || b.mudou || {}, eu.nome, { antes: s ? null : (b.antes || null), podeStatus });
        if (r.erro) return out(r, 404);
        if (r.conflito) { const quem = r.show?.atualizado_por || "outra pessoa"; return out({ conflito: r.conflito, show: r.show, aviso: quem + " mudou " + r.conflito.map((c: string) => ({ data: "a data", inicio: "o início", fim: "o fim", titulo: "o título", local: "o local", status: "o status", hotel: "o hotel", transporte: "o transporte" } as any)[c] || c).join(", ") + " enquanto você editava. A tela foi atualizada: confira e salve de novo." }); }
        return out({ ok: true, nada: !!r.nada, mudou: r.mudou || [], show: r.show });
      }

      case "excluir_show": {
        if (!admin && P.agenda < 3) return out({ erro: "Só admin" }, 403);
        if (!b.id) return out({ erro: "Falta o id do show" }, 400);
        const { data: sx } = await db.from("shows").select("id,data,titulo,status,ms_id").eq("id", b.id).maybeSingle();
        if (sx && sx.status !== "EXCLUIDO") await lixo("show", sx.titulo || "Show", sx.id, { status: sx.status, data: sx.data, titulo: sx.titulo }, [], eu.nome);
        // Excluído por uma pessoa: a sincronização da Mídia Sonora não recria. A limpeza automática (usuário Sync Google,
        // show que saiu da Mídia Sonora) não entra, para o show poder voltar se for remarcado.
        if (sx && sx.ms_id && eu.nome !== SYNC_USUARIO) await db.from("ms_ignorados").upsert({ ms_id: sx.ms_id, rotulo: ((sx.titulo || "Show") + " – " + sx.data.split("-").reverse().join("/")).slice(0, 120), criado_por: eu.nome });
        const { error } = await db.from("shows").update({ status: "EXCLUIDO", atualizado_por: eu.nome, atualizado_em: new Date().toISOString() }).eq("id", b.id);
        if (error) throw error;
        await hGravar(String(b.id), eu.nome, [{ campo: "excluido" }]);
        return out({ ok: true });
      }

      
case "limpar_info": {
        if (!admin) return out({ erro: "Só admin" }, 403);
        const { data: s } = await db.from("shows").select("id,titulo,data,local,info,equip").eq("id", b.show_id).maybeSingle();
        if (!s) return out({ erro: "Show não encontrado" }, 404);
        const antigo = String(s.info || "").trim();
        if (!antigo) return out({ ok: true, vazio: true, info: "" });
        const prompt = `Escreva com linguagem de gênero neutra e inclusiva, que contemple mulheres (ex.: técnico(a), produtor(a), a equipe técnica, a produção). Você organiza as informações técnicas de um show da banda Benzadeus (Brasil). Show: ${s.data} · ${s.titulo} · ${s.local || ""}.
Reescreva o TEXTO abaixo deixando SÓ as informações, em linhas curtas (uma informação por linha), sem narrar conversas.
REMOVA: quem falou/mandou/confirmou, "conversa com", "sobre o show de", marcações tipo "[25/11 13:09 · Nome]", "(Lançado pelo Claude…)", nomes de grupos de WhatsApp, datas/horas de mensagens, histórico de quando algo foi combinado ou enviado, linhas "Status:" e "Cidade:", e tudo que estiver repetido.
MANTENHA, sem inventar nada: todos os EQUIPAMENTOS (PA, mesas FOH e monitor, monitoração, microfones, RF, multicabo, backline, bateria/percussão, luz, LED, estrutura, energia, medidas do palco) — eles vêm primeiro —, depois local/endereço se houver, horários (montagem, passagem, show), hotel/transporte e pendências técnicas. No fim, os contatos, um por linha: "Contato: Nome (função/empresa) – telefone" (mantenha os telefones exatamente como estão; sem links wa.me). TODA pessoa ou empresa citada como fornecedor, técnico ou produção (ex. "alinhamento com Makarrão (GH&R Som)", "conversa com Frederico Olivieri (Sogni)", um nome solto numa linha) vira uma linha de Contato, mesmo sem telefone — nunca descarte um contato.
Corrija só a grafia de nomes técnicos (ex. "Dm7" -> "Yamaha DM7"), mas NUNCA acrescente marca, modelo ou detalhe que não esteja escrito no texto (ex. "Wing" continua "Wing"). Se nada útil sobrar, devolva o texto vazio.

TEXTO:
${antigo}

Responda só JSON: {"info": "texto limpo com quebras de linha"}`;
        const r = await gemini(prompt);
        const limpo = String((r && r.info) || "").trim();
        if (b.aplicar) {
          if (!limpo) return out({ erro: "A IA não devolveu texto" }, 500);
          await db.from("entradas").insert({ autor: "backup limpeza", texto: antigo, show_id: s.id, resumo: "info antes da limpeza", aplicado: false });
          const r = await gravarShow(s.id, { info: limpo }, eu.nome, { antes: { info: s.info }, hist: [{ campo: "limpeza", para: "texto organizado pela IA" }] });
          if (r.erro) return out(r, 404);
        }
        return out({ ok: true, info: limpo, antes: antigo.length });
      }

      case "show_hist": {
        if (!b.show_id) return out({ erro: "Falta o show" }, 400);
        const { data, error } = await db.from("show_hist").select("id,quem,quando,campo,de,para").eq("show_id", String(b.show_id)).order("quando", { ascending: false }).limit(80);
        if (error) throw error;
        return out({ itens: data || [] });
      }

      case "show_contatos": {
        // Duas formas: {id, k, add, rem} soma/tira/troca UM contato na função, lendo o que está salvo (não apaga o que outra pessoa pôs);
        // {id, contatos} grava o mapa inteiro (aceita id solto ou lista por função).
        if (!b.id) return out({ erro: "Falta o show" }, 400);
        let c: any;
        if (b.k) {
          const r = await cevMudar(String(b.id), String(b.k), b.add, b.rem, eu.nome);
          if (r.erro) return out(r, r.status || 400);
          return out({ ok: true, contatos_evento: r.contatos_evento });
        } else c = cevNorm(b.contatos);
        const { error } = await db.from("shows").update({ contatos_evento: c, atualizado_por: eu.nome, atualizado_em: new Date().toISOString() }).eq("id", b.id);
        if (error) throw error;
        return out({ ok: true, contatos_evento: c });
      }

      case "show_alertas": {
        // Alertas de exceção do show: {id, add:{nivel,texto,quem}} | {id, upd:{id,nivel,texto,quem}} | {id, rem:idAlerta}
        // Lê o que está salvo antes de mudar, então não apaga o alerta que outra pessoa pôs.
        if (!b.id) return out({ erro: "Falta o show" }, 400);
        const r = await alertasMudar(String(b.id), b, eu.nome);
        if (r.erro) return out(r, r.status || 400);
        const l = r.alertas;
        return out({ ok: true, alertas: l });
      }

      // Busca geral: shows, casas e contatos que o perfil já pode ver (as ações vêm da função bzd-acoes)
      case "buscar": {
        const nz = (t: any) => String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
        const q = nz(b.q).replace(/\s+/g, " ").trim().slice(0, 60);
        if (q.length < 2) return out({ shows: [], casas: [], contatos: [] });
        const tk = q.split(" ").filter(Boolean), dq = q.replace(/\D/g, "");
        const bate = (txt: string, tel?: any) => tk.every((t) => txt.includes(t)) || (dq.length >= 4 && String(tel || "").replace(/\D/g, "").includes(dq));
        const res: any = { shows: [], casas: [], contatos: [] };
        const hj = hojeBR(0);
        if (admin || (P.agenda || 0) >= 1) {
          const { data: ss } = await db.from("shows").select("id,data,titulo,casa,local,status,inicio").neq("status", "EXCLUIDO").order("data", { ascending: false }).limit(5000);
          const ach = (ss || []).filter((s: any) => bate(nz(s.titulo + " " + (s.casa || "") + " " + (s.local || "") + " " + s.data.split("-").reverse().join("/"))));
          const fut = ach.filter((s: any) => s.data >= hj).sort((a: any, c: any) => a.data.localeCompare(c.data));
          const pas = ach.filter((s: any) => s.data < hj);
          res.shows = [...fut, ...pas].slice(0, 8).map((s: any) => ({ id: s.id, data: s.data, titulo: s.titulo, casa: s.casa, local: s.local, status: s.status, inicio: s.inicio }));
          // casas: pelo campo casa do show (separado do nome do evento), com quantos shows, o último e o próximo
          const G: Record<string, any> = {};
          for (const s of (ss || []) as any[]) {
            if (/^(ENSAIO|LEMBRETES)$/i.test(s.status || "")) continue;
            const k = casaKey(s); if (k.length < 2 || CASA_GENERICA.test(k)) continue;
            const g = G[k] || (G[k] = { k, nome: casaNome(s), cidade: cidadeDe(s), n: 0, ultimo: null, proximo: null });
            g.n++;
            if (s.data < hj) { if (!g.ultimo || s.data > g.ultimo) g.ultimo = s.data; } else if (!g.proximo || s.data < g.proximo) g.proximo = s.data;
          }
          res.casas = Object.values(G).filter((g: any) => bate(nz(g.nome + " " + g.cidade))).sort((a: any, c: any) => c.n - a.n).slice(0, 6);
        }
        if (admin || (P.contatos || 0) >= 1) {
          let qb = db.from("contatos").select("id,nome,funcao,empresa,cidade,telefone,grupo").order("nome").limit(8000);
          if (!admin && (P.contatos || 0) < 2) qb = qb.or("grupo.is.null,grupo.neq.celular");
          const { data: cs } = await qb;
          res.contatos = (cs || []).filter((c: any) => bate(nz([c.nome, c.funcao, c.empresa, c.cidade].join(" ")), c.telefone)).slice(0, 8).map((c: any) => ({ id: c.id, nome: c.nome, funcao: c.funcao, empresa: c.empresa, cidade: c.cidade, telefone: c.telefone }));
        }
        return out(res);
      }

      case "casa_ficha_salvar": {
        const r = await fichaSalvar(String(b.chave || ""), b.nome, b.ficha, b.fonte, eu.nome);
        if (r.erro) return out(r, 400);
        const data = r.ficha;
        return out({ ok: true, ficha: data });
      }

      case "ms_ignorados": {
        // ids da Mídia Sonora que o script de sincronização não recria (shows excluídos de propósito)
        if (!admin) return out({ erro: "Só admin" }, 403);
        const { data } = await db.from("ms_ignorados").select("ms_id,rotulo");
        // horário mudado no app: a Mídia Sonora não mexe no horário desses (ids msNNNN)
        const { data: hm } = await db.from("shows").select("ms_id").eq("horario_manual", true).not("ms_id", "is", null).neq("status", "EXCLUIDO").gte("data", hojeBR(-1));
        return out({ ids: (data || []).map((x: any) => x.ms_id), itens: data || [], horario_app: (hm || []).map((x: any) => x.ms_id) });
      }

      case "sync_pendentes": {
        if (!admin) return out({ erro: "Só admin" }, 403);
        const { data: ents } = await db.from("entradas").select("id,criado_em,autor,resumo,show_id").eq("aplicado", true).eq("enviado_cal", false);
        const ids = [...new Set((ents || []).map((e) => e.show_id).filter(Boolean))];
        const { data: sh1 } = ids.length ? await db.from("shows").select("id,cal_id").in("id", ids) : { data: [] };
        const cal = Object.fromEntries((sh1 || []).map((s) => [s.id, s.cal_id]));
        const { data: shows } = await db.from("shows").select("*").eq("cal_pendente", true).gte("data", hojeBR(-7));
        // a agenda Google só tem texto: os equipamentos vão no topo das informações
        return out({ entradas: (ents || []).map((e) => ({ ...e, cal_id: cal[e.show_id] || null })), shows: (shows || []).map((s: any) => ({ ...s, info: infoCompleto(s) })) });
      }

      case "sync_confirmar": {
        if (!admin) return out({ erro: "Só admin" }, 403);
        if ((b.entradas || []).length) await db.from("entradas").update({ enviado_cal: true }).in("id", b.entradas);
        for (const s of b.shows || []) await db.from("shows").update({ cal_id: s.cal_id, cal_pendente: false }).eq("id", s.id);
        return out({ ok: true });
      }

      case "sync_calendario": {
        if (!admin) return out({ erro: "Só admin" }, 403);
        const evs = b.eventos || [];
        const { data: todos } = await db.from("shows").select("id,data,titulo,casa,local,cal_id,cal_pendente,status,equip,ms_id,origem,horario_manual");
        const norm = (t: string) => String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\(.*?\)/g, "").replace(/[^a-z0-9]+/g, " ").trim();
        // Itens que o Artur tirou da lista da casa (pratos, gerador/energia) não voltam pela descrição da agenda
        const semTirados = (t: string) => String(t ?? "").replace(/^[ \t]*(?:pratos|gerador|energia)[ \t]*:[ \t]*(?:sim|n[ãa]o)[ \t]*\r?\n?/gim, "");
        let novos = 0, atual = 0;
        // shows excluídos de propósito (ms_ignorados): se a agenda trouxer o evento de novo, não cria e devolve para o script apagar
        const { data: ign } = await db.from("ms_ignorados").select("ms_id");
        const IGN = new Set((ign || []).map((x: any) => String(x.ms_id)));
        const apagar: string[] = [];
        for (const e of evs) {
          // show criado no app nunca é ligado a um evento da Mídia Sonora (ela não mexe nele)
          const ligavel = (x: any) => !x.cal_id && x.data === e.data && !(e.ms && x.origem === "app");
          let s = (todos || []).find((x) => x.cal_id === e.cal_id) ||
            (todos || []).find((x) => ligavel(x) && (norm(x.titulo).includes(norm(e.titulo)) || norm(e.titulo).includes(norm(x.titulo))));
          if (!s) {
            // Show criado à mão no app, sem evento ainda: se for o único show sem vínculo nesse dia, vincula (não duplica)
            const livres = (todos || []).filter((x) => ligavel(x) && x.status !== "EXCLUIDO");
            const evDia = evs.filter((y: any) => y.data === e.data && !(todos || []).some((x) => x.cal_id === y.cal_id));
            if (livres.length === 1 && evDia.length === 1) s = livres[0];
          }
          if (s && s.status === "EXCLUIDO") continue;
          if (!s && e.ms && IGN.has(String(e.ms).replace(/\D/g, ""))) { apagar.push(e.cal_id); continue; }
        if (s && s.cal_pendente) { if (!s.cal_id) { await db.from("shows").update({ cal_id: e.cal_id }).eq("id", s.id); s.cal_id = e.cal_id; } continue; }
          const reg: any = { data: e.data, inicio: e.inicio, fim: e.fim, status: e.status, titulo: e.titulo, local: e.local, info: semTirados(e.info), cal_id: e.cal_id, atualizado_em: new Date().toISOString() };
          // horário mudado no app: a agenda/Mídia Sonora não sobrescreve início e fim
          if (s && s.horario_manual) { delete reg.inicio; delete reg.fim; }
          // Status: quem manda é a Mídia Sonora (linha "Status:" do evento). Se mudou, devolve para a agenda acertar o título [STATUS].
          if (s && /^Status:/m.test(e.info || "") && String(s.status || "").toUpperCase() !== String(e.status || "").toUpperCase()) reg.cal_pendente = true;
          // Casa de show mudou na Mídia Sonora (mesmo evento, título/local novos): a casa do app acompanha,
          // a não ser que o Artur tenha escrito outra casa à mão (casa diferente do palpite do título/local antigos).
          if (s && (casaKey({ titulo: e.titulo, casa: null }) !== casaKey({ titulo: s.titulo, casa: null }) || norm(e.local) !== norm(s.local))) {
            const nova = casaPalpite(e.titulo, e.local), autoAntes = casaPalpite(s.titulo, s.local);
            if (norm(nova) !== norm(s.casa) && (!norm(s.casa) || norm(s.casa) === norm(autoAntes))) reg.casa = nova; // casa vazia = local a definir
          }
          // mesmo caminho das telas: grava só o que mudou, com histórico "Agenda Google"; linhas "Multicabo: SIM" vão para shows.equip
          const ms = String(e.ms || "").replace(/\D/g, "") || null; // id da Mídia Sonora (linha [sync-midiasonora] do evento)
          const extra: any = { ...(s && s.cal_id === e.cal_id && !reg.cal_pendente ? {} : { cal_id: e.cal_id, ...(reg.cal_pendente ? { cal_pendente: true } : {}) }), ...(ms && (!s || s.ms_id !== ms) ? { ms_id: ms } : {}) };
          if (s) { const r = await gravarShow(s.id, reg, "Agenda Google", { podeStatus: true, doCalendario: true, extra }); s.cal_id = e.cal_id; if (!r.nada) atual++; }
          else {
            reg.id = e.data + "-" + norm(e.titulo).replace(/ /g, "-").slice(0, 30);
            if ((todos || []).some((x) => x.id === reg.id)) reg.id += "-" + e.cal_id.slice(0, 5);
            const r = await criarShow(reg, "Agenda Google", { podeStatus: true, doCalendario: true, extra: { cal_id: e.cal_id, ...(ms ? { ms_id: ms } : {}) }, casa: false }); if (r.criado) novos++;
          }
        }
        return out({ ok: true, novos, atual, apagar });
      }
  }
  return null;
}
