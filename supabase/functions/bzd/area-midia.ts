// Servidor do app BZD, área: Mídia social.
// Parte da função bzd (etapa 7: servidor por área). O index.ts confere quem chamou e passa para cá.
import { Ctx, REQ, db, hojeBR, lixo, out } from "./base.ts";
import { gemini } from "./ia.ts";

// Responde só às ações desta área; devolve null quando a ação é de outra área.
export async function areaMidia(c: Ctx): Promise<Response | null> {
  const { req, b, eu, admin, P, COMO, ip, _REQ } = c;
  switch (b.acao) {
      /* ===== Mídia social: números das redes, calendário de posts dos shows, ideias, acervo =====
         nível da área "midia": 1 ver e aprovar posts, 2 ver e editar. Nada aqui publica nas redes. */
      case "midia_dados":

 case "midia_status":

 case "midia_post_salvar":

 case "midia_post_excluir":

 case "midia_publico":

      case "midia_ideia_salvar":

 case "midia_ideia_excluir":

 case "midia_ideias_ia":

 case "midia_acervo_salvar":

 case "midia_acervo_excluir":

      case "midia_leitura_salvar":

 case "midia_print": {
        const MD = admin ? 2 : Number(P.midia || 0);
        if (MD < 1) return out({ erro: "Seu perfil não tem acesso à Mídia." }, 403);
        const precisa2 = !["midia_dados", "midia_status"].includes(b.acao);
        if (precisa2 && MD < 2) return out({ erro: "Seu perfil só pode ver a Mídia e aprovar posts." }, 403);
        const txt = (v: any, n = 300) => String(v ?? "").trim().slice(0, n);
        const dataOk = (v: any) => /^\d{4}-\d{2}-\d{2}$/.test(String(v || "")) ? String(v) : null;
        const agora = new Date().toISOString();
        switch (b.acao) {
          case "midia_dados": {
            const [le, sh, pu, po, ide, ac] = await Promise.all([
              db.from("midia_leituras").select("*").order("lido_em", { ascending: false }).order("id", { ascending: false }).limit(400),
              db.from("shows").select("id,data,inicio,titulo,local,status").gte("data", hojeBR(-3)).lte("data", hojeBR(75)).order("data").order("inicio"),
              db.from("midia_shows").select("show_id,publico"),
              db.from("midia_posts").select("*").gte("data", hojeBR(-45)).order("data"),
              db.from("midia_ideias").select("*").order("id", { ascending: false }).limit(200),
              db.from("midia_acervo").select("*").order("id", { ascending: false }).limit(500),
            ]);
            for (const r of [le, sh, pu, po, ide, ac]) if (r.error) throw r.error;
            const shows = ((sh.data || []) as any[]).filter((s) => !/^(EXCLUIDO|OUTROS|ENSAIO|LEMBRETES|CANCELADO)$/i.test(String(s.status || "")) && String(s.status || "").trim());
            return out({ nivel: MD, nome: eu.nome, hoje: hojeBR(), leituras: le.data || [], shows, publico: Object.fromEntries(((pu.data || []) as any[]).map((x) => [x.show_id, x.publico])), posts: po.data || [], ideias: ide.data || [], acervo: ac.data || [] });
          }
          case "midia_status": {
            const st = Number(b.status);
            if (!(st >= 0 && st <= 4)) return out({ erro: "Status inválido" }, 400);
            let atual: any = null;
            if (b.id) ({ data: atual } = await db.from("midia_posts").select("*").eq("id", Number(b.id)).maybeSingle());
            else if (b.show_id && b.tipo) ({ data: atual } = await db.from("midia_posts").select("*").eq("show_id", String(b.show_id)).eq("tipo", String(b.tipo)).maybeSingle());
            if (b.id && !atual) return out({ erro: "Esse post não existe mais." }, 404);
            const de = atual ? Number(atual.status) : 0;
            // quem só vê (capas) aprova: de Editado para Aprovado, ou desfaz a aprovação
            if (MD < 2 && !((de === 2 && st === 3) || (de === 3 && st === 2))) return out({ erro: "Você pode aprovar posts já editados. O resto fica com quem cuida das redes." }, 403);
            if (atual) {
              const { data, error } = await db.from("midia_posts").update({ status: st, atualizado_por: eu.nome, atualizado_em: agora }).eq("id", atual.id).select().single();
              if (error) throw error; return out({ post: data });
            }
            if (!b.show_id || !b.tipo || !dataOk(b.data) || !txt(b.titulo)) return out({ erro: "Faltam dados do post" }, 400);
            const { data, error } = await db.from("midia_posts").insert({ show_id: String(b.show_id), tipo: txt(b.tipo, 40), data: dataOk(b.data), titulo: txt(b.titulo, 120), descricao: txt(b.descricao, 300) || null, status: st, criado_por: eu.nome, atualizado_por: eu.nome, atualizado_em: agora }).select().single();
            if (error) throw error; return out({ post: data });
          }
          case "midia_post_salvar": {
            const p = b.post || {};
            const d: any = { data: dataOk(p.data), titulo: txt(p.titulo, 120), descricao: txt(p.descricao, 600) || null, rede: txt(p.rede, 40) || null, show_id: txt(p.show_id, 120) || null, atualizado_por: eu.nome, atualizado_em: agora };
            if (!d.data || !d.titulo) return out({ erro: "Coloque o título e a data do post" }, 400);
            let r: any;
            if (p.id) r = await db.from("midia_posts").update(d).eq("id", Number(p.id)).select().single();
            else r = await db.from("midia_posts").insert({ ...d, tipo: null, status: 0, ideia_id: p.ideia_id ? Number(p.ideia_id) : null, criado_por: eu.nome }).select().single();
            if (r.error) throw r.error;
            if (!p.id && p.ideia_id) await db.from("midia_ideias").update({ status: "calendario" }).eq("id", Number(p.ideia_id));
            return out({ post: r.data });
          }
          case "midia_post_excluir": {
            const { data: x } = await db.from("midia_posts").select("*").eq("id", Number(b.id)).maybeSingle();
            if (!x) return out({ ok: true });
            if (x.tipo) return out({ erro: "Post do pacote do show não se apaga: marque o show como fechado para tirar os posts dele." }, 400);
            await lixo("midia_post", "Post " + (x.titulo || ""), x.show_id || null, x, [], eu.nome);
            await db.from("midia_posts").delete().eq("id", x.id);
            if (x.ideia_id) await db.from("midia_ideias").update({ status: "nova" }).eq("id", x.ideia_id).eq("status", "calendario");
            return out({ ok: true });
          }
          case "midia_publico": {
            if (!b.show_id) return out({ erro: "Falta o show" }, 400);
            const { error } = await db.from("midia_shows").upsert({ show_id: String(b.show_id), publico: !!b.publico, atualizado_por: eu.nome, atualizado_em: agora });
            if (error) throw error; return out({ ok: true });
          }
          case "midia_ideia_salvar": {
            const i = b.ideia || {};
            const d: any = { titulo: txt(i.titulo, 120), texto: txt(i.texto, 800) || null, base: txt(i.base, 200) || null };
            if (i.status && ["nova", "calendario", "descartada"].includes(i.status)) d.status = i.status;
            if (!i.id && !d.titulo) return out({ erro: "Coloque o título da ideia" }, 400);
            if (i.id && !d.titulo) delete d.titulo;
            if (i.id) { for (const k of ["texto", "base"]) if (!(k in i)) delete d[k]; }
            const r = i.id ? await db.from("midia_ideias").update(d).eq("id", Number(i.id)).select().single() : await db.from("midia_ideias").insert({ ...d, criado_por: eu.nome }).select().single();
            if (r.error) throw r.error; return out({ ideia: r.data });
          }
          case "midia_ideia_excluir": {
            const { data: x } = await db.from("midia_ideias").select("*").eq("id", Number(b.id)).maybeSingle();
            if (x) { await lixo("midia_ideia", "Ideia " + (x.titulo || ""), null, x, [], eu.nome); await db.from("midia_ideias").delete().eq("id", x.id); }
            return out({ ok: true });
          }
          case "midia_ideias_ia": {
            const [le, sh, ac, ide] = await Promise.all([
              db.from("midia_leituras").select("lido_em,rede,valor,rotulo,detalhe,dados").order("lido_em", { ascending: false }).limit(40),
              db.from("shows").select("data,titulo,status").gte("data", hojeBR()).lte("data", hojeBR(45)).order("data"),
              db.from("midia_acervo").select("titulo,tipo,detalhe").limit(60),
              db.from("midia_ideias").select("titulo,status").order("id", { ascending: false }).limit(40),
            ]);
            const prompt = `Você ajuda o videomaker do grupo de pagode Benzadeus (Brasília) a planejar posts nas redes (Instagram, TikTok, YouTube, Facebook).
Hoje é ${hojeBR()}. Use SÓ os dados abaixo. Não invente número nenhum: cite números só se estiverem nos dados.
NÚMEROS LIDOS (mais novos primeiro): ${JSON.stringify(le.data || []).slice(0, 6000)}
PRÓXIMOS SHOWS: ${JSON.stringify((sh.data || []).filter((s: any) => /CONFIRMADO|ON|PARTICIPA/i.test(s.status || ""))).slice(0, 3000)}
ACERVO DE VÍDEOS: ${JSON.stringify(ac.data || []).slice(0, 2000)}
IDEIAS QUE JÁ EXISTEM (não repita): ${JSON.stringify(ide.data || []).slice(0, 2000)}
Devolva JSON {"ideias":[{"titulo":"até 50 caracteres","texto":"2 frases em português do Brasil: o que gravar ou postar e por quê","base":"de onde veio a ideia, curto (ex.: YouTube 7,8 mi; Agenda 19/12)"}]} com 5 ideias práticas para os próximos 15 dias, ligadas aos shows e ao que já rende.`;
            const j = await gemini(prompt);
            const L = (Array.isArray(j?.ideias) ? j.ideias : []).slice(0, 6).map((i: any) => ({ titulo: txt(i.titulo, 120), texto: txt(i.texto, 800) || null, base: txt(i.base, 200) || null, criado_por: "IA · " + eu.nome })).filter((i: any) => i.titulo);
            if (!L.length) return out({ erro: "A IA não trouxe ideias desta vez. Tente de novo." }, 502);
            const { data, error } = await db.from("midia_ideias").insert(L).select();
            if (error) throw error; return out({ ideias: data || [] });
          }
          case "midia_acervo_salvar": {
            const a = b.item || {};
            let link = txt(a.link, 500);
            if (link && !/^https:\/\/[^\s]+$/i.test(link)) return out({ erro: "O link precisa começar com https://" }, 400);
            const d: any = { titulo: txt(a.titulo, 120), tipo: txt(a.tipo, 30) || null, detalhe: txt(a.detalhe, 200) || null, show_id: txt(a.show_id, 120) || null, data: dataOk(a.data), link: link || null, quem: txt(a.quem, 80) || null };
            if (!d.titulo) return out({ erro: "Coloque o nome do vídeo" }, 400);
            const r = a.id ? await db.from("midia_acervo").update(d).eq("id", Number(a.id)).select().single() : await db.from("midia_acervo").insert({ ...d, criado_por: eu.nome }).select().single();
            if (r.error) throw r.error; return out({ item: r.data });
          }
          case "midia_acervo_excluir": {
            const { data: x } = await db.from("midia_acervo").select("*").eq("id", Number(b.id)).maybeSingle();
            if (x) { await lixo("midia_acervo", "Vídeo " + (x.titulo || ""), x.show_id || null, x, [], eu.nome); await db.from("midia_acervo").delete().eq("id", x.id); }
            return out({ ok: true });
          }
          case "midia_leitura_salvar": {
            const L = (Array.isArray(b.leituras) ? b.leituras : [b.leitura]).filter(Boolean).slice(0, 8);
            const REDES = ["spotify", "youtube", "tiktok", "instagram", "facebook"];
            const rows = L.map((l: any) => ({ rede: String(l.rede || "").toLowerCase(), valor: Math.round(Number(l.valor)), rotulo: txt(l.rotulo, 40) || null, detalhe: txt(l.detalhe, 120) || null, lido_em: dataOk(l.lido_em) || hojeBR(), fonte: ["print", "à mão"].includes(l.fonte) ? l.fonte : "à mão", autor: eu.nome }))
              .filter((l: any) => REDES.includes(l.rede) && Number.isFinite(l.valor) && l.valor >= 0);
            if (!rows.length) return out({ erro: "Coloque a rede e o número" }, 400);
            const { data, error } = await db.from("midia_leituras").insert(rows).select();
            if (error) throw error; return out({ leituras: data || [] });
          }
          case "midia_print": {
            REQ.imgs = (Array.isArray(b.imagens) ? b.imagens : []).filter((i: any) => i && typeof i.b64 === "string" && i.b64.length < 8000000 && /^image\//.test(String(i.mime || ""))).slice(0, 3).map((i: any) => ({ mime: String(i.mime), b64: i.b64 }));
            if (!REQ.imgs.length) return out({ erro: "Mande um print (imagem)." }, 400);
            const j = await gemini(`Leia o(s) print(s) de redes sociais ou do Spotify for Artists do grupo Benzadeus. Devolva só números que aparecem escritos na imagem, sem estimar.
JSON {"leituras":[{"rede":"spotify|youtube|tiktok|instagram|facebook","valor":número inteiro (ex.: 74,7 mil = 74700),"rotulo":"ouvintes mensais|seguidores|inscritos|...","detalhe":"outra informação curta da mesma tela, ou vazio"}],"obs":"uma frase se algo não deu para ler"}`);
            const L = (Array.isArray(j?.leituras) ? j.leituras : []).slice(0, 8).map((l: any) => ({ rede: String(l.rede || "").toLowerCase(), valor: Math.round(Number(l.valor)), rotulo: txt(l.rotulo, 40), detalhe: txt(l.detalhe, 120) })).filter((l: any) => Number.isFinite(l.valor));
            return out({ leituras: L, obs: txt(j?.obs, 200) });
          }
        }
        return out({ erro: "Ação desconhecida" }, 400);
      }
  }
  return null;
}
