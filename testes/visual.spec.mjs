// Comparação de visual: tira foto das telas principais, no modo noite e no modo dia,
// e compara com as fotos da versão anterior do site. Serve para mudança de código que
// não deveria mexer no visual (limpezas, troca de cor fixa por variável do tema).
// Só roda com VISUAL=1 (workflow "Comparar visual"); no teste normal fica de fora.
import { test, expect } from '@playwright/test';
import { abrirParada } from './falso.mjs';

test.skip(!process.env.VISUAL, 'só na comparação de visual');

const AGORA = new Date(Number(process.env.VISUAL_AGORA || 0) * 1000 || Date.now());
const TELAS = [
  ['inicio', 'admin', 'agenda/index.html'],
  ['agenda', 'admin', 'agenda/agenda.html'],
  ['show', 'admin', 'agenda/agenda.html', async (page) => { await page.evaluate(() => abrirShow('show-teste-1')); }],
  ['mais', 'admin', 'agenda/agenda.html#mais'],
  ['acoes', 'admin', 'agenda/acoes.html'],
  ['midia', 'videomaker', 'agenda/midia.html'],
  ['banda', 'banda', 'agenda/index.html'],
  ['viagem', 'banda', 'agenda/agenda.html', async (page) => { await page.evaluate(() => abrirShow('show-teste-2')); }],
  ['confirmar', null, 'agenda/confirmar.html?s=show-teste-1&t=teste'],
  // 29/12: mais telas, para a limpeza dos !important provar que nada mudou em nenhuma
  ...['checklist', 'rider', 'input', 'output', 'bandejas'].map((t) => [t, 'admin', 'agenda/index.html', async (page) => { await page.evaluate((t) => window.go && window.go(t), t); }]),
  ['editar', 'admin', 'agenda/agenda.html', async (page) => { await page.evaluate(() => abrirShow('show-teste-1')); await page.evaluate(() => editar('show-teste-1')); }],
  ['contatos', 'admin', 'agenda/agenda.html', async (page) => { await page.evaluate(() => aba('contatos')); await page.waitForTimeout(300); await page.evaluate(() => document.querySelectorAll('#lc details').forEach((d) => { d.open = true; })); }],
  ['ia', 'admin', 'agenda/agenda.html#ia'],
  ['mais-shows', 'admin', 'agenda/agenda.html#shows'],
  ['mais-adm', 'admin', 'agenda/agenda.html#adm'],
];

for (const modo of ['noite', 'dia']) {
  for (const [nome, perfil, url, extra] of TELAS) {
    test(`${nome} (${modo})`, async ({ page }) => {
      await page.clock.setFixedTime(AGORA);
      // sem movimento: as plaquinhas não "rodam" letras sorteadas, sem cascata nem contagem
      await abrirParada(page, { modo, perfil, url, extra, sorteioFixo: true });
      await page.waitForTimeout(1500);
      // diagnóstico: se algo ainda muda sozinho na tela, mostra o trecho no registro
      const h1 = await page.evaluate(() => document.documentElement.outerHTML);
      await page.waitForTimeout(700);
      const h2 = await page.evaluate(() => document.documentElement.outerHTML + ' ' + JSON.stringify({ y: scrollY, h: document.documentElement.scrollHeight }));
      if (h1 !== h2.replace(/ \{"y".*$/, '')) {
        let i = 0; while (i < h1.length && h1[i] === h2[i]) i++;
        console.log(`MUDA SOZINHO em ${nome}/${modo}: …${h1.slice(Math.max(0, i - 200), i + 200)}… => …${h2.slice(Math.max(0, i - 200), i + 200)}…`);
      }
      // a agenda abre rolada até o mês atual: a foto da página inteira sai sempre do topo
      await page.evaluate(() => scrollTo(0, 0));
      await page.waitForTimeout(300);
      await expect(page).toHaveScreenshot(`${nome}-${modo}.png`, { fullPage: true, animations: 'disabled', caret: 'hide', maxDiffPixels: 0 });
    });
  }
}
