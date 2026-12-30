// Servidor falso para os testes de tela: responde como as funções "bzd" e "bzd-acoes", só com dados inventados.
// Nada aqui é dado real da equipe (este repositório é público).

// Na comparação de visual a hora é fixa (VISUAL_AGORA), senão as fotos mudam ao virar a meia-noite.
const hoje = new Date((Number(process.env.VISUAL_AGORA || 0) * 1000 || Date.now()) - 3 * 3600e3);
const dia = (n) => new Date(hoje.getTime() + n * 86400e3).toISOString().slice(0, 10);

export const PMAX = { agenda: 3, lancar: 1, mural: 2, contatos: 2, checklist: 2, rider: 2, acoes: 3, mais: 1, equipe: 1, midia: 2 };
export const PERFIS = {
  admin: { codigo: '9001', eu: { id: 1, nome: 'Pessoa Admin', papel: 'admin', perfil: '' }, perm: { ...PMAX, setores: null } },
  banda: { codigo: '9002', eu: { id: 2, nome: 'Pessoa Banda', papel: 'membro', perfil: 'banda' }, perm: { agenda: 1, lancar: 0, mural: 1, contatos: 1, checklist: 1, rider: 1, acoes: 1, mais: 0, equipe: 0, midia: 0, setores: ['Banda'] } },
  videomaker: { codigo: '9003', eu: { id: 3, nome: 'Pessoa Vídeo', papel: 'membro', perfil: 'videomaker' }, perm: { agenda: 1, lancar: 0, mural: 1, contatos: 0, checklist: 0, rider: 0, acoes: 1, mais: 0, equipe: 0, midia: 2, setores: [] } },
};

const EQUIPE = [
  { id: 1, nome: 'Pessoa Admin', papel: 'admin', perfil: null, cargo: 'Produção', telefone: '61900000001', ativo: true, perm: null, codigo: null },
  { id: 2, nome: 'Pessoa Banda', papel: 'membro', perfil: 'banda', cargo: 'Músico', telefone: '61900000002', ativo: true, perm: null, codigo: '9002', visto_em: hoje.toISOString(), aviso: true },
  { id: 3, nome: 'Pessoa Vídeo', papel: 'membro', perfil: 'videomaker', cargo: 'Vídeo', telefone: '61900000003', ativo: true, perm: null, codigo: '9003', visto_em: null, aviso: false },
];
const PERFIS_LISTA = [
  { chave: 'banda', nome: 'Banda', perm: PERFIS.banda.perm, setores: ['Banda'] },
  { chave: 'videomaker', nome: 'Videomaker', perm: PERFIS.videomaker.perm, setores: [] },
];
const INFO = 'Som: Locadora Teste\nPasssagem de som às 16h';
// show-teste-2: só a cidade no local (sem Waze), horários em campo próprio e uma linha do texto com outro horário (aviso)
// equipamentos do contratante: campo próprio do show (shows.equip), chaves do catálogo único (agenda/catalogo.js)
const EQUIP = { mesa: 'Yamaha QL1', multicabo: 'SIM', monitores: 'SIM', sidefill: 'NÃO', corpo: 'SIM', camarim: 'SIM' };
const SHOWS = [
  { id: 'show-teste-1', data: dia(2), titulo: 'Show de Teste Um', inicio: '21:00', fim: '23:00', local: 'Casa de Teste, Brasília - DF', status: 'CONFIRMADO', info: INFO, equip: EQUIP, contatos_evento: { producao: [{ nome: 'Contato Teste', tel: '61900000009' }] }, alertas: [], hotel: '', transporte: '', cal_id: null, cal_pendente: false, atualizado_em: hoje.toISOString(), atualizado_por: 'Pessoa Admin' },
  { id: 'show-teste-2', data: dia(9), titulo: 'Show de Teste Dois – Goiânia/GO', inicio: '20:00', fim: '', local: 'Goiânia/GO', status: 'A CONFIRMAR', info: 'Horário: 21h', equip: {}, horarios: { montagem: '18:00', passagem: '16:00–17:00' }, contatos_evento: {}, alertas: [], hotel: 'Hotel Teste', transporte: 'Van', cal_id: null, cal_pendente: false, atualizado_em: hoje.toISOString(), atualizado_por: 'Pessoa Admin' },
  { id: 'show-teste-0', data: dia(-1), titulo: 'Show que Passou', inicio: '22:00', fim: '', local: 'Casa de Teste, Brasília - DF', status: 'CONFIRMADO', info: INFO, equip: EQUIP, contatos_evento: {}, alertas: [], hotel: '', transporte: '', cal_id: null, cal_pendente: false, atualizado_em: hoje.toISOString(), atualizado_por: 'Pessoa Admin' },
];
const EQN = ['Multicabo', 'Monitores', 'Side fill', 'Corpo de bateria', 'Ferragens de bateria', 'Banco de bateria', 'Tapete para bateria', 'Kit de percussão', 'Estantes de percussão', 'Praticáveis', 'Luz', 'Camarim'];
const ACOES = [
  { id: 1, ordem: 1, codigo: 'P-1', acao: 'Confirmar hotel do show de teste', responsavel: 'Pessoa Admin', responsavel_id: 1, prazo: '', prazo_data: dia(1), status: 'Pendente', tema: 'Horários', setor: 'Produção', atualizado_em: hoje.toISOString(), atualizado_por: 'Pessoa Admin', fotos: [] },
  { id: 2, ordem: 2, codigo: 'B-1', acao: 'Ensaiar repertório novo', responsavel: 'Pessoa Banda', responsavel_id: 2, prazo: '', prazo_data: dia(-2), status: 'Em andamento', tema: 'Show', setor: 'Banda', atualizado_em: hoje.toISOString(), atualizado_por: 'Pessoa Banda', fotos: [] },
];

// "Mandar meu cartão": o teste liga uma viagem de avião (VIAGEM.voos = [VOO_TESTE]) e confere o que a tela mandou
export const VOO_TESTE = { id: 7, show_id: 'show-teste-2', meio: 'aviao', numero: 'G31234', cia: 'Cia Teste', origem: 'BSB', destino: 'GYN', data: dia(8), partida: '10:00', chegada: '11:00', localizador: 'TST123', pessoas: [{ id: 2, nome: 'Pessoa Banda' }] };
// Compartilhar > BZD: VIAGEM.escolher = mais de um show perto do voo; VIAGEM.recusa = motivo da recusa do servidor
export const VIAGEM = { voos: [], mandados: [], meus: [], escolher: false, recusa: '' };

function quem(corpo) {
  const p = Object.values(PERFIS).find((x) => x.codigo === String(corpo.codigo || ''));
  return p || null;
}

// devolve [status, json]; "desconhecida" marca ações que o falso ainda não conhece (o teste lista, não falha)
export const ERROS_TELA = []; // erros de JavaScript que as telas mandaram (BZD.relatar em nucleo.js)
export const GRAVADOS = []; // o que as telas mandaram gravar no show (o teste confere)
export const IA_LEITURA = { voltas: 0, n: 0, pedido: null, falhas: 0, falha: false }; // leitura em segundo plano (ia_ler / ia_trabalho); falhas: quantas leituras param no meio
// a IA lê a mensagem e devolve só o que muda (dados inventados; o servidor real chama o Gemini)
const leitura = (corpo, admin) => ({ itens: [{ show_id: corpo.show_id || SHOWS[0].id, data_show: SHOWS[0].data, motivo: 'Mesma data e casa.', confianca: 'alta', nome_evento: '', casa: 'Casa Inventada', endereco: 'Rua Inventada, 10 – Brasília/DF', inicio: '21:00', fim: '23:00', horarios: { passagem: '17:00' }, hotel: '', transporte: 'Van sai às 18h', equip: { 'Mesa de som': 'Yamaha CL5', 'Mesa de luz': 'grandMA3', 'Monitores': 'SIM' }, equip_antes: {}, contatos: [{ papel: 'tecnico', nome: 'Pessoa Técnica Inventada', telefone: '(61) 90000-0001', contato_id: null }], alertas: [{ nivel: 'aviso', texto: 'Acesso ao palco só por escada' }], ficha: { pa: 'Line array inventado', chave: 'casa inventada', nome: 'Casa Inventada' }, acao: { texto: 'Confirmar o gerador', setor: 'Produção', responsavel: '', responsavel_id: null, prazo_data: '' }, registro: 'Palco 6 x 4 m', remover: [], atual: { inicio: '', fim: '', local: '', titulo: SHOWS[0].titulo, horarios: {} } }], opcoes: SHOWS.map((s) => ({ id: s.id, data: s.data, titulo: s.titulo })), entrada_id: 77, edita: admin || (p.perm.agenda || 0) >= 2, cria_acao: admin, cria_contato: admin });
export const IA_APLICADO = []; // o que a tela IA mandou gravar depois da conferência (o teste confere)
// agenda pessoal (minha_agenda): quem ligou a própria agenda neste teste (id da pessoa); o teste limpa no fim
export const PESSOAL = new Set();
const EV_PES = [{ d: dia(2), h: '14:00', f: '15:00', t: 'Dentista inventado', l: 'Asa Sul' }, { d: dia(4), t: 'Aniversário inventado' }, { d: dia(8), h: '10:00', f: '11:00', t: 'Flight to Goiânia (G3 1234)', l: 'Brasília BSB' }];
let RIDER = null; // o primeiro acesso de quem edita grava a versão inicial, como no app de verdade
export function responder(funcao, corpo, desconhecidas) {
  const a = String(corpo.acao || '');
  if (funcao === 'bzd' && (a === 'form_ver' || a === 'form_enviar')) {
    if (a === 'form_enviar') return [200, { ok: true }];
    const s = SHOWS[0];
    return [200, { show: { data: s.data, titulo: s.titulo, inicio: s.inicio, fim: s.fim, local: s.local }, falta: [{ k: 'monitores', n: 'Monitores' }, { k: 'luz', n: 'Luz' }], ok: ['Multicabo (a casa tem)'], respondido: '' }];
  }
  const p = quem(corpo);
  if (!p) return [401, { erro: 'Código inválido' }];
  const admin = p.eu.papel === 'admin';

  if (funcao === 'bzd-acoes') {
    switch (a) {
      case 'acoes_listar': {
        const acoes = admin ? ACOES : ACOES.filter((x) => (p.perm.setores || []).includes(x.setor) || x.responsavel_id === p.eu.id);
        return [200, { eu: { ...p.eu, setores: p.perm.setores, perm: p.perm, admin }, acoes, evolucoes: [], mensagens: [], pessoas: EQUIPE.filter((e) => e.perfil).map(({ id, nome, perfil }) => ({ id, nome, perfil })), respSetor: {}, fotosUrl: {} }];
      }
      case 'acoes_buscar': return [200, { acoes: [] }];
      case 'push_chave': return [200, { chave: 'BEl62iUYgUivxIkv69yViEuiBIa-Ib9-SkvMeAtA3LFgDzkrxZJjSgSnfckjBJuBkr3qBUYIHBQFLXYp5Nksh8U' }];
      case 'push_aviso': return [200, { lista: [] }];
      default: desconhecidas.add('bzd-acoes:' + a); return [200, { ok: true }];
    }
  }

  switch (a) {
    case 'login': return [200, { id: p.eu.id, nome: p.eu.nome, papel: p.eu.papel, perfil: p.eu.perfil, perm: p.perm }];
    case 'salvar_show': {
      // mesmo contrato do servidor (gravarShow): { id, mudou, antes } ou { novo }; o formato antigo { show } não deve mais sair das telas
      GRAVADOS.push(JSON.parse(JSON.stringify(corpo)));
      // como o servidor: cópia do app sem versão (antiga) não grava e a tela recarrega
      if (!corpo.ver) return [409, { erro: 'O app no seu celular estava numa versão antiga e está se atualizando agora. Nada foi salvo: abra o show de novo e salve.', recarregar: true }];
      if (corpo.show) return [400, { erro: 'formato antigo { show } não é mais usado pelas telas' }];
      if (corpo.novo) return [200, { ok: true, criado: true, da_casa: null }];
      const s = SHOWS.find((x) => x.id === corpo.id);
      if (!s) return [404, { erro: 'Show não encontrado' }];
      const conflito = Object.keys(corpo.mudou || {}).filter((c) => c !== 'info' && c !== 'equip' && c !== 'horarios' && corpo.antes && c in corpo.antes && String(corpo.antes[c] ?? '') !== String(s[c] ?? '') && String(corpo.mudou[c] ?? '') !== String(s[c] ?? ''));
      if (conflito.length) return [200, { conflito, show: s, aviso: 'Pessoa Banda mudou o fim enquanto você editava. A tela foi atualizada: confira e salve de novo.' }];
      return [200, { ok: true, mudou: Object.keys(corpo.mudou || {}), show: { ...s, ...corpo.mudou } }];
    }
    case 'minha_agenda': return [200, PESSOAL.has(p.eu.id) ? { conectada: true, quando: hoje.toISOString(), eventos: EV_PES } : { conectada: false }];
    case 'minha_agenda_conectar':
      if (!/^https:\/\/calendar\.google\.com\//.test(String(corpo.url || ''))) return [200, { aviso: 'Esse endereço não serve.' }];
      PESSOAL.add(p.eu.id); return [200, { conectada: true, quando: hoje.toISOString(), eventos: EV_PES }];
    case 'minha_agenda_desconectar': PESSOAL.delete(p.eu.id); return [200, { conectada: false }];
    case 'shows': return [200, { shows: SHOWS.filter((s) => corpo.todos || s.data >= dia(-3)), eqNomes: EQN, ck: {}, voos: VIAGEM.voos, fichas: {} }];
    case 'pasta_listar': return [200, { itens: [{ id: 1, show_id: corpo.show_id, nome: 'Rider da casa inventado.pdf', tipo: 'application/pdf', tamanho: 120000, link: null, restrito: false, autor: 'Pessoa Admin', criado_em: hoje.toISOString(), url: 'https://exemplo.invalid/rider.pdf', apaga: admin }] }];
    case 'ia_historico': return [200, { itens: [{ id: 1, criado_em: hoje.toISOString(), autor: 'Pessoa Admin', texto: 'Recado inventado do antigo mural', aplicado: true }] }];
    case 'analisar': return [200, leitura(corpo, admin)];
    // leitura em segundo plano: IA_LEITURA.voltas = quantas perguntas respondem "lendo" antes de ficar pronta
    case 'ia_ler': IA_LEITURA.pedido = corpo; IA_LEITURA.n = 0; IA_LEITURA.falha = IA_LEITURA.falhas > 0; if (IA_LEITURA.falha) IA_LEITURA.falhas--; return [200, { trabalho: '00000000-0000-4000-8000-00000000007' + (IA_LEITURA.falha ? '8' : '7') }];
    case 'ia_trabalho': if (IA_LEITURA.n++ < IA_LEITURA.voltas) return [200, { estado: 'lendo', resultado: null }];
      // como o servidor de verdade: o motivo vem em "motivo" (nunca "erro", que o BZD.chamar trata como falha) e a mensagem volta
      return IA_LEITURA.falha ? [200, { estado: 'erro', motivo: 'A leitura parou no meio. Mande de novo.', resultado: null, texto: String((IA_LEITURA.pedido || {}).texto || '') }] : [200, { estado: 'pronto', resultado: leitura(IA_LEITURA.pedido || {}, admin) }];
    case 'ia_upload_url': return [200, { signedUrl: 'https://armazem.invalid/sobe', path: 'ia/20261223/teste-arquivo.' + (corpo.ext || 'pdf') }];
    case 'aplicar': IA_APLICADO.push(JSON.parse(JSON.stringify(corpo))); return [200, { ok: true, feito: ['show', 'contato', 'alerta', 'ficha'] }];
    case 'show_hist': return [200, { itens: [] }];
    case 'contatos': return [200, { contatos: [{ id: 1, nome: 'Contato Teste', telefone: '61900000009', funcao: 'Produção', casa: 'Casa de Teste', email: '' }] }];
    case 'equipe': return [200, { equipe: EQUIPE }];
    case 'perfis': return [200, { perfis: PERFIS_LISTA }];
    case 'rider_get': return [200, { rider: RIDER }];
    case 'rider_salvar': RIDER = { id: 1, versao: 1, dados: corpo.dados, resumo: corpo.resumo || '', criado_em: new Date().toISOString(), autor: p.eu.nome }; return [200, { ok: true, rider: RIDER }];
    case 'rider_hist': return [200, { hist: [] }];
    case 'cartoes_meus': return [200, { itens: VIAGEM.meus.filter((c) => c.pessoa_id === p.eu.id) }];
    case 'cartoes_todos': return [200, { itens: [] }];
    case 'cartao_meu': {
      if (VIAGEM.recusa) return [422, { erro: 'Este cartão está em nome de outra pessoa.', motivo: VIAGEM.recusa }];
      if (VIAGEM.escolher && !corpo.voo_id && !corpo.show_id) return [200, { escolher: SHOWS.filter((s) => s.data >= dia(0)).map((s) => ({ id: s.id, data: s.data, titulo: s.titulo, local: s.local })), numero: 'G31234', data: dia(8) }];
      // como o servidor: grava em quem está logado, nunca no pessoa_id que vier no corpo
      VIAGEM.mandados.push({ quem: p.eu.id, voo_id: corpo.voo_id ?? null, show_id: corpo.show_id ?? null, mime: corpo.arquivo && corpo.arquivo.mime, b64: !!(corpo.arquivo && corpo.arquivo.b64) });
      const v = VIAGEM.voos.find((x) => x.id === corpo.voo_id) || VOO_TESTE;
      VIAGEM.meus.push({ id: 90 + VIAGEM.meus.length, pessoa_id: p.eu.id, voo_id: v.id, show_id: v.show_id, numero: v.numero, data: v.data, partida: v.partida, origem: v.origem, destino: v.destino, assento: '12C', tipo: 'image/png', url: '' });
      return [200, { ok: true, numero: v.numero, data: v.data, origem: v.origem, destino: v.destino, voo_novo: false, show_id: v.show_id }];
    }
    case 'lixeira_listar': return [200, { dias: 30, itens: [] }];
    case 'erro_tela': ERROS_TELA.push({ tela: corpo.tela, msg: corpo.msg }); return [200, { ok: true }];
    case 'erros': return [200, { erros: [], backups: [] }];
    case 'buscar': return [200, { shows: [], casas: [], contatos: [] }];
    case 'ics_link': return [200, { url: 'https://exemplo.invalid/ics' }];
    case 'midia_dados': return [200, { nivel: p.perm.midia || 0, nome: p.eu.nome, hoje: dia(0), leituras: [], shows: SHOWS.map(({ id, data, titulo, local }) => ({ id, data, titulo, local })), publico: {}, posts: [], ideias: [], acervo: [] }];
    case 'sync_pendentes': return [200, { entradas: [], shows: [] }];
    case 'form_estado': return [200, { existe: false, cancelado: false }];
    // checklist (até a etapa 7 vinha pela ação 'gs')
    case 'checklist_dados': return [200, { r: { items: EQN.map((n, i) => ({ cat: i < 3 ? 'Áudio' : 'Palco', name: n, id: i + 1, fixo: true })), shows: SHOWS.map((s) => ({ id: s.id, date: s.data, name: s.titulo, alertas: [] })), user: { nome: 'Pessoa Admin', canEdit: true }, pend: [] } }];
    case 'checklist_marcas': return [200, { r: {} }];
    case 'agenda_google': return [200, { r: SHOWS.map((s) => ({ date: s.data, ini: s.inicio, fim: s.fim, status: s.status, title: s.titulo, local: s.local, det: s.info, showId: s.id })) }];
    case 'gs': desconhecidas.add('gs:' + corpo.fn); return [400, { erro: 'O app não usa mais a ação gs' }];
    default: desconhecidas.add('bzd:' + a); return [200, { ok: true }];
  }
}

// Servidor falso nas telas de teste: a página só fala com localhost e com as funções do Supabase,
// que respondem pelo responder() acima; fontes, mapas e qualquer site de fora ficam fora do teste.
export const SEM_REGIAO = new Set();
export async function servidorFalso(page, desconhecidas = new Set()) {
  await page.route('**/*', async (route) => {
    const u = new URL(route.request().url());
    if (u.hostname === 'localhost') return route.continue();
    const fn = u.hostname.endsWith('.supabase.co') && u.pathname.match(/\/functions\/v1\/([\w-]+)/);
    if (fn) {
      // toda chamada das telas vai para a função no Oregon, ao lado do banco (BZD.url em nucleo.js)
      if (u.searchParams.get('forceFunctionRegion') !== 'us-west-2') SEM_REGIAO.add(fn[1] + ' ← ' + (page.url().split('/').pop() || ''));
      if (route.request().method() !== 'POST') return route.fulfill({ status: 200, body: 'ok' });
      let corpo = {};
      try { corpo = JSON.parse(route.request().postData() || '{}'); } catch (_) {}
      const [st, j] = responder(fn[1], corpo, desconhecidas);
      return route.fulfill({ status: st, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify(j) });
    }
    return route.abort();
  });
}

// Antes de abrir a tela: modo (dia/noite) e, se houver, a pessoa que entra (código, nome e permissões já guardados).
export async function entrarNaTela(page, modo, p) {
  await page.addInitScript(([modo, p]) => {
    if (modo) localStorage.setItem('bzd_modo', modo);
    if (p && !sessionStorage.getItem('bzdTesteIni')) {
      sessionStorage.setItem('bzdTesteIni', '1');
      localStorage.setItem('bzd_cod', p.codigo);
      localStorage.setItem('bzd_eu', JSON.stringify({ nome: p.eu.nome, papel: p.eu.papel, perfil: p.eu.perfil, perm: p.perm }));
      localStorage.setItem('bzd_perm', JSON.stringify(p.perm));
    }
  }, [modo, p || null]);
}

// Tela parada para foto ou medida: sem movimento, servidor falso, pessoa e modo, e o passo extra (abrir um show etc.).
export async function abrirParada(page, { modo, perfil, url, extra, sorteioFixo }) {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await servidorFalso(page, new Set());
  if (sorteioFixo) await page.addInitScript(() => { let semente = 7; Math.random = () => ((semente = (semente * 16807) % 2147483647) - 1) / 2147483646; });
  await entrarNaTela(page, modo, perfil && PERFIS[perfil]);
  await page.goto(url);
  await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {});
  if (extra) { await extra(page); await page.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => {}); }
  await page.addStyleTag({ content: '*,*::before,*::after{animation:none!important;transition:none!important}' });
}
