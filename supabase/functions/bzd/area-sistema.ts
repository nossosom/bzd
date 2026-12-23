// Servidor do app BZD, área: Lixeira, erros, cópias de segurança e importação.
// Parte da função bzd (etapa 7: servidor por área). O index.ts confere quem chamou e passa para cá.
import { eqNormalizar } from "../_shared/equip.ts";
import { Ctx, LIX_DIAS, db, nomeKey, out, podeRestaurar, telKey } from "./base.ts";
import { hGravar } from "./show.ts";

/* última cópia diária do banco, só com as tabelas do BZD (sem finanças e Mercado) */
export async function copiaBZD() {
  const { data, error } = await db.from("backups").select("id,quando,dados").order("id", { ascending: false }).limit(1).maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const d: any = {};
  for (const [k, v] of Object.entries(data.dados || {})) if (!/^(fin_|mc_)/.test(k)) d[k] = v;
  return { app: "BZD", quando: data.quando, tabelas: d };
}

// Responde só às ações desta área; devolve null quando a ação é de outra área.
export async function areaSistema(c: Ctx): Promise<Response | null> {
  const { req, b, eu, admin, P, COMO, ip, _REQ } = c;
  switch (b.acao) {
      // Rider da casa (PDF ou fotos) x o nosso rider: a IA lista só o que FALTA ou não bate, a partir do que está escrito nos dois
      case "lixeira_listar": {
        const desde = new Date(Date.now() - LIX_DIAS * 86400e3).toISOString();
        const { data } = await db.from("lixeira").select("id,tipo,rotulo,show_id,dados,apagado_por,apagado_em").gte("apagado_em", desde).order("apagado_em", { ascending: false }).limit(300);
        const L = ((data || []) as any[]).filter((l) => podeRestaurar(l, eu, admin, P));
        const ids = [...new Set(L.map((l) => l.show_id).filter(Boolean))];
        const { data: ss } = ids.length ? await db.from("shows").select("id,data,titulo").in("id", ids) : { data: [] };
        const SM: any = {}; for (const s of (ss || []) as any[]) SM[s.id] = s;
        return out({ dias: LIX_DIAS, itens: L.map((l) => ({ id: l.id, tipo: l.tipo, rotulo: l.rotulo, apagado_por: l.apagado_por, apagado_em: l.apagado_em, show: l.show_id && SM[l.show_id] ? { id: l.show_id, data: SM[l.show_id].data, titulo: SM[l.show_id].titulo } : null })) });
      }

      case "lixeira_restaurar": {
        const { data: l } = await db.from("lixeira").select("*").eq("id", Number(b.id)).maybeSingle();
        if (!l || Date.parse(l.apagado_em) < Date.now() - LIX_DIAS * 86400e3) return out({ erro: "Isso já saiu da lixeira." }, 404);
        if (!podeRestaurar(l, eu, admin, P)) return out({ erro: "Seu perfil não pode recuperar isso." }, 403);
        for (const a of l.arquivos || []) if (a && a.em) await db.storage.from(a.b).move(a.em, a.de);
        const d = l.dados || {};
        let er: any = null;
        if (l.tipo === "show") {
          ({ error: er } = await db.from("shows").update({ status: d.status || "A CONFIRMAR", atualizado_por: eu.nome, atualizado_em: new Date().toISOString() }).eq("id", l.show_id).eq("status", "EXCLUIDO"));
          // recuperado: a sincronização da Mídia Sonora volta a acompanhar esse show
          if (!er) { const { data: sr } = await db.from("shows").select("ms_id").eq("id", l.show_id).maybeSingle(); if (sr && sr.ms_id) await db.from("ms_ignorados").delete().eq("ms_id", sr.ms_id); }
        } else if (l.tipo === "pasta") ({ error: er } = await db.from("show_arquivos").upsert(d));
        else if (l.tipo === "viagem") ({ error: er } = await db.from("voos").upsert(d));
        else if (l.tipo === "mural") ({ error: er } = await db.from("mural").upsert(d));
        else if (l.tipo === "perfil") ({ error: er } = await db.from("perfis").upsert(d));
        else if (l.tipo === "midia_post") ({ error: er } = await db.from("midia_posts").upsert(d));
        else if (l.tipo === "midia_ideia") ({ error: er } = await db.from("midia_ideias").upsert(d));
        else if (l.tipo === "midia_acervo") ({ error: er } = await db.from("midia_acervo").upsert(d));
        else if (l.tipo === "mensagem") {
          const { data: ax } = await db.from("acoes").select("id").eq("id", d.acao_id).maybeSingle();
          if (!ax) return out({ erro: "A ação dessa mensagem foi apagada. Recupere a ação primeiro." }, 409);
          ({ error: er } = await db.from("acao_mensagens").upsert(d));
        }
        else if (l.tipo === "acao") {
          ({ error: er } = await db.from("acoes").upsert(d.acao));
          if (!er && (d.evolucoes || []).length) ({ error: er } = await db.from("acao_evolucao").upsert(d.evolucoes));
          if (!er && (d.mensagens || []).length) ({ error: er } = await db.from("acao_mensagens").upsert(d.mensagens));
        }
        if (er) throw er;
        await db.from("lixeira").delete().eq("id", l.id);
        if (l.show_id) await hGravar(String(l.show_id), eu.nome, [{ campo: "recuperado", para: (l.tipo === "show" ? "o show" : l.rotulo).slice(0, 200) }]);
        return out({ ok: true, tipo: l.tipo, show_id: l.show_id || null });
      }

      // Erro de JavaScript no celular de alguém (nucleo.js, BZD.relatar): entra na mesma lista de erros, funcao "tela".
      // No máximo 30 por pessoa por hora, para um erro em laço não encher a tabela.
      case "erro_tela": {
        const msg = String(b.msg || "").slice(0, 600), tela = String(b.tela || "").slice(0, 80);
        if (!msg) return out({ ok: true });
        const { count } = await db.from("erros").select("id", { count: "exact", head: true }).eq("funcao", "tela").eq("usuario", eu.nome).gte("quando", new Date(Date.now() - 3600e3).toISOString());
        if ((count || 0) >= 30) return out({ ok: true, limite: true });
        await db.from("erros").insert({ funcao: "tela", acao: tela, usuario: COMO ? eu.nome + " (visto pelo admin)" : eu.nome, msg });
        return out({ ok: true });
      }

      case "erros": {
        if (!admin) return out({ erro: "Só admin" }, 403);
        const { data } = await db.from("erros").select("*").order("id", { ascending: false }).limit(50);
        const { data: bk } = await db.from("backups").select("id,quando").order("id", { ascending: false }).limit(30);
        return out({ erros: data || [], backups: bk || [] });
      }

      case "backup_agora": {
        if (!admin) return out({ erro: "Só admin" }, 403);
        const { data, error } = await db.rpc("bzd_backup");
        if (error) throw error;
        return out({ ok: true, id: data });
      }

      case "backup_baixar": {
        if (!admin) return out({ erro: "Só admin" }, 403);
        const c = await copiaBZD();
        return c ? out(c) : out({ erro: "Ainda não há cópia" }, 404);
      }

      case "importar": {
        if (!admin) return out({ erro: "Só admin" }, 403);
        const linhas = b.linhas || [];
        if (b.tabela === "shows") {
          const { error } = await db.from("shows").upsert(linhas.map((l: any) => eqNormalizar(l)));
          if (error) throw error;
        } else if (b.tabela === "contatos") {
          // Mescla mantendo os ids (contatos dos eventos apontam para eles). Contatos do celular não são apagados.
          const ex: any[] = [];
          for (let de = 0; ; de += 1000) { const { data } = await db.from("contatos").select("id,nome,telefone,grupo").range(de, de + 999); ex.push(...(data || [])); if (!data || data.length < 1000) break; }
          const porTel: any = {}, porNome: any = {}, usados = new Set<number>();
          for (const c of ex) { const k = telKey(c.telefone); if (k && !porTel[k]) porTel[k] = c; const n = nomeKey(c.nome); if (n && !porNome[n]) porNome[n] = c; }
          const novos: any[] = [];
          for (const l of linhas) {
            const k = telKey(l.telefone), n = nomeKey(l.nome);
            let c = (k && porTel[k]) || (n && porNome[n]);
            if (c && usados.has(c.id)) c = null;
            if (c) { usados.add(c.id); const up = { ...l }; delete up.id; if (!up.grupo && c.grupo) up.grupo = c.grupo === "celular" ? "" : c.grupo; const { error } = await db.from("contatos").update(up).eq("id", c.id); if (error) throw error; }
            else { const nv = { ...l }; delete nv.id; novos.push(nv); }
          }
          for (let i = 0; i < novos.length; i += 200) { const { error } = await db.from("contatos").insert(novos.slice(i, i + 200)); if (error) throw error; }
          const apagar = ex.filter((c) => !usados.has(c.id) && c.grupo !== "celular").map((c) => c.id);
          for (let i = 0; i < apagar.length; i += 200) await db.from("contatos").delete().in("id", apagar.slice(i, i + 200));
        } else if (["itens", "marcacoes", "pendencias"].includes(b.tabela)) {
          for (let i = 0; i < linhas.length; i += 500) {
            const { error } = await db.from(b.tabela).upsert(linhas.slice(i, i + 500));
            if (error) throw error;
          }
        } else return out({ erro: "tabela?" }, 400);
        return out({ ok: true, n: linhas.length });
      }
  }
  return null;
}
