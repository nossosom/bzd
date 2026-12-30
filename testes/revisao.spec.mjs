// Revisão semanal das telas (ferramenta, workflow "Revisão das telas"): abre cada tela no tamanho de celular,
// como admin, banda e videomaker, com o servidor falso (dados inventados), tira foto e mede o que um desenvolvedor
// olha numa revisão: erros e avisos do console, quanto a tela baixa, tarefas longas, alvos de toque pequenos,
// texto que vaza para o lado, botão sem nome e estilos escritos no código (style=""). Só roda com REVISAO=1.
// Resultado em testes/revisao/ (fotos + relatorio.json + RESUMO.md), que o workflow guarda no ramo revisao-telas.
import { test } from '@playwright/test';
import fs from 'node:fs';
import { abrirParada, PESSOAL } from './falso.mjs';

test.skip(!process.env.REVISAO, 'só na revisão semanal');

const ir = (t) => (p) => p.evaluate((t) => window.go && window.go(t), t);
const aba = (t) => (p) => p.evaluate((t) => window.aba && window.aba(t), t);
const show = (id) => (p) => p.evaluate((id) => window.abrirShow && window.abrirShow(id), id);
const TELAS = [
  ['inicio', 'admin', 'agenda/index.html'],
  ...['checklist', 'rider', 'input', 'output', 'bandejas'].map((t) => [t, 'admin', 'agenda/index.html', ir(t)]),
  ['agenda', 'admin', 'agenda/agenda.html'],
  ['show', 'admin', 'agenda/agenda.html', show('show-teste-1')],
  ['editar', 'admin', 'agenda/agenda.html', async (p) => { await show('show-teste-1')(p); await p.evaluate(() => window.editar && window.editar('show-teste-1')); }],
  ['ia', 'admin', 'agenda/agenda.html#ia'],
  ['contatos', 'admin', 'agenda/agenda.html', aba('contatos')],
  ['mais', 'admin', 'agenda/agenda.html#mais'],
  ['mais-shows', 'admin', 'agenda/agenda.html#shows'],
  ['mais-adm', 'admin', 'agenda/agenda.html#adm'],
  ['acoes', 'admin', 'agenda/acoes.html'],
  ['banda-inicio', 'banda', 'agenda/index.html'],
  ['banda-agenda', 'banda', 'agenda/agenda.html'],
  ['banda-viagem', 'banda', 'agenda/agenda.html', show('show-teste-2')],
  // agenda pessoal ligada (duas linhas no tempo): a Pessoa Banda (id 2) conectou a dela; recarrega para a Agenda já vir com ela
  ['banda-agenda-pessoal', 'banda', 'agenda/agenda.html', async (p) => { PESSOAL.add(2); await p.reload(); await p.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {}); }],
  ['banda-mais', 'banda', 'agenda/agenda.html#mais'],
  ['midia', 'videomaker', 'agenda/midia.html'],
  ['confirmar', null, 'agenda/confirmar.html?s=show-teste-1&t=teste'],
];

const R = [];
test.afterAll(() => {
  fs.mkdirSync('revisao', { recursive: true });
  R.sort((a, b) => a.tela.localeCompare(b.tela));
  fs.writeFileSync('revisao/relatorio.json', JSON.stringify(R, null, 1));
  const l = ['| tela | KB | pedidos | tarefas longas | console | toque < 40px | vaza p/ lado | sem nome | style="" |', '|---|---|---|---|---|---|---|---|---|'];
  for (const r of R) l.push(`| ${r.tela} | ${r.kb} | ${r.pedidos} | ${r.longas} | ${r.console.length} | ${r.toques.length} | ${r.vaza.length} | ${r.semNome.length} | ${r.estilos} |`);
  fs.writeFileSync('revisao/RESUMO.md', l.join('\n') + '\n');
});

for (const [nome, perfil, url, extra] of TELAS) {
  test(nome, async ({ page }) => {
    const consoleMsgs = [];
    page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) consoleMsgs.push(m.type() + ': ' + m.text().slice(0, 200)); });
    page.on('pageerror', (e) => consoleMsgs.push('erro: ' + String(e).slice(0, 200)));
    await page.addInitScript(() => { window.__longas = []; try { new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__longas.push(Math.round(e.duration)); }).observe({ type: 'longtask', buffered: true }); } catch (_) {} });
    await abrirParada(page, { modo: 'noite', perfil, url, extra });
    await page.waitForTimeout(1200);
    const m = await page.evaluate(() => {
      const vis = (e) => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && !e.closest('[aria-hidden="true"],.hide'); };
      const txt = (e) => (e.getAttribute('aria-label') || e.title || e.textContent || e.value || '').trim().replace(/\s+/g, ' ').slice(0, 40);
      const toc = [...document.querySelectorAll('button,a[href],[onclick],[role=button],input:not([type=hidden]),select,summary')].filter(vis);
      const res = performance.getEntriesByType('resource');
      return {
        kb: Math.round((res.reduce((s, e) => s + (e.decodedBodySize || 0), 0) + (performance.getEntriesByType('navigation')[0]?.decodedBodySize || 0)) / 1024),
        pedidos: res.length + 1,
        longas: (window.__longas || []).length + (window.__longas?.length ? ' (' + Math.max(...window.__longas) + ' ms)' : ''),
        toques: toc.filter((e) => { const r = e.getBoundingClientRect(); return (r.width < 40 || r.height < 40) && !(e.tagName === 'A' && e.closest('p,li')) && !['checkbox', 'radio'].includes(e.type); }).map((e) => { const r = e.getBoundingClientRect(); return `${txt(e) || e.tagName} ${Math.round(r.width)}x${Math.round(r.height)}`; }).slice(0, 25),
        vaza: [...document.body.querySelectorAll('*')].filter((e) => vis(e) && e.getBoundingClientRect().right > innerWidth + 1 && !e.closest('[style*="overflow"],.hscroll')).map((e) => (e.id ? '#' + e.id : e.className && String(e.className).split(' ')[0]) || e.tagName).slice(0, 10),
        semNome: toc.filter((e) => !txt(e) && !e.querySelector('img[alt]') && !(e.labels && e.labels.length) && !e.placeholder).map((e) => e.outerHTML.slice(0, 80)).slice(0, 10),
        estilos: document.querySelectorAll('body [style]').length,
        larguraPagina: document.documentElement.scrollWidth,
      };
    });
    R.push({ tela: nome, perfil, ...m, console: consoleMsgs });
    PESSOAL.clear();
    await page.evaluate(() => scrollTo(0, 0));
    await page.screenshot({ path: `revisao/${nome}.png`, fullPage: false });
    await page.screenshot({ path: `revisao/${nome}-inteira.png`, fullPage: true });
  });
}
