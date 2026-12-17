// Servidor do app BZD, área: Mural do show.
// Parte da função bzd (etapa 7: servidor por área). O index.ts confere quem chamou e passa para cá.
import { Ctx, db, lixo, out } from "./base.ts";

// Responde só às ações desta área; devolve null quando a ação é de outra área.
export async function areaMural(c: Ctx): Promise<Response | null> {
  const { req, b, eu, admin, P, COMO, ip, _REQ } = c;
  switch (b.acao) {
      case "mural_upload_url": {
      if (!b.show_id) return out({ erro: "Falta o show" }, 400);
      const ext = String(b.ext || "bin").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 5) || "bin";
      const path = String(b.show_id).replace(/[^a-zA-Z0-9_-]/g, "_") + "/" + Date.now() + "-" + Math.random().toString(36).slice(2, 8) + "." + ext;
      const { data, error } = await db.storage.from("mural").createSignedUploadUrl(path);
      if (error) throw error;
      return out({ path, signedUrl: data.signedUrl });
    }

    case "mural_postar": {
      if (!b.show_id) return out({ erro: "Falta o show" }, 400);
      const texto = String(b.texto || "").trim().slice(0, 5000);
      const arquivo = b.arquivo ? String(b.arquivo) : null;
      if (!texto && !arquivo) return out({ erro: "Mensagem vazia" }, 400);
      const tipo = ["texto", "imagem", "video"].includes(b.tipo) ? b.tipo : (arquivo ? "imagem" : "texto");
      const { error } = await db.from("mural").insert({ show_id: b.show_id, autor: eu.nome, texto, arquivo, tipo });
      if (error) throw error;
      return out({ ok: true });
    }

    case "mural_listar": {
      const { data, error } = await db.from("mural").select("*").eq("show_id", b.show_id).order("criado_em", { ascending: false }).limit(100);
      if (error) throw error;
      const itens: any[] = data || [];
      const paths = itens.filter((x: any) => x.arquivo).map((x: any) => x.arquivo);
      if (paths.length) {
        const { data: su } = await db.storage.from("mural").createSignedUrls(paths, 6 * 3600);
        const mp: Record<string, string> = {};
        (su || []).forEach((x: any) => { if (x.signedUrl && x.path) mp[x.path] = x.signedUrl; });
        itens.forEach((x: any) => { if (x.arquivo) x.url = mp[x.arquivo] || null; });
      }
      return out({ itens });
    }

    case "mural_apagar": {
      const { data: mm } = await db.from("mural").select("*").eq("id", b.id).maybeSingle();
      if (!mm) return out({ erro: "Mensagem não encontrada" }, 404);
      if (!admin && (P.agenda || 0) < 3 && mm.autor !== eu.nome) return out({ erro: "Só quem postou ou o admin pode apagar" }, 403);
      await lixo("mural", String(mm.texto || (mm.arquivo ? "Foto ou arquivo" : "Mensagem")).slice(0, 120), mm.show_id || null, mm, mm.arquivo ? [{ b: "mural", p: mm.arquivo }] : [], eu.nome);
      const { error } = await db.from("mural").delete().eq("id", b.id);
      if (error) throw error;
      return out({ ok: true });
    }
  }
  return null;
}
