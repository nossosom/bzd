// Servidor do app BZD, área: Equipe, login e perfis de acesso.
// Parte da função bzd (etapa 7: servidor por área). O index.ts confere quem chamou e passa para cá.
import { Ctx, db, lixo, out } from "./base.ts";

// Responde só às ações desta área; devolve null quando a ação é de outra área.
export async function areaEquipe(c: Ctx): Promise<Response | null> {
  const { req, b, eu, admin, P, COMO, ip, _REQ } = c;
  switch (b.acao) {
      case "login": {
        // quem já entrou no app: grava a última entrada (no máximo 1 vez por hora; o modo ver como não conta)
        if (!COMO && (!eu.visto_em || Date.now() - Date.parse(eu.visto_em) > 3600e3)) {
          const { error } = await db.from("equipe").update({ visto_em: new Date().toISOString() }).eq("id", eu.id);
          if (error) console.error("visto_em", error.message);
        }
        return out({ id: eu.id, nome: eu.nome, papel: eu.papel, perfil: eu.perfil || "", perm: P, ...(COMO ? { como: COMO } : {}) });
      }

      case "perfis": {
        const { data } = await db.from("perfis").select("*").order("ordem");
        return out({ perfis: data || [] });
      }

      case "perfil_salvar": {
        const p = b.perfil || {};
        const chave = String(p.chave || p.nome || "").trim().toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
        if (!chave || !String(p.nome || "").trim()) return out({ erro: "Coloque o nome do perfil" }, 400);
        const { error } = await db.from("perfis").upsert({ chave, nome: String(p.nome).trim(), perm: p.perm || {}, setores: p.setores || [], ordem: p.ordem ?? 99 });
        if (error) throw error;
        const { data } = await db.from("perfis").select("*").order("ordem");
        return out({ perfis: data || [], chave });
      }

      case "perfil_excluir": {
        const { count } = await db.from("equipe").select("id", { count: "exact", head: true }).eq("perfil", b.chave);
        if (count) return out({ erro: "Tem " + count + " pessoa(s) nesse perfil. Mude o perfil delas antes." }, 400);
        const { data: pfx } = await db.from("perfis").select("*").eq("chave", b.chave).maybeSingle();
        if (pfx) await lixo("perfil", "Perfil " + (pfx.nome || pfx.chave), null, pfx, [], eu.nome);
        await db.from("perfis").delete().eq("chave", b.chave);
        const { data } = await db.from("perfis").select("*").order("ordem");
        return out({ perfis: data || [] });
      }

      case "equipe": {
        if (!admin && P.equipe < 1) return out({ erro: "Sem acesso" }, 403);
        if (b.editar && b.editar.id) {
          const e = b.editar, up = {};
          if (!admin) { const { data: alvo } = await db.from("equipe").select("papel").eq("id", e.id).maybeSingle(); if (alvo && alvo.papel === "admin") return out({ erro: "Só o admin edita o admin" }, 403); if (Number(e.id) === eu.id) { delete e.perm; delete e.perfil; } }
          for (const k of ["nome", "cargo", "perfil", "codigo", "ativo", "perm", "telefone"]) if (k in e) up[k] = typeof e[k] === "string" ? e[k].trim() || null : e[k];
          if ("codigo" in up && !up.codigo) delete up.codigo;
          if ("nome" in up && !up.nome) delete up.nome;
          const { error } = await db.from("equipe").update(up).eq("id", e.id);
          if (error) throw error;
        }
        if (b.novo) {
          if (!admin) b.novo.papel = "equipe";
          const { error } = admin ? await db.from("equipe").upsert(b.novo, { onConflict: "codigo" }) : await db.from("equipe").insert(b.novo);
          if (error) throw error;
        }
        const { data } = await db.from("equipe").select("*").order("nome");
        if (!admin) return out({ equipe: (data || []).map((x: any) => x.papel === "admin" ? { ...x, codigo: null } : x) });
        // só o admin vê quem ligou o aviso das 9h no celular (para saber quem ainda falta chamar)
        const { data: ins } = await db.from("push_inscricoes").select("equipe_id");
        const av = new Set((ins || []).map((i: any) => i.equipe_id));
        return out({ equipe: (data || []).map((x: any) => ({ ...x, aviso: av.has(x.id) })) });
      }
  }
  return null;
}
