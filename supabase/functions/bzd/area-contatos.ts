// Servidor do app BZD, área: Contatos.
// Parte da função bzd (etapa 7: servidor por área). O index.ts confere quem chamou e passa para cá.
import { Ctx, db, out, telKey } from "./base.ts";

// Responde só às ações desta área; devolve null quando a ação é de outra área.
export async function areaContatos(c: Ctx): Promise<Response | null> {
  const { req, b, eu, admin, P, COMO, ip, _REQ } = c;
  switch (b.acao) {
      case "contatos": {
        const q = String(b.q || "").replace(/[,()%*\\:"]/g, " ").trim().slice(0, 80);
        const lim = Math.min(Number(b.limite) || 50, 8000);
        const todos: any[] = [];
        for (let de = 0; de < lim; de += 1000) {
          let qb = db.from("contatos").select("*").order("nome").order("id").range(de, Math.min(de + 999, lim - 1));
          if (!admin && (P.contatos || 0) < 2) qb = qb.or("grupo.is.null,grupo.neq.celular");
          if (q) qb = qb.or(`nome.ilike.%${q}%,empresa.ilike.%${q}%,cidade.ilike.%${q}%,funcao.ilike.%${q}%,notas.ilike.%${q}%,telefone.ilike.%${q}%`);
          const { data, error } = await qb;
          if (error) throw error;
          todos.push(...(data || []));
          if (!data || data.length < 1000) break;
        }
        return out({ contatos: todos });
      }

      case "salvar_contato": {
        if (!admin && P.contatos < 2) return out({ erro: "Só o Artur pode editar contatos" }, 403);
        const c = b.contato || {};
        const nome = String(c.nome || "").trim();
        if (!nome) return out({ erro: "Informe o nome" }, 400);
        const reg: any = { nome, tipo: c.tipo || "Técnico/fornecedor", funcao: c.funcao || "", area: c.area || "", empresa: c.empresa || "", cidade: c.cidade || "", datas: c.datas || "", telefone: c.telefone || "", notas: c.notas || "", grupo: "app" };
        if (c.id) {
          const { data: ant } = await db.from("contatos").select("fonte,estado").eq("id", c.id).maybeSingle();
          reg.fonte = (ant && ant.fonte) ? ant.fonte : "App – " + eu.nome;
          const { data, error } = await db.from("contatos").update(reg).eq("id", c.id).select("*").single();
          if (error) throw error;
          return out({ ok: true, contato: data });
        }
        reg.fonte = "App – " + eu.nome;
        const { data, error } = await db.from("contatos").insert(reg).select("*").single();
        if (error) throw error;
        return out({ ok: true, contato: data });
      }

      case "contatos_celular": {
        if (!admin) return out({ erro: "Só admin" }, 403);
        const itens = Array.isArray(b.itens) ? b.itens : [];
        const ex: any[] = [];
        for (let de = 0; ; de += 1000) { const { data } = await db.from("contatos").select("id,telefone,grupo").range(de, de + 999); ex.push(...(data || [])); if (!data || data.length < 1000) break; }
        const tem = new Set(ex.map((c) => telKey(c.telefone)).filter(Boolean));
        const novos: any[] = [];
        for (const it of itens) {
          const nome = String(it.nome || "").trim(), k = telKey(it.telefone);
          if (!nome || !k || tem.has(k)) continue;
          tem.add(k);
          novos.push({ nome, telefone: String(it.telefone || "").trim(), empresa: String(it.empresa || "").slice(0, 200), funcao: String(it.funcao || "").slice(0, 200), notas: String(it.notas || "").slice(0, 500), tipo: "Celular", area: "", cidade: "", datas: "", grupo: "celular", fonte: "Celular (Google)" });
        }
        for (let i = 0; i < novos.length; i += 200) { const { error } = await db.from("contatos").insert(novos.slice(i, i + 200)); if (error) throw error; }
        return out({ ok: true, novos: novos.length, total: itens.length });
      }

      case "contatos_app": {
        if (!admin) return out({ erro: "Só admin" }, 403);
        const { data, error } = await db.from("contatos").select("*").eq("grupo", "app");
        if (error) throw error;
        return out({ contatos: data || [] });
      }
  }
  return null;
}
