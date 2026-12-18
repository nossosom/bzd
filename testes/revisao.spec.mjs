// Revisão de usabilidade (temporário, ramo revisao-telas): fotos das telas como cada perfil vê,
// com dados inventados mais parecidos com o dia a dia. Só roda com REVISAO=1.
import { test } from '@playwright/test';
import { servidorFalso, PERFIS } from './falso.mjs';

test.skip(!process.env.REVISAO, 'só na revisão');

const base = { agenda: 1, lancar: 0, mural: 2, contatos: 1, checklist: 2, rider: 1, acoes: 1, mais: 0, equipe: 0, midia: 0 };
Object.assign(PERFIS, {
  producao: { codigo: '9011', eu: { id: 11, nome: 'Pessoa Produção', papel: 'membro', perfil: 'producao' }, perm: { ...base, acoes: 2, setores: [] } },
  tecnica: { codigo: '9012', eu: { id: 12, nome: 'Pessoa Técnica', papel: 'membro', perfil: 'tecnica' }, perm: { ...base, setores: ['Técnica'] } },
  artistas: { codigo: '9013', eu: { id: 13, nome: 'Pessoa Artista', papel: 'membro', perfil: 'artistas' }, perm: { ...base, acoes: 2, midia: 1, setores: [] } },
  direcao: { codigo: '9014', eu: { id: 14, nome: 'Pessoa Direção', papel: 'membro', perfil: 'diretor_musical' }, perm: { ...base, mural: 1, checklist: 1, setores: ['Direção musical'] } },
  banda2: { codigo: '9015', eu: { id: 2, nome: 'Pessoa Banda', papel: 'membro', perfil: 'banda' }, perm: { ...base, setores: ['Direção musical', 'Banda'] } },
  video2: { codigo: '9016', eu: { id: 3, nome: 'Pessoa Vídeo', papel: 'membro', perfil: 'videomaker' }, perm: { ...base, midia: 2, setores: ['Técnica'] } },
});

const hoje = new Date(); const dia = (n) => { const d = new Date(hoje); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
const INFO = 'Som: Locadora Exemplo (mesa Yamaha CL5)\nPassagem de som às 16h\nCamarim com 10 toalhas e água\nCarga e descarga pela rua de trás';
const EQ = { mesa: 'Yamaha CL5', multicabo: 'SIM', monitores: 'SIM', sidefill: 'NÃO', corpo: 'SIM', camarim: 'SIM', luz: 'SIM' };
const SHOWS = [
  { id: 'show-teste-1', data: dia(2), titulo: 'Festival de Verão', inicio: '21:00', fim: '23:00', local: 'Arena Exemplo, Brasília - DF', status: 'CONFIRMADO', info: INFO, equip: EQ,
    contatos_evento: { locadora: [101], tecnico: [102], produtor: [103] }, alertas: [{ id: 1, texto: 'Palco 2 m menor que o rider: rever posição da percussão', nivel: 'critico', quem: ['Pessoa Admin'] }, { id: 2, texto: 'Estacionamento só até 20h', nivel: 'aviso', quem: ['Pessoa Produção'] }],
    hotel: 'Hotel Exemplo, quartos 201 a 210', transporte: 'Van saindo 14h do estúdio', cal_id: null, cal_pendente: false, atualizado_em: hoje.toISOString(), atualizado_por: 'Pessoa Admin' },
  { id: 'show-teste-2', data: dia(5), titulo: 'Casamento Silva', inicio: '22:30', fim: '', local: 'Espaço Exemplo, Goiânia - GO', status: 'A CONFIRMAR', info: '', equip: {}, contatos_evento: {}, alertas: [], hotel: '', transporte: '', cal_id: null, cal_pendente: false, atualizado_em: hoje.toISOString(), atualizado_por: 'Pessoa Admin' },
  { id: 'show-teste-3', data: dia(9), titulo: 'Samba no Clube', inicio: '20:00', fim: '23:30', local: 'Clube Exemplo, São Paulo - SP', status: 'CONFIRMADO', info: 'Voo de ida 10h', equip: { multicabo: 'SIM' }, contatos_evento: { produtor: [103] }, alertas: [], hotel: 'Hotel Centro', transporte: 'Voo', cal_id: null, cal_pendente: false, atualizado_em: hoje.toISOString(), atualizado_por: 'Pessoa Admin' },
  { id: 'show-teste-4', data: dia(12), titulo: 'Réveillon Exemplo', inicio: '23:00', fim: '', local: 'Praia Exemplo, Salvador - BA', status: 'CONFIRMADO', info: '', equip: {}, contatos_evento: {}, alertas: [], hotel: '', transporte: '', cal_id: null, cal_pendente: false, atualizado_em: hoje.toISOString(), atualizado_por: 'Pessoa Admin' },
  { id: 'show-teste-0', data: dia(-1), titulo: 'Show que Passou', inicio: '22:00', fim: '', local: 'Arena Exemplo, Brasília - DF', status: 'CONFIRMADO', info: INFO, equip: EQ, contatos_evento: {}, alertas: [], hotel: '', transporte: '', cal_id: null, cal_pendente: false, atualizado_em: hoje.toISOString(), atualizado_por: 'Pessoa Admin' },
];
const CONT = [
  { id: 101, nome: 'Locadora Exemplo', telefone: '61900000101', funcao: 'Locadora', casa: '', email: '' },
  { id: 102, nome: 'Técnico Exemplo', telefone: '61900000102', funcao: 'Técnico de som', casa: '', email: '' },
  { id: 103, nome: 'Produtora Exemplo', telefone: '61900000103', funcao: 'Produção', casa: '', email: '' },
];
const A = (id, codigo, acao, resp, rid, prazo, status, tema, setor) => ({ id, ordem: id, codigo, acao, responsavel: resp, responsavel_id: rid, prazo: '', prazo_data: prazo, status, tema, setor, atualizado_em: hoje.toISOString(), atualizado_por: 'Pessoa Admin', fotos: [] });
const ACOES = [
  A(1, 'P-1', 'Confirmar hotel do Festival de Verão', 'Pessoa Produção', 11, dia(1), 'A fazer', 'Horários', 'Produção'),
  A(2, 'P-2', 'Mandar rider para o Casamento Silva', 'Pessoa Produção', 11, dia(-2), 'Em andamento', 'Comunicação', 'Produção'),
  A(3, 'T-1', 'Trocar cabo do retorno 3', 'Pessoa Técnica', 12, dia(3), 'A fazer', 'Técnica', 'Técnica'),
  A(4, 'T-2', 'Revisar mapa de palco do clube', 'Pessoa Técnica', 12, '', 'Em andamento', 'Técnica', 'Técnica'),
  A(5, 'D-1', 'Fechar repertório do réveillon', 'Pessoa Direção', 14, dia(6), 'A fazer', 'Show', 'Direção musical'),
  A(6, 'C-1', 'Escolher figurino do festival', 'Pessoa Artista', 13, dia(1), 'A fazer', 'Show', 'Capas'),
];

const TELAS = [
  ['agenda', 'agenda/agenda.html'],
  ['show', 'agenda/agenda.html', (pg) => pg.evaluate(() => { abrirShow('show-teste-1'); shAba('res'); scrollTo(0,0); })],
  ['show-rolado', 'agenda/agenda.html', (pg) => pg.evaluate(() => { abrirShow('show-teste-1'); shAba('res'); setTimeout(() => scrollTo(0, 520), 300); })],
];
const QUEM = (process.env.REVISAO_PERFIS || 'admin,producao,tecnica,banda2,direcao,artistas,video2').split(',');

for (const perfil of QUEM) {
  for (const [nome, url, extra] of TELAS) {
    test(`${perfil} ${nome}`, async ({ page }, info) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await servidorFalso(page, new Set());
      await page.route('**/functions/v1/**', async (route) => {
        if (route.request().method() !== 'POST') return route.fallback();
        let c = {}; try { c = JSON.parse(route.request().postData() || '{}'); } catch (_) {}
        const p = Object.values(PERFIS).find((x) => x.codigo === String(c.codigo || ''));
        const j = (o) => route.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify(o) });
        if (p && c.acao === 'login') return j({ nome: p.eu.nome, papel: p.eu.papel, perfil: p.eu.perfil, perm: p.perm });
        if (p && c.acao === 'shows') return j({ shows: SHOWS, eqNomes: ['Multicabo', 'Monitores', 'Side fill', 'Corpo de bateria', 'Luz', 'Camarim'], ck: {}, voos: [], fichas: {} });
        if (p && c.acao === 'contatos') return j({ contatos: CONT });
        if (p && c.acao === 'acoes_listar') {
          const admin = p.eu.papel === 'admin';
          const ac = admin || p.perm.acoes >= 2 ? ACOES : ACOES.filter((x) => (p.perm.setores || []).includes(x.setor) || x.responsavel_id === p.eu.id);
          return j({ eu: { ...p.eu, setores: p.perm.setores, perm: p.perm, admin }, acoes: ac, evolucoes: [], mensagens: [], pessoas: [11, 12, 13, 14].map((i) => ({ id: i, nome: Object.values(PERFIS).find((x) => x.eu.id === i).eu.nome, perfil: 'x' })), respSetor: {}, fotosUrl: {} });
        }
        return route.fallback();
      });
      const p = PERFIS[perfil];
      await page.addInitScript((p) => {
        localStorage.setItem('bzd_modo', 'noite');
        sessionStorage.setItem('bzAbriu', '1');
        if (!sessionStorage.getItem('bzdTesteIni')) {
          sessionStorage.setItem('bzdTesteIni', '1');
          localStorage.setItem('bzd_cod', p.codigo);
          localStorage.setItem('bzd_eu', JSON.stringify({ nome: p.eu.nome, papel: p.eu.papel, perfil: p.eu.perfil, perm: p.perm }));
          localStorage.setItem('bzd_perm', JSON.stringify(p.perm));
        }
      }, p);
      page.on('dialog', (d) => d.dismiss().catch(() => {}));
      await page.goto(url);
      await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {});
      await page.waitForTimeout(1200);
      if (extra) { await extra(page).catch((e) => console.log('extra', perfil, nome, e.message)); await page.waitForTimeout(1200); }
      await page.addStyleTag({ content: '*,*::before,*::after{animation:none!important;transition:none!important}' });
      await page.waitForTimeout(300);
      const y = await page.evaluate(() => (nomeTela => scrollY)());
      await page.screenshot({ path: `revisao-fotos/${process.env.LADO}/${perfil}/${nome}.png`, fullPage: false });
      await page.screenshot({ path: `revisao-fotos/${process.env.LADO}/${perfil}/${nome}-inteira.png`, fullPage: true });
      console.log('ok', perfil, nome, page.url(), y);
    });
  }
}
