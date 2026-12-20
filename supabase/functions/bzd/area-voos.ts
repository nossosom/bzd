// Servidor do app BZD, área: Voos e cartões de embarque.
// Parte da função bzd (etapa 7: servidor por área). O index.ts confere quem chamou e passa para cá.
// pdf-lib é pesado: só carrega quando chega um cartão em PDF (antes pesava na partida de toda chamada do app)
let PDFm: any = null;
const pdfLib = async () => (PDFm ||= (await import("npm:pdf-lib@1.17.1")).PDFDocument);
import { conferirMeuCartao, dataOk, showsPerto, vooNum } from "../_shared/cartao.ts";
import { acharPessoa } from "../_shared/nomes.ts";
import { Ctx, REQ, db, hhmm, hojeBR, limparLixeira, lixo, nomeKey, out } from "./base.ts";
import { gemini } from "./ia.ts";
import { hGravar } from "./show.ts";

// ---------- Voos e cartões de embarque ----------
export const CARTAO_TIPOS = /^(application\/pdf|image\/(jpeg|png|webp))$/;
export { vooNum };
const MEIO_TX: Record<string, string> = { onibus: "ônibus", van: "van" };
const vooTx = (v: any) => `${v.numero || MEIO_TX[v.meio] || "viagem"} ${v.origem || ""}→${v.destino || ""}`;
const vooHist = (v: any) => ({ campo: "voo", para: `${vooTx(v)} ${String(v.data).split("-").reverse().slice(0, 2).join("/")} ${v.partida || ""} · ${(v.pessoas || []).length} pessoa(s)` });

export function b64bytes(s: string) { const bin = atob(s); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; }

async function pagsPdf(bytes: Uint8Array) { try { return (await (await pdfLib()).load(bytes, { ignoreEncryption: true })).getPageCount(); } catch (_) { return 1; } }

// Grava um trecho (ou junta pessoas e dados a um que já existe com o mesmo número e data). Um caminho só para Lançar e "Mandar meu cartão".
type Viagem = { meio?: string; numero?: string; data?: string; cia?: string; origem?: string; destino?: string; partida?: string; chegada?: string; localizador?: string; pessoas?: number[] };
async function guardarVoo(v: Viagem, show_id: string | null, EQ: Record<number, string>, salvos: any[], quem: string) {
  const numero = vooNum(v.numero), data = dataOk(v.data);
  const meio = ["aviao", "onibus", "van"].includes(String(v.meio)) ? String(v.meio) : "aviao";
  if (!data || (!numero && meio === "aviao")) return null;
  const pessoas = [...new Set((Array.isArray(v.pessoas) ? v.pessoas : []).map(Number))].filter((id: any) => EQ[id]).map((id: any) => ({ id, nome: EQ[id] }));
  let ja: any = numero ? salvos.find((x) => x.numero === numero && x.data === data) : null;
  if (!ja && numero) { const { data: ex } = await db.from("voos").select("*").eq("numero", numero).eq("data", data).limit(1); ja = (ex || [])[0] || null; }
  if (ja) {
    const ps = [...(ja.pessoas || [])]; for (const p of pessoas) if (!ps.some((q: any) => q.id === p.id)) ps.push(p);
    const upd: any = { pessoas: ps };
    for (const k of ["cia", "origem", "destino", "partida", "chegada", "localizador"]) if (!ja[k] && (v as any)[k]) upd[k] = String((v as any)[k]).slice(0, 40);
    if (!ja.show_id && show_id) upd.show_id = show_id;
    const { data: up, error } = await db.from("voos").update(upd).eq("id", ja.id).select("*").single();
    if (error) throw error;
    const i = salvos.findIndex((x) => x.id === up.id); if (i >= 0) salvos[i] = up; else salvos.push(up);
    return up;
  }
  const { data: novo, error } = await db.from("voos").insert({ show_id, meio, numero, data, cia: String(v.cia || "").slice(0, 40), origem: String(v.origem || "").slice(0, 40), destino: String(v.destino || "").slice(0, 40), partida: hhmm(v.partida), chegada: hhmm(v.chegada), localizador: String(v.localizador || "").slice(0, 20), pessoas, criado_por: quem }).select("*").single();
  if (error) throw error;
  novo._novo = true;
  salvos.push(novo);
  return novo;
}

// Guarda o arquivo do cartão (só a página do cartão, se for PDF) na pasta da pessoa e cria a linha em cartoes.
async function guardarCartao(o: { bytes: Uint8Array; tipo: string; pagina: number; pid: number; nome: string; voo: any; c: any; show_id: string | null; data: string; quem: string }) {
  let { bytes } = o;
  const { tipo, pid, voo, c } = o;
  if (tipo === "application/pdf") {
    try {
      const PDFDocument = await pdfLib(), src = await PDFDocument.load(bytes, { ignoreEncryption: true }), n = src.getPageCount();
      if (n > 1) { const pg = Math.min(Math.max(1, Number(o.pagina) || 1), n) - 1; const nv = await PDFDocument.create(); const [cp] = await nv.copyPages(src, [pg]); nv.addPage(cp); bytes = await nv.save(); }
    } catch (_) { /* PDF que não abre: guarda inteiro */ }
  }
  const ext = tipo === "application/pdf" ? "pdf" : (tipo.split("/")[1] || "jpg");
  const cam = `c/${pid}/${o.data}-${vooNum(c.numero) || "voo"}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const { error } = await db.storage.from("bzd-cartoes").upload(cam, bytes, { contentType: tipo });
  if (error) return false;
  const { error: e2 } = await db.from("cartoes").insert({ voo_id: voo?.id || null, show_id: voo?.show_id || o.show_id, pessoa_id: pid, pessoa_nome: o.nome, numero: vooNum(c.numero) || voo?.numero || "", origem: String(c.origem || voo?.origem || "").slice(0, 40), destino: String(c.destino || voo?.destino || "").slice(0, 40), data: o.data, partida: hhmm(c.partida) || voo?.partida || "", assento: String(c.assento || "").slice(0, 8), caminho: cam, tipo, criado_por: o.quem });
  if (e2) { await db.storage.from("bzd-cartoes").remove([cam]); throw e2; }
  return true;
}

async function aprenderNome(nome: any, pid: number) { const ch = nomeKey(nome); if (ch) await db.from("voo_nomes").upsert({ chave: ch, pessoa_id: pid, atualizado_em: new Date().toISOString() }); }

export async function limparCartoes() {
  const lim = hojeBR(-7);
  const { data: velhos } = await db.from("cartoes").select("id,caminho").lt("data", lim).limit(500);
  const cams = (velhos || []).map((c: any) => c.caminho).filter(Boolean);
  if (cams.length) await db.storage.from("bzd-cartoes").remove(cams);
  if ((velhos || []).length) await db.from("cartoes").delete().in("id", (velhos || []).map((c: any) => c.id));
  // arquivos lidos e não salvos (mais de 1 dia)
  const { data: tmp } = await db.storage.from("bzd-cartoes").list("tmp", { limit: 1000 });
  const ontem = Date.now() - 86400e3;
  const vel = (tmp || []).filter((o: any) => Number(String(o.name).split("-")[0]) < ontem).map((o: any) => "tmp/" + o.name);
  if (vel.length) await db.storage.from("bzd-cartoes").remove(vel);
  const lixeira = await limparLixeira();
  return { ok: true, cartoes: cams.length, temporarios: vel.length, lixeira };
}

// Responde só às ações desta área; devolve null quando a ação é de outra área.
export async function areaVoos(c: Ctx): Promise<Response | null> {
  const { req, b, eu, admin, P, COMO, ip, _REQ } = c;
  switch (b.acao) {
      case "voos_ler": {
        const arqs = (Array.isArray(b.arquivos) ? b.arquivos : []).filter((i: any) => i && typeof i.b64 === "string" && CARTAO_TIPOS.test(String(i.mime || ""))).slice(0, 8);
        if (arqs.reduce((a: number, i: any) => a + i.b64.length, 0) > 18e6) return out({ erro: "Os arquivos juntos passaram do limite. Mande em duas vezes." }, 400);
        const texto = String(b.texto || "").slice(0, 60000);
        if (!arqs.length && !texto.trim()) return out({ erro: "Mande a passagem, a mensagem da viagem ou os cartões de embarque." }, 400);
        const MEIOS = ["aviao", "onibus", "van"];
        const meioPedido = MEIOS.includes(String(b.meio)) ? String(b.meio) : "aviao";
        const pags = await Promise.all(arqs.map((a: any) => a.mime === "application/pdf" ? pagsPdf(b64bytes(a.b64)) : 1));
        REQ.imgs = arqs.map((a: any) => ({ mime: String(a.mime), b64: a.b64 }));
        const [{ data: eq }, { data: shs }, { data: nomes }] = await Promise.all([
          db.from("equipe").select("id,nome").eq("ativo", true).order("nome"),
          db.from("shows").select("id,data,titulo,local,status").gte("data", hojeBR(-2)).lte("data", hojeBR(200)).order("data"),
          db.from("voo_nomes").select("chave,pessoa_id"),
        ]);
        const equipe = (eq || []).filter((e: any) => !/^sync\b/i.test(e.nome || ""));
        const vivos = (shs || []).filter((x: any) => x.status !== "EXCLUIDO");
        const prompt = `Você lê passagens e mensagens de viagem (avião, ônibus ou van) e cartões de embarque para a produção da banda Benzadeus (Brasil). Hoje é ${hojeBR()}. Quem mandou disse que a viagem é de ${meioPedido === "aviao" ? "avião" : meioPedido === "onibus" ? "ônibus" : "van"}; use outro meio só se o documento mostrar claramente.
${arqs.map((a: any, i: number) => `Arquivo ${i + 1}: ${a.mime === "application/pdf" ? "PDF com " + pags[i] + " página(s)" : "imagem"}${a.nome ? " (" + String(a.nome).slice(0, 80) + ")" : ""}`).join("\n") || "Sem arquivos."}
${texto.trim() ? "TEXTO COLADO (e-mail ou mensagem):\n" + texto : ""}

TAREFA:
1. voos: cada trecho da viagem (um por número e data; ônibus e van podem não ter número, então use "" e ponha a empresa ou o motorista em cia), com o meio ("aviao", "onibus" ou "van") e todos os passageiros desse trecho, como estão impressos. Inclua também os voos que aparecem só nos cartões de embarque.
2. cartoes: só de avião, e só documentos que são CARTÃO DE EMBARQUE (boarding pass, tem código de barras ou QR e nome de um passageiro). E-ticket, recibo ou confirmação de reserva NÃO é cartão. Um item por cartão: arquivo (1, 2…), página do PDF onde está (1 para imagem), passageiro, voo, data, partida e assento.
3. show_id: o show da AGENDA para o qual é a viagem (o voo de ida costuma ser no dia do show ou 1 a 2 dias antes; o de volta, no dia seguinte). Se não der para saber, null.
Horários em HH:MM no horário local impresso. Origem e destino em código IATA (ex.: BSB, GRU) quando houver, senão a cidade ou o lugar de saída (ex.: hotel).

AGENDA:
${vivos.map((x: any) => `- id=${x.id} | ${x.data} | ${x.titulo} | ${x.local || ""}`).join("\n") || "(vazia)"}

Responda só JSON: {"voos":[{"meio":"aviao","cia":"","numero":"ex.: G3 1234 ou vazio","origem":"","destino":"","data":"AAAA-MM-DD","partida":"HH:MM","chegada":"HH:MM","localizador":"","passageiros":["NOME COMO IMPRESSO"]}],"cartoes":[{"arquivo":1,"pagina":1,"passageiro":"","numero":"","origem":"","destino":"","data":"AAAA-MM-DD","partida":"HH:MM","assento":""}],"show_id":null}`;
        const r: any = await gemini(prompt);
        const NOM: Record<string, number> = Object.fromEntries((nomes || []).map((n: any) => [n.chave, n.pessoa_id]));
        const acha = (p: string) => acharPessoa(p, equipe, NOM);
        const dOk = dataOk;
        const voos = (Array.isArray(r?.voos) ? r.voos : []).map((v: any) => ({
          meio: MEIOS.includes(String(v.meio)) ? String(v.meio) : meioPedido, cia: String(v.cia || "").slice(0, 40), numero: vooNum(v.numero), origem: String(v.origem || "").slice(0, 40), destino: String(v.destino || "").slice(0, 40),
          data: dOk(v.data), partida: hhmm(v.partida), chegada: hhmm(v.chegada), localizador: String(v.localizador || "").slice(0, 20),
          passageiros: (Array.isArray(v.passageiros) ? v.passageiros : []).map((p: any) => String(p || "").trim().slice(0, 80)).filter(Boolean).slice(0, 30),
        })).filter((v: any) => v.data && (v.numero || v.meio !== "aviao")).map((v: any) => ({ ...v, passageiros: v.passageiros.map((p: string) => ({ nome: p, pessoa_id: acha(p).id })) }));
        // guarda os arquivos que têm cartão, por até 1 dia, até alguém confirmar
        const tmpDe: Record<number, string> = {};
        const cartoes: any[] = [];
        for (const c of (Array.isArray(r?.cartoes) ? r.cartoes : []).slice(0, 40)) {
          const ai = Number(c.arquivo) - 1;
          if (!(ai >= 0 && ai < arqs.length)) continue;
          if (!tmpDe[ai]) {
            const a = arqs[ai], ext = a.mime === "application/pdf" ? "pdf" : a.mime.split("/")[1];
            const cam = "tmp/" + Date.now() + "-" + Math.random().toString(36).slice(2, 8) + "-" + ai + "." + ext;
            const { error } = await db.storage.from("bzd-cartoes").upload(cam, b64bytes(a.b64), { contentType: a.mime });
            if (error) continue;
            tmpDe[ai] = cam;
          }
          const m = acha(String(c.passageiro || ""));
          cartoes.push({ tmp: tmpDe[ai], arquivo: ai + 1, pagina: Math.min(Math.max(1, Number(c.pagina) || 1), pags[ai]), passageiro: String(c.passageiro || "").slice(0, 80), numero: vooNum(c.numero), origem: String(c.origem || "").slice(0, 40), destino: String(c.destino || "").slice(0, 40), data: dOk(c.data), partida: hhmm(c.partida), assento: String(c.assento || "").slice(0, 8), pessoa_id: m.id, certeza: m.certeza });
        }
        const sid = vivos.some((x: any) => x.id === r?.show_id) ? r.show_id : null;
        return out({ voos, cartoes, show_id: sid, equipe, shows: vivos.map((x: any) => ({ id: x.id, data: x.data, titulo: x.titulo })) });
      }

      case "voos_salvar": {
        const show_id = b.show_id ? String(b.show_id) : null;
        const { data: eq } = await db.from("equipe").select("id,nome").eq("ativo", true);
        const EQ: Record<number, string> = Object.fromEntries((eq || []).map((e: any) => [e.id, e.nome]));
        const salvos: any[] = [];
        const guarda = (v: any) => guardarVoo(v, show_id, EQ, salvos, eu.nome);
        for (const v of (Array.isArray(b.voos) ? b.voos : []).slice(0, 12)) {
          const ps = (Array.isArray(v.passageiros) ? v.passageiros : []).filter((p: any) => p && EQ[Number(p.pessoa_id)]);
          for (const p of ps) await aprenderNome(p.nome, Number(p.pessoa_id));
          await guarda({ ...v, pessoas: ps.map((p: any) => Number(p.pessoa_id)) });
        }
        let nc = 0;
        const usados = new Set<string>();
        for (const c of (Array.isArray(b.cartoes) ? b.cartoes : []).slice(0, 40)) {
          const pid = Number(c.pessoa_id), tmp = String(c.tmp || "");
          if (!EQ[pid] || !/^tmp\/[\w.-]+$/.test(tmp)) continue;
          usados.add(tmp);
          const voo = await guarda({ ...c, pessoas: [pid] });
          const data = dataOk(c.data) || voo?.data;
          if (!data) continue;
          const { data: blob, error: e1 } = await db.storage.from("bzd-cartoes").download(tmp);
          if (e1 || !blob) continue;
          const tipo = tmp.endsWith(".pdf") ? "application/pdf" : (blob.type || "image/jpeg");
          if (!await guardarCartao({ bytes: new Uint8Array(await blob.arrayBuffer()), tipo, pagina: c.pagina, pid, nome: EQ[pid], voo, c, show_id, data, quem: eu.nome })) continue;
          nc++;
          await aprenderNome(c.passageiro, pid);
        }
        if (usados.size) await db.storage.from("bzd-cartoes").remove([...usados]);
        const hs = show_id || salvos.find((v) => v.show_id)?.show_id;
        if (hs) await hGravar(hs, eu.nome, salvos.map(vooHist).concat(nc ? [{ campo: "cartoes", para: String(nc) }] : []));
        return out({ ok: true, voos: salvos.length, cartoes: nc });
      }

      case "voo_excluir": {
        const { data: v } = await db.from("voos").select("*").eq("id", Number(b.id)).maybeSingle();
        if (!v) return out({ erro: "Viagem não encontrada" }, 404);
        const { data: cs } = await db.from("cartoes").select("id,caminho").eq("voo_id", v.id);
        const cams = (cs || []).map((c: any) => c.caminho).filter(Boolean);
        if (cams.length) await db.storage.from("bzd-cartoes").remove(cams);
        if ((cs || []).length) await db.from("cartoes").delete().eq("voo_id", v.id);
        await lixo("viagem", [({ aviao: "Avião", onibus: "Ônibus", van: "Van" } as any)[v.meio] || "Viagem", v.cia, v.numero, (v.origem || "") + " → " + (v.destino || "")].filter(Boolean).join(" · "), v.show_id, v, [], eu.nome);
        const { error } = await db.from("voos").delete().eq("id", v.id);
        if (error) throw error;
        if (v.show_id) await hGravar(v.show_id, eu.nome, [{ campo: "voo_excluido", de: vooTx(v) }]);
        return out({ ok: true });
      }

      // "Mandar meu cartão": qualquer pessoa da equipe manda o PRÓPRIO cartão. Grava sempre em quem está logado (eu.id),
      // nunca no id que vier no pedido; a IA lê e conferirMeuCartao (_shared/cartao.ts) confere nome e voo antes de gravar.
      case "cartao_meu": {
        const a = b.arquivo || {}, mime = String(a.mime || "");
        if (typeof a.b64 !== "string" || !CARTAO_TIPOS.test(mime)) return out({ erro: "Mande uma foto, um print ou o PDF do cartão de embarque." }, 400);
        if (a.b64.length > 12e6) return out({ erro: "O arquivo passou do limite. Mande um print do cartão." }, 400);
        const bytes = b64bytes(a.b64);
        const [{ data: voo0 }, { data: eq }, { data: nomes }] = await Promise.all([
          b.voo_id ? db.from("voos").select("*").eq("id", Number(b.voo_id)).maybeSingle() : Promise.resolve({ data: null } as any),
          db.from("equipe").select("id,nome").eq("ativo", true),
          db.from("voo_nomes").select("chave,pessoa_id"),
        ]);
        let show_id = String((voo0 && voo0.show_id) || b.show_id || "") || null;
        const { data: show } = show_id ? await db.from("shows").select("id,data,titulo,status").eq("id", show_id).maybeSingle() : { data: null };
        if (show_id && (!show || show.status === "EXCLUIDO")) return out({ erro: "Show não encontrado." }, 404);
        const pags = mime === "application/pdf" ? await pagsPdf(bytes) : 1;
        REQ.imgs = [{ mime, b64: a.b64 }];
        const r: any = await gemini(`Você confere um cartão de embarque (boarding pass) mandado por um integrante da banda Benzadeus (Brasil). Hoje é ${hojeBR()}.
Arquivo: ${mime === "application/pdf" ? "PDF com " + pags + " página(s)" : "imagem"}.
É cartão de embarque só se tiver código de barras ou QR e o nome de um passageiro. E-ticket, recibo ou confirmação de reserva NÃO é cartão.
Se houver mais de um cartão, pegue o primeiro e diga a página. Horário em HH:MM local impresso; origem e destino em código IATA (ex.: BSB, GRU).
Responda só JSON: {"cartao":true,"passageiro":"NOME COMO IMPRESSO","cia":"","numero":"ex.: G3 1234","origem":"","destino":"","data":"AAAA-MM-DD","partida":"HH:MM","assento":"","pagina":1}`);
        const c = { ...(r || {}), numero: vooNum(r?.numero), data: dataOk(r?.data), passageiro: String(r?.passageiro || "").slice(0, 80) };
        const equipe = (eq || []).filter((e: any) => !/^sync\b/i.test(e.nome || ""));
        const aprendidos: Record<string, number> = Object.fromEntries((nomes || []).map((n: any) => [n.chave, n.pessoa_id]));
        let voo: any = voo0;
        if (!voo && c.numero && c.data) { const { data: ex } = await db.from("voos").select("*").eq("numero", c.numero).eq("data", c.data).limit(1); voo = (ex || [])[0] || null; }
        const ok = conferirMeuCartao({ eu: { id: eu.id, nome: eu.nome }, lido: { cartao: r?.cartao === true, passageiro: c.passageiro, numero: c.numero, data: c.data }, equipe, aprendidos, voo: voo0, show: voo ? null : show, hoje: hojeBR(-1) });
        if ("erro" in ok) return out(ok, 422);
        if (voo && voo.show_id && show_id && voo.show_id !== show_id) return out({ erro: "Esse voo já está ligado a outro show. Confira se mandou o cartão certo.", motivo: "outro_voo" }, 422);
        // pelo Compartilhar (sem show tocado): o show do voo que já existe, senão o show até 3 dias da data do voo; mais de um, a pessoa escolhe
        if (!show_id && voo?.show_id) show_id = voo.show_id;
        if (!show_id) {
          const de = new Date(Date.parse(c.data + "T12:00:00Z") - 3 * 864e5).toISOString().slice(0, 10), ate = new Date(Date.parse(c.data + "T12:00:00Z") + 3 * 864e5).toISOString().slice(0, 10);
          const { data: perto } = await db.from("shows").select("id,data,titulo,local,status").gte("data", de).lte("data", ate);
          const l = showsPerto(perto || [], c.data);
          if (!l.length) return out({ erro: `Não achei show até 3 dias do voo ${c.numero} (${c.data.split("-").reverse().slice(0, 2).join("/")}). Abra o show na agenda e mande o cartão pela Viagem.`, motivo: "sem_show" }, 422);
          if (l.length > 1) return out({ escolher: l.slice(0, 6).map((x: any) => ({ id: x.id, data: x.data, titulo: x.titulo, local: x.local })), numero: c.numero, data: c.data });
          show_id = l[0].id;
        }
        // sem trecho cadastrado: cria só com esta pessoa (a produção vê no show e no histórico); com trecho: só junta a pessoa
        const EQ: Record<number, string> = { [eu.id]: eu.nome };
        voo = await guardarVoo({ ...c, meio: "aviao", pessoas: [ok.dono] }, show_id, EQ, [], eu.nome);
        // um cartão por pessoa e voo: o novo substitui o antigo dela
        const { data: velhos } = await db.from("cartoes").select("id,caminho").eq("pessoa_id", ok.dono).eq("numero", c.numero).eq("data", c.data);
        if (!await guardarCartao({ bytes, tipo: mime, pagina: c.pagina, pid: ok.dono, nome: eu.nome, voo, c, show_id, data: c.data, quem: eu.nome })) return out({ erro: "Não consegui guardar o arquivo agora. Tente de novo." }, 500);
        if ((velhos || []).length) { await db.storage.from("bzd-cartoes").remove(velhos!.map((x: any) => x.caminho)); await db.from("cartoes").delete().in("id", velhos!.map((x: any) => x.id)); }
        if (ok.aprende && !aprendidos[nomeKey(c.passageiro)]) await aprenderNome(c.passageiro, ok.dono);
        const hs = voo?.show_id || show_id;
        if (hs) await hGravar(hs, eu.nome, (voo?._novo ? [vooHist(voo)] : []).concat([{ campo: "cartao_meu", para: c.numero }]));
        return out({ ok: true, numero: c.numero, data: c.data, origem: voo?.origem || "", destino: voo?.destino || "", voo_novo: !!voo?._novo, show_id: hs });
      }

      case "cartoes_meus":

      case "cartoes_todos": {
        let qb = db.from("cartoes").select("id,voo_id,show_id,pessoa_id,pessoa_nome,numero,origem,destino,data,partida,assento,caminho,tipo").order("data").order("partida");
        if (b.acao === "cartoes_meus") qb = qb.eq("pessoa_id", eu.id).gte("data", hojeBR(-1));
        else {
          // todos os cartões de um voo ou show: só o admin, e só quando pede
          if (!admin) return out({ erro: "Só o admin vê os cartões das outras pessoas" }, 403);
          if (b.voo_id) qb = qb.eq("voo_id", Number(b.voo_id)); else if (b.show_id) qb = qb.eq("show_id", String(b.show_id)); else return out({ erro: "Falta o voo" }, 400);
        }
        const { data, error } = await qb.limit(60);
        if (error) throw error;
        const itens: any[] = data || [];
        if (itens.length) {
          const { data: su } = await db.storage.from("bzd-cartoes").createSignedUrls(itens.map((c) => c.caminho), 6 * 3600);
          const mp: Record<string, string> = {}; (su || []).forEach((x: any) => { if (x.path && x.signedUrl) mp[x.path] = x.signedUrl; });
          itens.forEach((c) => { c.url = mp[c.caminho] || null; delete c.caminho; });
        }
        return out({ itens });
      }

      case "cartao_excluir": {
        const { data: c } = await db.from("cartoes").select("*").eq("id", Number(b.id)).maybeSingle();
        if (!c) return out({ erro: "Cartão não encontrado" }, 404);
        if (!admin && c.pessoa_id !== eu.id) return out({ erro: "Só a própria pessoa ou o admin" }, 403);
        await db.storage.from("bzd-cartoes").remove([c.caminho]);
        await db.from("cartoes").delete().eq("id", c.id);
        return out({ ok: true });
      }
  }
  return null;
}
