// Servidor do app BZD, área: Pasta do show: arquivos.
// Parte da função bzd (etapa 7: servidor por área). O index.ts confere quem chamou e passa para cá.
import { Ctx, db, lixo, out } from "./base.ts";
import { hGravar } from "./show.ts";

export const PASTA_LIMITE = 1024 * 1024 * 1024;

export const PASTA_TIPOS = /^(image\/(jpeg|png|webp|heic|heif|gif)|application\/pdf|text\/(plain|csv)|application\/(msword|rtf|vnd\.openxmlformats-officedocument\.[a-z.]+|vnd\.ms-excel|vnd\.ms-powerpoint|vnd\.oasis\.opendocument\.[a-z.]+)|audio\/[a-z0-9.+-]+)$/;

// Grava o arquivo (ou link) na pasta do show e, se não for restrito, anota no histórico do show.
async function guardarArquivo(c: Ctx, nome: string, campos: Record<string, unknown>): Promise<Response> {
  const { b, eu } = c;
  const { data, error } = await db.from("show_arquivos").insert({ show_id: String(b.show_id), nome, restrito: !!b.restrito, autor: eu.nome, ...campos }).select("id").single();
  if (error) throw error;
  if (!b.restrito) await hGravar(String(b.show_id), eu.nome, [{ campo: "pasta", para: nome }]);
  return out({ ok: true, id: data.id });
}

// Responde só às ações desta área; devolve null quando a ação é de outra área.
export async function areaPasta(c: Ctx): Promise<Response | null> {
  const { req, b, eu, admin, P, COMO, ip, _REQ } = c;
  switch (b.acao) {
      // Pasta do show: fotos, PDFs e documentos no Storage privado (bzd-pastas) e links do Google Drive.
      // Arquivo "restrito" (contrato, nota) só aparece para quem edita shows.
      case "pasta_listar": {
        if (!b.show_id) return out({ erro: "Falta o show" }, 400);
        const edita = admin || (P.agenda || 0) >= 2;
        let qb = db.from("show_arquivos").select("id,show_id,nome,tipo,tamanho,caminho,balde,link,restrito,autor,criado_em").eq("show_id", String(b.show_id)).order("criado_em", { ascending: false }).limit(200);
        if (!edita) qb = qb.eq("restrito", false);
        const { data, error } = await qb;
        if (error) throw error;
        const itens: any[] = data || [];
        // cada arquivo no seu balde: bzd-pastas (pasta do show) ou mural (fotos e vídeos do antigo mural, 21/12/2026)
        for (const bd of [...new Set(itens.filter((x: any) => x.caminho).map((x: any) => x.balde || "bzd-pastas"))] as string[]) {
          const paths = itens.filter((x: any) => x.caminho && (x.balde || "bzd-pastas") === bd).map((x: any) => x.caminho);
          const { data: su } = await db.storage.from(bd).createSignedUrls(paths, 6 * 3600);
          const mp: Record<string, string> = {};
          (su || []).forEach((x: any) => { if (x.signedUrl && x.path) mp[x.path] = x.signedUrl; });
          itens.forEach((x: any) => { if (x.caminho && (x.balde || "bzd-pastas") === bd) x.url = mp[x.caminho] || null; });
        }
        const r: any = { itens: itens.map((x: any) => ({ ...x, caminho: undefined, balde: undefined, apaga: admin || (P.agenda || 0) >= 3 || x.autor === eu.nome })), edita };
        if (admin) {
          const { data: tt } = await db.from("show_arquivos").select("tamanho");
          r.uso = { bytes: (tt || []).reduce((a: number, x: any) => a + (Number(x.tamanho) || 0), 0), limite: PASTA_LIMITE };
        }
        return out(r);
      }

      case "pasta_upload_url": {
        if (!b.show_id) return out({ erro: "Falta o show" }, 400);
        const tipo = String(b.tipo || "").toLowerCase(), tam = Number(b.tamanho) || 0;
        if (!PASTA_TIPOS.test(tipo)) return out({ erro: "Esse tipo de arquivo não entra na pasta. Vídeo e arquivo grande: cole o link do Google Drive." }, 400);
        if (tam <= 0 || tam > 50 * 1024 * 1024) return out({ erro: "Arquivo acima de 50 MB. Suba no Google Drive e cole o link." }, 400);
        const { data: tt } = await db.from("show_arquivos").select("tamanho");
        const usado = (tt || []).reduce((a: number, x: any) => a + (Number(x.tamanho) || 0), 0);
        if (usado + tam > PASTA_LIMITE * 0.95) return out({ erro: "O espaço da pasta está quase cheio. Use um link do Google Drive." }, 400);
        const ext = (String(b.nome || "").match(/\.([a-z0-9]{1,5})$/i) || [, "bin"])[1].toLowerCase();
        const path = String(b.show_id).replace(/[^a-zA-Z0-9_-]/g, "_") + "/" + Date.now() + "-" + Math.random().toString(36).slice(2, 8) + "." + ext;
        const { data, error } = await db.storage.from("bzd-pastas").createSignedUploadUrl(path);
        if (error) throw error;
        return out({ path, signedUrl: data.signedUrl });
      }

      case "pasta_salvar": {
        if (!b.show_id || !b.caminho) return out({ erro: "Falta o arquivo" }, 400);
        const pre = String(b.show_id).replace(/[^a-zA-Z0-9_-]/g, "_") + "/";
        let cam = String(b.caminho);
        // arquivo que subiu para a IA ler (ia_upload_url): muda para a pasta do show em vez de subir de novo
        if (/^ia\/\d{8}\/[a-z0-9-]{6,40}\.[a-z]{3,4}$/.test(cam)) {
          const novo = pre + Date.now() + "-" + cam.split("/").pop();
          const { error: em } = await db.storage.from("bzd-pastas").move(cam, novo);
          if (em) return out({ erro: "O arquivo não chegou. Tente de novo." }, 400);
          cam = novo;
        }
        if (!cam.startsWith(pre) || cam.includes("..")) return out({ erro: "Arquivo inválido" }, 400);
        const nomeArq = cam.slice(pre.length);
        const { data: ls } = await db.storage.from("bzd-pastas").list(pre.slice(0, -1), { search: nomeArq, limit: 5 });
        const obj = (ls || []).find((o: any) => o.name === nomeArq);
        if (!obj) return out({ erro: "O arquivo não chegou. Tente de novo." }, 400);
        const tam = Number(obj.metadata?.size) || 0;
        if (tam > 50 * 1024 * 1024) { await db.storage.from("bzd-pastas").remove([cam]); return out({ erro: "Arquivo acima de 50 MB" }, 400); }
        const nome = String(b.nome || nomeArq).trim().slice(0, 140) || nomeArq;
        return await guardarArquivo(c, nome, { tipo: String(obj.metadata?.mimetype || b.tipo || "").slice(0, 100), tamanho: tam, caminho: cam });
      }

      case "pasta_link": {
        if (!b.show_id) return out({ erro: "Falta o show" }, 400);
        let u: URL;
        try { u = new URL(String(b.url || "").trim()); } catch (_) { return out({ erro: "Cole um link que comece com https://" }, 400); }
        if (u.protocol !== "https:") return out({ erro: "Cole um link que comece com https://" }, 400);
        const nome = String(b.nome || "").trim().slice(0, 140) || (/drive\.google\.com|docs\.google\.com/.test(u.hostname) ? "Arquivo no Google Drive" : u.hostname);
        return await guardarArquivo(c, nome, { tipo: "link", tamanho: 0, link: u.toString().slice(0, 2000) });
      }

      case "pasta_excluir": {
        const { data: a } = await db.from("show_arquivos").select("*").eq("id", Number(b.id)).maybeSingle();
        if (!a) return out({ erro: "Arquivo não encontrado" }, 404);
        if (!admin && (P.agenda || 0) < 3 && a.autor !== eu.nome) return out({ erro: "Só quem adicionou ou o admin pode apagar" }, 403);
        await lixo("pasta", a.nome || "Arquivo", a.show_id, a, a.caminho ? [{ b: a.balde || "bzd-pastas", p: a.caminho }] : [], eu.nome);
        const { error } = await db.from("show_arquivos").delete().eq("id", a.id);
        if (error) throw error;
        return out({ ok: true });
      }
  }
  return null;
}
