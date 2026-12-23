// Servidor do app BZD, área: IA (um lugar só para colar, importar, escrever ou falar).
// analisar: a IA lê a mensagem, o print, o PDF ou a conversa e devolve, por show, tudo o que muda (horários, local,
// casa, hotel, transporte, equipamentos, contatos por função, alertas, ficha da casa e uma ação para a equipe).
// aplicar: grava só o que a pessoa deixou marcado na conferência, cada coisa pelo seu caminho (gravarShow,
// contatos do evento, alertas, ficha da casa). ia_historico: o que já foi mandado para a IA num show
// (inclui os recados do antigo mural, que vieram para cá em 21/12/2026).
import { EQ_LE_IA, EQ_NOMES_SIM_NAO } from "../_shared/catalogo.ts";
import { MESA_REGRA, eqLimpo, eqPorChave, eqPorNome, infoCompleto, mesaLuzDoTexto } from "../_shared/equip.ts";
import { HOR_CHAVES, faixaNorm, horLimpo } from "../_shared/horarios.ts";
import { encodeBase64 } from "jsr:@std/encoding@1/base64";
import { Ctx, db, hojeBR, out, telKey } from "./base.ts";
import { GLOG, MODELO_FORTE, ULT_MOD, gemini } from "./ia.ts";
import { CEV_PAP, FICHA_CAMPOS, alertasMudar, casaKey, casaNome, cevMudar, cevNorm, fichaSalvar, gravarShow, hLinhas } from "./show.ts";

const CEV_NOMES: Record<string, string> = { locadora: "empresa locadora de som/luz", tecnico: "técnico(a) responsável pelo som", produtor: "produtor(a) do evento", prod_camarim: "produção de camarim", mot_banda: "motorista da banda", mot_artistas: "motorista dos artistas", mot_tecnica: "motorista da técnica", mot_equip: "motorista dos equipamentos" };
const CEV_ROT = CEV_PAP.map((k) => `"${k}" (${CEV_NOMES[k] || k})`).join(", ");
const SETORES_IA = ["Produção", "Capas", "Técnica", "Direção musical", "Banda"];
const tx = (v: unknown, n = 200) => String(v ?? "").replace(/\s+/g, " ").trim().replace(/^(null|-|vazio|a definir|nenhum)$/i, "").slice(0, n);
const nz = (t: unknown) => String(t ?? "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();

/** nomes dos arquivos que vieram junto (ficam no registro da entrada) */
function arqNomes(b: any): string {
  const n = (Array.isArray(b.arquivos_nomes) ? b.arquivos_nomes : []).map((x: unknown) => tx(x, 120)).filter(Boolean).slice(0, 8);
  return n.length ? "\n[arquivos: " + n.join(", ") + "]" : "";
}

/** contatos que já existem no app, pelos telefones que a IA achou (um telefone = uma pessoa) */
async function contatosPorTelefone(r: any): Promise<Map<string, any>> {
  const M = new Map<string, any>();
  const ks = new Set<string>();
  const itens = Array.isArray(r) ? r : (Array.isArray(r?.itens) ? r.itens : []);
  for (const it of itens) for (const c of (Array.isArray(it?.contatos) ? it.contatos : [])) { const k = telKey(c?.telefone); if (k) ks.add(k); }
  if (!ks.size) return M;
  const fim = [...ks].map((k) => k.slice(-8));
  const { data } = await db.from("contatos").select("id,nome,telefone,funcao").or(fim.map((d) => `telefone.ilike.%${d.slice(0, 4)}%${d.slice(4)}%`).join(",")).limit(60);
  for (const c of (data || []) as any[]) { const k = telKey(c.telefone); if (k && ks.has(k)) M.set(k, c); }
  return M;
}

// Foto e PDF grandes sobem antes para o armazenamento (ia_upload_url) e o servidor os lê daqui: o corpo do pedido fica pequeno
// e o PDF inteiro da locadora chega à IA (até ~14 MB por pedido, o limite do Gemini é 20 MB com o texto).
const IA_PASTA = /^ia\/\d{8}\/[a-z0-9-]{6,40}\.(pdf|jpe?g|png|webp|heic|heif)$/;
async function arquivosDoArmazem(lista: unknown, ja: number): Promise<{ mime: string; b64: string }[]> {
  const out: { mime: string; b64: string }[] = [];
  let tot = ja;
  for (const a of (Array.isArray(lista) ? lista : []).slice(0, 4)) {
    const cam = String((a as any)?.caminho || "");
    if (!IA_PASTA.test(cam)) continue;
    const { data, error } = await db.storage.from("bzd-pastas").download(cam);
    if (error || !data) continue;
    const buf = new Uint8Array(await data.arrayBuffer());
    const b64 = encodeBase64(buf);
    if (tot + b64.length > 19_000_000) break;
    tot += b64.length;
    out.push({ mime: /\.pdf$/.test(cam) ? "application/pdf" : (data.type || "image/jpeg"), b64 });
  }
  return out;
}

async function pessoasDaEquipe(): Promise<{ id: number; nome: string }[]> {
  const { data } = await db.from("equipe").select("id,nome").eq("ativo", true).not("perfil", "is", null).order("nome");
  return (data || []).map((x: any) => ({ id: x.id, nome: x.nome }));
}

/** o que vai além do registro: só o que muda no show, já limpo (nada inventado, nada repetido) */
function iaExtras(it: any, show: any, CT: Map<string, any>, pessoas: { id: number; nome: string }[]) {
  const igual = (a: unknown, b: unknown) => nz(a) === nz(b);
  it.casa = tx(it.casa, 80); if (show && igual(it.casa, show.casa)) it.casa = "";
  it.hotel = tx(it.hotel); if (show && igual(it.hotel, show.hotel)) it.hotel = "";
  it.transporte = tx(it.transporte); if (show && igual(it.transporte, show.transporte)) it.transporte = "";
  const h0 = horLimpo(show?.horarios), h: Record<string, string> = {};
  for (const k of HOR_CHAVES) { const v = faixaNorm((it.horarios || {})[k]); if (v && v !== h0[k]) h[k] = v; }
  it.horarios = h;
  const ce = cevNorm(show?.contatos_evento);
  const vistos = new Set<string>();
  it.contatos = (Array.isArray(it.contatos) ? it.contatos : []).map((c: any) => {
    const papel = CEV_PAP.includes(c?.papel) ? c.papel : "", nome = tx(c?.nome, 80), tel = tx(c?.telefone, 30), k = telKey(tel);
    if (!papel || nome.length < 2 || !k || vistos.has(papel + k)) return null;
    vistos.add(papel + k);
    const ja = CT.get(k);
    if (ja && (ce[papel] || []).some((x) => String(x) === String(ja.id))) return null; // já está no show nessa função
    return { papel, nome: ja ? ja.nome : nome, telefone: ja ? ja.telefone : tel, contato_id: ja ? ja.id : null };
  }).filter(Boolean).slice(0, 8);
  const alJa = new Set((Array.isArray(show?.alertas) ? show.alertas : []).map((a: any) => nz(a?.texto)));
  it.alertas = (Array.isArray(it.alertas) ? it.alertas : []).map((a: any) => ({ nivel: a?.nivel === "critico" ? "critico" : "aviso", texto: tx(a?.texto, 200) }))
    .filter((a: any) => a.texto.length >= 4 && !alJa.has(nz(a.texto))).slice(0, 5);
  const f: Record<string, string> = {};
  for (const k of FICHA_CAMPOS) { const v = String((it.ficha || {})[k] ?? "").replace(/\r/g, "").trim().replace(/^(null|-|vazio)$/i, "").slice(0, 800); if (v) f[k] = v; }
  const casa = it.casa || (show ? casaNome(show) : "") || tx(it.titulo_sugerido, 80);
  it.ficha = Object.keys(f).length && casa ? { ...f, chave: casaKey({ casa }), nome: casa } : null;
  if (it.ficha && !/^[a-z0-9 ]{2,120}$/.test(it.ficha.chave)) it.ficha = null;
  const a = it.acao || {}, t = tx(a.texto, 300);
  if (t) {
    const fal = nz(a.responsavel_falado), p = fal ? pessoas.find((x) => nz(x.nome) === fal || nz(x.nome).split(" ")[0] === fal.split(" ")[0]) : null;
    const pz = /^\d{4}-\d{2}-\d{2}$/.test(String(a.prazo_data || "")) && String(a.prazo_data) >= hojeBR(0) ? String(a.prazo_data) : "";
    it.acao = { texto: t, responsavel_id: p ? p.id : null, responsavel: p ? p.nome : tx(a.responsavel_falado, 60), prazo_data: pz, setor: SETORES_IA.includes(a.setor) ? a.setor : "Produção" };
  } else it.acao = null;
}

// Responde só às ações desta área; devolve null quando a ação é de outra área.
export async function areaIA(c: Ctx): Promise<Response | null> {
  const { b, eu, admin, P, _REQ } = c;
  switch (b.acao) {
      case "analisar": {
        GLOG.push("inicio " + (Date.now() - _REQ) + "ms");
        // arquivos desta leitura numa variável própria: a leitura pode rodar em segundo plano (ia_ler) enquanto
        // outras requisições chegam e zeram a variável comum REQ.imgs
        const imgs = (Array.isArray(b.imagens) ? b.imagens : []).filter((i: any) => i && typeof i.b64 === "string" && i.b64.length < 8000000).slice(0, 4).map((i: any) => ({ mime: /^(image\/[a-z0-9.+-]+|application\/pdf)$/i.test(String(i.mime || "")) ? String(i.mime) : "image/jpeg", b64: String(i.b64) }));
        imgs.push(...await arquivosDoArmazem(b.arquivos, imgs.reduce((t: number, x: { b64: string }) => t + x.b64.length, 0)));
        const comArq = imgs.length > 0; // com foto ou PDF, o que a IA leu do arquivo vale mesmo sem a palavra estar na mensagem
      let _tx = String(b.texto || "");
      if (imgs.length) _tx = (_tx.trim() ? _tx + "\n\n" : "") + "[" + imgs.length + " arquivo(s) anexado(s) (foto, print ou PDF): leia com atenção todo o conteúdo (tabelas, listas de equipamentos, horários, contatos, riders) e trate como mensagem recebida sobre o show]";
        if (!_tx.trim()) return out({ erro: "Mensagem vazia" }, 400);
        const texto = _tx.length > 150000 ? _tx.slice(0, 5000) + "\n[...]\n" + _tx.slice(-145000) : _tx;
        const exportada = /\n/.test(texto) && (texto.match(/^\[?\d{1,2}\/\d{1,2}\/\d{2,4}[ ,]/gm) || []).length > 8;
        const _dm = _tx.slice(0, 400).match(/(\d{1,2})[-\/.](\d{1,2})(?:[-\/.](\d{2,4}))?/);
        const dica = (b.show_id ? `A pessoa abriu a IA DENTRO do show id=${String(b.show_id).slice(0, 80)}: é desse show que a mensagem trata, a não ser que ela fale claramente de outra data. ` : "") + (_dm ? `O cabeçalho/nome da conversa indica a data ${_dm[0]} (dia-mês) — provavelmente a data de um show.` : "");
        const { data: shows } = await db.from("shows").select("id,data,inicio,fim,status,titulo,casa,local,hotel,transporte,info,equip,horarios,contatos_evento,alertas")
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
- registro: linhas curtas, uma informação por linha, linguagem técnica correta (ex.: "Dm7" -> "Yamaha DM7", "Pá" -> "PA"). Nada de narrar a conversa, nada de "fulano disse", nada de hotel, transporte, contatos ou horários de montagem e passagem (têm campo próprio), datas/horas de mensagem ou nomes de grupo. Priorize equipamentos (PA, mesas FOH/monitor, monitoração, microfones, backline, bateria/percussão, luz, LED, estrutura, energia, medidas do palco), depois pendências técnicas. O endereço do local do show NÃO vai no registro: vai no campo "endereco" (é ele que abre o Waze). NÃO repita o que já está nas informações do show. NÃO coloque no registro os itens que forem para "equipamentos".
- CONTRA-RIDER / PDF DA LOCADORA: quando o anexo ou a mensagem for da empresa de som/luz (locadora) ou da casa dizendo o que vai ter no show (mesas, PA, monitores, side, multicabo, bateria, luz, palco, gerador), isso é o que o contratante fornece neste show: marque cada item citado como "SIM" (Mesa de som e Mesa de luz com o modelo), ponha PA e detalhes no registro e a empresa em contatos com papel "locadora" se vier nome e telefone. Leia o PDF inteiro, todas as páginas e tabelas.
- equipamentos: preencha só o que a conversa deixar claro PARA ESSE show (nunca use o que foi dito sobre outro show). Leia todas as mensagens sobre esse show: cada item citado (ex.: "tem corpo de bateria e ferragens" = Corpo de bateria SIM e Ferragens de bateria SIM; "não tem side fill" = Side fill NÃO). "Mesa de som" = modelo(s) da mesa de ÁUDIO que o contratante fornece (ex.: "Yamaha CL5", "Midas M32"; vários separados por vírgula). Mesa de PA, mesa de FOH, mesa de house, mesa de monitor (monitor/palco/side) e console de áudio são todas "Mesa de som": escreva cada modelo com o uso entre parênteses, ex.: "Yamaha CL5 (PA), Yamaha QL1 (monitor)"; se fornece mas não diz o modelo use "SIM"; se a conversa diz que não tem mesa, "NÃO". ${MESA_REGRA} Para os itens ${EQ_ITENS.join(", ")} use "SIM" (o contratante fornece/tem) ou "NÃO" (a conversa diz que não tem / a banda leva). Item que a conversa NÃO cita para esse show: deixe "" (vazio) — nunca chute NÃO.
- contatos: as pessoas do evento que a conversa traz com NOME e TELEFONE (ou que estão na lista de contatos abaixo), cada uma com a função no evento: ${CEV_ROT}. Telefone exatamente como veio (só números, DDD e traço); nunca invente telefone nem nome. Quem não tiver função clara: "tecnico" se cuida do som, "produtor" se é da produção do evento. Se não houver, [].
- hotel: nome e endereço do hotel/hospedagem SE a conversa disser; senão vazio. transporte: logística (van, voo, ônibus, motorista, horário de saída) SE a conversa disser; senão vazio. Nada disso vai no registro.
- horarios: chegada, montagem, passagem (de som) e abertura (da casa/portões), em HH:MM ou faixa HH:MM–HH:MM, só o que for dito; nunca o horário do show (esse é inicio/fim). Não vão no registro.
- casa: o nome da CASA DE SHOW (o lugar), se a conversa disser e for diferente do nome do evento; senão vazio.
- alertas: só o que for FORA DO NORMAL neste show e a equipe precisa saber antes (ex.: "Sem camarim", "Palco de 4 x 3 m", "Acesso só por escada", "Show pode atrasar 1 h"). Cada um: {"nivel":"critico" se atrapalha o show, senão "aviso","texto":"frase curta"}. Se nada fora do normal, [].
- ficha: quando a mensagem ou o anexo for o RIDER/FICHA TÉCNICA DA CASA (o que a casa tem sempre, não só neste show): pa, mesa (mesas de som e de luz), monitores, energia, outros (palco, estrutura, acesso), uma informação por linha. Senão, todos vazios.
- acao: se a mensagem pedir que ALGUÉM DA EQUIPE faça uma tarefa (ex.: "Raul tem que trocar o cabo até sexta"), texto da tarefa no infinitivo sem nome e sem prazo, responsavel_falado (nome como foi dito), prazo_data AAAA-MM-DD ("até sexta" = próxima sexta a partir de hoje) ou vazio, setor (${SETORES_IA.join(", ")}); senão texto vazio.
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

Responda só JSON: {"itens":[{"show_id":"id da agenda ou null","data_show":"AAAA-MM-DD","titulo_sugerido":"casa ou cidade/UF, ou vazio","nome_evento":"nome do evento/festa SE a conversa disser explicitamente (ex.: 'Nome do evento: Confraternização', 'Evento: Casamento Ana e Leo'); nunca o nome da casa nem a cidade; senão vazio","endereco":"local do show para o Waze (ver regra), ou vazio","inicio":"HH:MM ou vazio","fim":"HH:MM ou vazio","remover":["linha exata da info que ficou velha"],"confianca":"alta|media|baixa","motivo":"por que é esse show, 1 frase","registro":"linhas de texto","equipamentos":{"Mesa de som":"","Mesa de luz":"","Multicabo":"SIM|NÃO"},"casa":"","hotel":"","transporte":"","horarios":{"chegada":"","montagem":"","passagem":"","abertura":""},"contatos":[{"papel":"tecnico","nome":"","telefone":""}],"alertas":[{"nivel":"aviso","texto":""}],"ficha":{"pa":"","mesa":"","monitores":"","energia":"","outros":""},"acao":{"texto":"","responsavel_falado":"","prazo_data":"","setor":""}}],"pergunta":"se faltar algo para decidir, a pergunta; senão vazio","viagem":"true se o anexo ou a mensagem for passagem, reserva ou cartão de embarque (avião ou ônibus); senão false"}`;
        const _tg = Date.now();
        const r: any = await gemini(prompt, { forte: true, imgs });
        const [CT_TEL, PESSOAS] = await Promise.all([contatosPorTelefone(r), pessoasDaEquipe()]);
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
          const equip: Record<string, string> = {};
          if (eq["Mesa de luz"]) equip["Mesa de luz"] = eq["Mesa de luz"];
          const ms = String(eq["Mesa de som"] || "").trim();
          if (/^sim$/i.test(ms)) equip["Mesa de som"] = "SIM"; else if (/^n[ãa]o$/i.test(ms)) { if (comArq || /mesa|console|foh/.test(texto.toLowerCase())) equip["Mesa de som"] = "NÃO"; } else if (ms && !/^(null|-)$/i.test(ms)) equip["Mesa de som"] = ms;
          const _low = texto.toLowerCase();
          const CHAVE: Record<string, RegExp> = { "Multicabo": /multi ?cabo|multivia|snake|medusa/, "Monitores": /monitor/, "Side fill": /side/, "Corpo de bateria": /bateria|batera/, "Ferragens de bateria": /ferrag/, "Banco de bateria": /banco|banqueta/, "Tapete para bateria": /tapete/, "Kit de percussão": /percuss/, "Estantes de percussão": /estante|pedestal/, "Praticáveis": /pratic/, "Luz": /\bluz|ilumina/, "Camarim": /camarim/ };
          for (const n of EQ_ITENS) {
            if (!comArq && CHAVE[n] && !CHAVE[n].test(_low)) continue;
            const v = String(eq[n] || "").trim().toUpperCase();
            if (v === "SIM") equip[n] = "SIM"; else if (v === "NÃO" || v === "NAO") equip[n] = "NÃO";
          }
          // só o que muda: item que o show já tem igual não aparece na conferência
          const eqAt = show ? eqPorNome(show.equip) : {};
          for (const [k, v] of Object.entries(equip)) if (String(eqAt[k] || "").toLowerCase() === String(v).toLowerCase()) delete equip[k];
          it.equip = equip;
          it.equip_antes = Object.fromEntries(Object.keys(equip).filter((k) => eqAt[k]).map((k) => [k, eqAt[k]]));
          it.registro = String(it.registro || "").trim();
          it.n_equip = Object.keys(equip).length;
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
            it.atual = { inicio: show.inicio || "", fim: show.fim || "", local: show.local || "", titulo: show.titulo || "", casa: show.casa || "", hotel: show.hotel || "", transporte: show.transporte || "", horarios: show.horarios || {} };
          }
          iaExtras(it, show, CT_TEL, PESSOAS);
          return it;
        }).filter((it: any) => (it.registro || it.show_id || it.data_show || it.inicio || it.endereco || it.n_equip || it.contatos.length || it.alertas.length || it.ficha) && !(/^\d{4}-\d{2}-\d{2}$/.test(it.data_show || "") && it.data_show < hojeBR(-3)));
        const p0 = itens[0] || {};
        const _ti = Date.now();
        // ensaio: teste da IA pelo GitHub (bzd-banco/testar-ia.ts), lê e devolve sem gravar nada
        const { data: ent } = c.ensaio ? { data: null as any } : await db.from("entradas").insert({ autor: eu.nome, texto: (texto + arqNomes(b)).slice(0, 200000), show_id: b.show_id ? String(b.show_id) : p0.show_id || null, resumo: itens.map((i: any) => i.registro).join("\n---\n") }).select("id").single();
        GLOG.push("gravar " + (Date.now() - _ti) + "ms");
        return out({ ...p0, itens, modelo: ULT_MOD || MODELO_FORTE, tentativas: GLOG.splice(0), chaves: Object.keys(r || {}).slice(0, 8), pergunta: (r && r.pergunta) || p0.pergunta || "", entrada_id: ent?.id, cria_acao: admin || (P.acoes || 0) >= 3, viagem: r && (r.viagem === true || r.viagem === "true"), edita: admin || (P.agenda || 0) >= 2, cria_contato: admin || (P.contatos || 0) >= 2, opcoes: vivos.map((s: any) => ({ id: s.id, data: s.data, titulo: s.titulo })) });
      }

      case "ia_ler": {
        // A mesma leitura do "analisar", em segundo plano (23/12, pedido do Artur: "Eu possa sair da tela de IA, ir
        // para outras telas, e quando eu voltar, ele está lá ainda lendo"). Responde na hora com o número do trabalho;
        // a leitura segue no servidor mesmo que a pessoa troque de tela, feche o app ou perca o sinal, e o resultado
        // fica em ia_trabalhos até ela abrir a IA de novo (ia_trabalho).
        await db.from("ia_trabalhos").delete().lt("criado_em", new Date(Date.now() - 7 * 864e5).toISOString());
        const { data: t, error } = await db.from("ia_trabalhos").insert({ quem: eu.id, autor: eu.nome, show_id: b.show_id ? String(b.show_id).slice(0, 80) : null }).select("id").single();
        if (error || !t) throw new Error("Não consegui começar a leitura: " + (error?.message || "sem resposta"));
        const fim = (o: Record<string, unknown>) => db.from("ia_trabalhos").update({ ...o, atualizado_em: new Date().toISOString() }).eq("id", t.id);
        const tarefa = (async () => {
          try {
            const r = await areaIA({ ...c, b: { ...b, acao: "analisar" }, _REQ: Date.now() });
            const j: any = r ? await r.json() : { erro: "A leitura não respondeu." };
            await fim(j.erro ? { estado: "erro", erro: String(j.erro).slice(0, 500) } : { estado: "pronto", resultado: j });
          } catch (e) {
            const msg = e instanceof Error ? e.message : String(e);
            await fim({ estado: "erro", erro: msg.slice(0, 500) });
            try { await db.from("erros").insert({ funcao: "bzd", acao: "ia_ler", usuario: eu.nome, msg: msg.slice(0, 2000) }); } catch (_) { /* sem log */ }
          }
        })();
        const ER = (globalThis as any).EdgeRuntime;
        if (ER && typeof ER.waitUntil === "function") ER.waitUntil(tarefa); else await tarefa;
        return out({ trabalho: t.id });
      }

      case "ia_trabalho": {
        // como anda uma leitura em segundo plano; só quem pediu (ou admin) vê o resultado
        const id = String(b.id || "");
        if (!/^[0-9a-f-]{36}$/.test(id)) return out({ erro: "Leitura não encontrada." }, 404);
        const { data: t } = await db.from("ia_trabalhos").select("id,quem,estado,resultado,erro,criado_em,show_id").eq("id", id).maybeSingle();
        if (!t || (t.quem !== eu.id && !admin)) return out({ erro: "Leitura não encontrada." }, 404);
        // o servidor tem até uns 6 min por leitura; passou disso, a leitura parou e não volta mais
        if (t.estado === "lendo" && Date.now() - new Date(t.criado_em).getTime() > 7 * 60000) {
          t.estado = "erro"; t.erro = "A leitura parou no meio. Mande de novo.";
          await db.from("ia_trabalhos").update({ estado: "erro", erro: t.erro }).eq("id", id);
        }
        return out({ estado: t.estado, erro: t.erro || "", resultado: t.estado === "pronto" ? t.resultado : null, show_id: t.show_id || "", desde: t.criado_em });
      }

      case "aplicar": {
        // Grava só o que a pessoa deixou marcado na conferência. Cada coisa vai pelo seu caminho, sem duplicar regra.
        const { show_id, registro, entrada_id } = b;
        const { data: s } = await db.from("shows").select("info,equip,titulo,casa,inicio,fim,local,hotel,transporte,horarios").eq("id", show_id).maybeSingle();
        if (!s) return out({ erro: "Show não encontrado" }, 404);
        const edita = admin || (P.agenda || 0) >= 2, feito: string[] = [], linhasExtra: string[] = [];
        // contatos primeiro: quem não existe e a pessoa não pode criar contato vira uma linha das informações
        const cts: any[] = (Array.isArray(b.contatos) ? b.contatos : []).filter((x: any) => x && CEV_PAP.includes(x.papel) && tx(x.nome, 80)).slice(0, 8);
        const criaCt = admin || (P.contatos || 0) >= 2;
        const paraLigar: [string, number][] = [];
        for (const x of cts) {
          let id = Number(x.contato_id) || 0;
          if (!id) {
            const k = telKey(x.telefone);
            if (k) { const m = await contatosPorTelefone({ itens: [{ contatos: [x] }] }); const ja = m.get(k); if (ja) id = ja.id; }
          }
          if (!id && criaCt && edita) {
            const { data, error } = await db.from("contatos").insert({ nome: tx(x.nome, 80), telefone: tx(x.telefone, 30), tipo: "Técnico/fornecedor", funcao: CEV_NOMES[x.papel] || "", grupo: "app", fonte: "App – IA – " + eu.nome }).select("id").single();
            if (error) throw error;
            id = data.id;
          }
          if (id && edita) paraLigar.push([x.papel, id]);
          else linhasExtra.push((CEV_NOMES[x.papel] || "Contato").replace(/^./, (l) => l.toUpperCase()) + ": " + tx(x.nome, 80) + (x.telefone ? " – " + tx(x.telefone, 30) : ""));
        }
        // linhas velhas que a IA mostrou e a pessoa deixou marcadas para sair
        const _rem = new Set((Array.isArray(b.remover) ? b.remover : []).map((x: any) => String(x || "").trim()).filter(Boolean));
        const _infoV = String(s.info || "").split("\n").filter((l: string) => !_rem.has(l.trim())).join("\n").replace(/\n{3,}/g, "\n\n").trim();
        const novo = [String(registro || "").trim(), ...linhasExtra].filter(Boolean).join("\n");
        const info = `${novo}\n\n${_infoV}`.trim();
        const _hh = (t: any) => /^\d{2}:\d{2}$/.test(String(t || "")) ? String(t) : "";
        const _ini = _hh(b.inicio), _fim = _hh(b.fim), _end = tx(b.endereco);
        // nome do evento troca o título (mantém " – Cidade/UF" do título antigo) e manda para a agenda Google
        let _tit = tx(b.titulo, 90);
        if (_tit) { const suf = (String(s.titulo || "").match(/\s[–-]\s[^–]*\/[A-Z]{2}\s*$/) || [""])[0]; if (suf && !/\/[A-Z]{2}\s*$/.test(_tit)) _tit = (_tit + suf).slice(0, 90); }
        const mud: any = { info };
        if (_end) mud.local = _end;
        if (_ini) mud.inicio = _ini;
        if (_fim) mud.fim = _fim;
        if (_tit) mud.titulo = _tit;
        for (const k of ["casa", "hotel", "transporte"]) { const v = tx(b[k], k === "casa" ? 80 : 200); if (v) mud[k] = v; }
        const hor: Record<string, string> = {};
        for (const k of HOR_CHAVES) { const v = faixaNorm((b.horarios || {})[k]); if (v) hor[k] = v; }
        if (Object.keys(hor).length) mud.horarios = { ...horLimpo(s.horarios), ...hor };
        const eqN = eqPorChave(b.equip && typeof b.equip === "object" ? b.equip : {});
        if (Object.keys(eqN).length) mud.equip = { ...eqLimpo(s.equip), ...eqN };
        const antes: any = {}; for (const k of Object.keys(mud)) antes[k] = (s as any)[k];
        const hl = hLinhas(novo);
        const r = await gravarShow(show_id, mud, eu.nome, { antes, hist: hl.length ? [{ campo: "lancar", para: hl.slice(0, 4).map((l) => l.slice(0, 140)).join("\n") }] : [] });
        if (r.erro) return out(r, 404);
        if (r.conflito) return out({ erro: "Outra pessoa mudou " + r.conflito.join(", ") + " deste show agora há pouco. Abra o show, confira e lance de novo." }, 409);
        if (r.mudou && r.mudou.length) feito.push("show");
        for (const [k, id] of paraLigar) { const x = await cevMudar(String(show_id), k, id, null, eu.nome); if (x.ok) feito.push("contato"); }
        if (edita) for (const a of (Array.isArray(b.alertas) ? b.alertas : []).slice(0, 5)) { const x = await alertasMudar(String(show_id), { add: { nivel: a?.nivel, texto: a?.texto, quem: [] } }, eu.nome); if (x.ok) feito.push("alerta"); }
        if (edita && b.ficha && typeof b.ficha === "object") {
          const { data: f0 } = await db.from("casa_fichas").select("*").eq("chave", String(b.ficha.chave || "")).maybeSingle();
          const f: any = {}; for (const k of FICHA_CAMPOS) f[k] = String(b.ficha[k] || "").trim() || String((f0 || {})[k] || "");
          const x = await fichaSalvar(String(b.ficha.chave || ""), b.ficha.nome || (f0 && f0.nome), f, "IA – " + eu.nome, eu.nome);
          if (x.ok) feito.push("ficha");
        }
        if (entrada_id) await db.from("entradas").update({ aplicado: true, show_id, resumo: novo }).eq("id", entrada_id);
        return out({ ok: true, feito });
      }

      case "ia_upload_url": {
        // Foto ou PDF grande para a IA ler (PDF da locadora, rider, contrato). Fica em bzd-pastas/ia/AAAAMMDD/ até a
        // pessoa guardar no show (pasta_salvar move para a pasta do show); o que ninguém guardou sai depois de 2 dias.
        const ext = String(b.ext || "").toLowerCase().replace(/[^a-z]/g, "");
        if (!/^(pdf|jpe?g|png|webp|heic|heif)$/.test(ext)) return out({ erro: "A IA lê foto e PDF." }, 400);
        if ((Number(b.tamanho) || 0) > 14 * 1024 * 1024) return out({ erro: "Arquivo acima de 14 MB: mande as páginas que importam como foto." }, 400);
        const dia = hojeBR(0).replace(/-/g, "");
        const path = `ia/${dia}/${crypto.randomUUID().slice(0, 18)}.${ext}`;
        const { data, error } = await db.storage.from("bzd-pastas").createSignedUploadUrl(path);
        if (error) throw error;
        // faxina: pastas ia/ de mais de 2 dias
        try {
          const { data: ds } = await db.storage.from("bzd-pastas").list("ia", { limit: 100 });
          for (const d of (ds || []) as any[]) if (/^\d{8}$/.test(d.name) && d.name < hojeBR(-2).replace(/-/g, "")) {
            const { data: fs } = await db.storage.from("bzd-pastas").list("ia/" + d.name, { limit: 1000 });
            const ps = (fs || []).map((x: any) => "ia/" + d.name + "/" + x.name);
            if (ps.length) await db.storage.from("bzd-pastas").remove(ps);
          }
        } catch (_) { /* faxina nunca derruba o pedido */ }
        return out({ path, signedUrl: data.signedUrl });
      }

      case "ia_historico": {
        // O que já foi mandado para a IA neste show (e os recados do antigo mural, guardados aqui).
        if (!b.show_id) return out({ erro: "Falta o show" }, 400);
        const { data, error } = await db.from("entradas").select("id,criado_em,autor,texto,aplicado").eq("show_id", String(b.show_id)).order("criado_em", { ascending: false }).limit(40);
        if (error) throw error;
        return out({ itens: (data || []).map((x: any) => ({ ...x, texto: String(x.texto || "").slice(0, 1500) })) });
      }
  }
  return null;
}
