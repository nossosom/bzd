// Função bzd do app BZD: confere quem chamou e passa a ação para a área certa (etapa 7: servidor por área).
// Cada área fica num arquivo area-*.ts; o básico em base.ts, show.ts, ia.ts e ics.ts.
import { areaChecklist } from "./area-checklist.ts";
import { CK_ESCREVE, CK_LER, gsParaNovo } from "./checklist-nomes.ts";
import { areaContatos } from "./area-contatos.ts";
import { areaEquipe } from "./area-equipe.ts";
import { areaIA } from "./area-ia.ts";
import { areaIAFundo } from "./area-ia-fundo.ts";
import { areaLancar } from "./area-lancar.ts";
import { areaMidia } from "./area-midia.ts";
import { areaPasta } from "./area-pasta.ts";
import { areaPessoal } from "./area-pessoal.ts";
import { areaRider } from "./area-rider.ts";
import { areaShows } from "./area-shows.ts";
import { areaSistema } from "./area-sistema.ts";
import { areaVoos, limparCartoes } from "./area-voos.ts";
import { CORS, GRAVA_SHOW, REQ, SO_LER, SYNC_USUARIO, db, ipDe, out, permDe } from "./base.ts";
import { icsFeed } from "./ics.ts";
import { FORM_AUTOR, FORM_AUTORES, faltaForm, textoForm, tokForm } from "./show.ts";

// Ordem não importa: cada ação está em uma área só.
const AREAS = [areaShows, areaIA, areaIAFundo, areaLancar, areaPasta, areaVoos, areaContatos, areaRider, areaMidia, areaEquipe, areaChecklist, areaSistema, areaPessoal];


Deno.serve(async (req) => {
  const _REQ = Date.now();
  REQ.acao = ""; REQ.usu = "";
  REQ.imgs = [];
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method === "GET") {
    try {
      const u = new URL(req.url);
      // "ping" do agendador (pg_cron): mantém a função acordada, sem tocar no banco
      if (u.searchParams.get("ping")) return new Response("ok");
      const ip0 = ipDe(req);
      const { count: f0 } = await db.from("login_falhas").select("id", { count: "exact", head: true }).eq("ip", ip0).gte("quando", new Date(Date.now() - 15 * 60e3).toISOString());
      if ((f0 || 0) >= 10) return new Response("Muitas tentativas. Espere 15 minutos.", { status: 429 });
      if (u.searchParams.get("ics")) return await icsFeed(u.searchParams.get("ics") || "", u.searchParams.get("t") || "", ip0);
      return new Response("ok");
    } catch (_e) { return new Response("Erro", { status: 500 }); }
  }
  try {
    const b = gsParaNovo(await req.json());
    REQ.acao = String(b.acao || "");
    if (b.acao === "cron_cartoes") {
      const { data: c } = await db.from("bzd_config").select("valor").eq("chave", "cron_atrasadas").maybeSingle();
      if (!c || !c.valor || req.headers.get("x-bzd-cron") !== c.valor) return out({ erro: "não" }, 403);
      return out(await limparCartoes());
    }
    const ip = ipDe(req);
    const desde = new Date(Date.now() - 15 * 60e3).toISOString();
    // as duas consultas saem juntas (uma ida e volta a menos em toda chamada)
    const euP = (b.acao === "form_ver" || b.acao === "form_enviar") ? null : db.from("equipe").select("*").eq("codigo", String(b.codigo || "")).eq("ativo", true).maybeSingle().then((r: any) => r);
    const { count: falhas } = await db.from("login_falhas").select("id", { count: "exact", head: true }).eq("ip", ip).gte("quando", desde);
    if ((falhas || 0) >= 10) return out({ erro: "Muitas tentativas com código errado. Espere 15 minutos." }, 429);
    if (b.acao === "form_ver" || b.acao === "form_enviar") {
      const id = String(b.show_id || ""), t = String(b.t || "");
      const { data: fl } = id ? await db.from("form_links").select("versao,cancelado").eq("show_id", id).maybeSingle() : { data: null };
      if (!id || !t || t !== await tokForm(id, (fl && fl.versao) || 0)) { await db.from("login_falhas").insert({ ip, funcao: "form" }); return out({ erro: "Este link não vale mais. Peça um novo para a produção do Benzadeus." }, 403); }
      if (fl && fl.cancelado) return out({ erro: "Este link foi cancelado pela produção. Peça um novo para a produção do Benzadeus." }, 410);
      const { data: s } = await db.from("shows").select("id,data,titulo,inicio,fim,local,status,info,equip,contatos_evento,horarios").eq("id", id).maybeSingle();
      if (!s || s.status === "EXCLUIDO") return out({ erro: "Show não encontrado." }, 404);
      if (b.acao === "form_ver") {
        const { data: ult } = await db.from("entradas").select("criado_em").eq("show_id", id).in("autor", FORM_AUTORES).order("criado_em", { ascending: false }).limit(1);
        const F = faltaForm(s);
        return out({ show: { data: s.data, titulo: s.titulo, inicio: s.inicio || "", fim: s.fim || "", local: s.local || "" }, falta: F.falta, ok: F.ok, respondido: (ult && ult[0] && ult[0].criado_em) || "" });
      }
      const texto = textoForm(b.resp);
      if (texto.split("\n").length < 2) return out({ erro: "Preencha pelo menos um campo." }, 400);
      const { error } = await db.from("entradas").insert({ show_id: id, autor: FORM_AUTOR, texto, aplicado: false });
      if (error) throw error;
      return out({ ok: true });
    }
    let { data: eu } = await (euP as any);
    if (!eu) { await db.from("login_falhas").insert({ ip, funcao: "bzd" }); return out({ erro: "Código inválido" }, 401); }
    REQ.usu = eu.nome;
    let COMO: any = null;
    if (b.como != null && b.como !== "") {
      if (eu.papel !== "admin") return out({ erro: "Só o admin usa o modo ver como." }, 403);
      const { data: alvo } = await db.from("equipe").select("*").eq("id", Number(b.como)).eq("ativo", true).maybeSingle();
      if (!alvo) return out({ erro: "Essa pessoa não está mais ativa na equipe." }, 404);
      const escreve = !SO_LER.has(b.acao) || (b.acao === "equipe" && (b.editar || b.novo));
      if (escreve) return out({ erro: "Você está vendo o app como " + alvo.nome + ". Neste modo nada é salvo. Saia do modo para mexer." }, 403);
      REQ.usu = eu.nome + " como " + alvo.nome;
      COMO = { id: alvo.id, nome: alvo.nome };
      eu = alvo;
    }
    const admin = eu.papel === "admin";
    const P: any = await permDe(db, eu);
    const NEC: Record<string, [string, number]> = { shows: ["agenda", 1], salvar_show: ["agenda", 2], excluir_show: ["agenda", 3], analisar: ["lancar", 1], aplicar: ["lancar", 1], rider_casa: ["lancar", 1], contatos: ["contatos", 1], salvar_contato: ["contatos", 2], equipe: ["equipe", 1], perfis: ["equipe", 1], perfil_salvar: ["equipe", 1], perfil_excluir: ["equipe", 1], rider_get: ["rider", 1], rider_hist: ["rider", 1], rider_ia: ["rider", 2], rider_salvar: ["rider", 2], rider_restaurar: ["rider", 2], show_contatos: ["agenda", 2], show_alertas: ["agenda", 2] };
    Object.assign(NEC, { voz: ["lancar", 1], casa_ficha_salvar: ["agenda", 2], ia_historico: ["agenda", 1], ia_upload_url: ["lancar", 1], ia_ler: ["lancar", 1], ia_trabalho: ["lancar", 1] });
    // lixeira: cada item confere quem pode recuperar (mesma regra de quem pode apagar)
    Object.assign(NEC, { pasta_listar: ["agenda", 1], pasta_upload_url: ["agenda", 2], pasta_salvar: ["agenda", 2], pasta_link: ["agenda", 2], pasta_excluir: ["agenda", 2], show_hist: ["agenda", 1], voos_ler: ["agenda", 2], voos_salvar: ["agenda", 2], voo_excluir: ["agenda", 2], cartoes_todos: ["agenda", 1] });
    // cada pessoa manda o próprio cartão de embarque: basta ver a agenda (grava sempre em quem está logado)
    NEC.cartao_meu = ["agenda", 1];
    // agenda pessoal (Google etc.): cada um só a própria, quem vê a agenda pode ligar a sua
    Object.assign(NEC, { minha_agenda: ["agenda", 1], minha_agenda_conectar: ["agenda", 1], minha_agenda_desconectar: ["agenda", 1] });
    // Gravação no show vinda de cópia antiga do app (o celular abre a página guardada e só pega a nova por trás):
    // a cópia antiga pode ter um erro já corrigido (18/12/2026: Montagem caía no início do show). Com bzd_config app_min
    // posto, cópia sem "ver" ou mais antiga que ele não grava e a tela recarrega; a cópia nova manda BZD.VER (nucleo.js).
    // Ao corrigir um erro de gravação: publique o site e ponha app_min = versão publicada (AAAAMMDDHHMM).
    // O script de sincronização da agenda (usuário Sync Google) não é cópia do app: não passa por essa checagem.
    if (GRAVA_SHOW.has(b.acao) && eu.nome !== SYNC_USUARIO) {
      const ver = String(b.ver || "");
      const { data: mn } = ver === "dev" ? { data: null } : await db.from("bzd_config").select("valor").eq("chave", "app_min").maybeSingle();
      if (mn && mn.valor && ver < String(mn.valor)) return out({ erro: "O app no seu celular estava numa versão antiga e está se atualizando agora. Nada foi salvo: abra o show de novo e salve.", recarregar: true }, 409);
    }
    const nec = NEC[b.acao];
    if (nec && !admin && (P[nec[0]] || 0) < nec[1]) return out({ erro: "Seu perfil não tem acesso a isso" }, 403);
    if ((CK_LER.has(b.acao) || CK_ESCREVE.has(b.acao)) && !admin) {
      const w = CK_ESCREVE.has(b.acao);
      if (w ? (P.checklist || 0) < 2 : ((P.checklist || 0) < 1 && (P.rider || 0) < 1)) return out({ erro: "Seu perfil não tem acesso a isso" }, 403);
    }

    for (const area of AREAS) {
      const r = await area({ req, b, eu, admin, P, COMO, ip, _REQ });
      if (r) return r;
    }
    return out({ erro: "Ação desconhecida" }, 400);
  } catch (e) {
    const msg = String((e as Error).message || e);
    try { await db.from("erros").insert({ funcao: "bzd", acao: REQ.acao, usuario: REQ.usu, msg: msg.slice(0, 2000) }); } catch (_) { /* sem log */ }
    return out({ erro: msg }, 500);
  }
});
