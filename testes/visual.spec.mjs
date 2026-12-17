// Comparação de visual: tira foto das telas principais, no modo noite e no modo dia,
// e compara com as fotos da versão anterior do site. Serve para mudança de código que
// não deveria mexer no visual (limpezas, troca de cor fixa por variável do tema).
// Só roda com VISUAL=1 (workflow "Comparar visual"); no teste normal fica de fora.
import { test, expect } from '@playwright/test';
import { responder, PERFIS } from './falso.mjs';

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
  ['confirmar', null, 'agenda/confirmar.html?s=show-teste-1&t=teste'],
];

for (const modo of ['noite', 'dia']) {
  for (const [nome, perfil, url, extra] of TELAS) {
    test(`${nome} (${modo})`, async ({ page }) => {
      await page.clock.setFixedTime(AGORA);
      // sem movimento: as plaquinhas não "rodam" letras sorteadas, sem cascata nem contagem
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.route('**/*', async (route) => {
        const u = new URL(route.request().url());
        if (u.hostname === 'localhost') return route.continue();
        const fn = u.hostname.endsWith('.supabase.co') && u.pathname.match(/\/functions\/v1\/([\w-]+)/);
        if (fn) {
          if (route.request().method() !== 'POST') return route.fulfill({ status: 200, body: 'ok' });
          let corpo = {};
          try { corpo = JSON.parse(route.request().postData() || '{}'); } catch (_) {}
          const [st, j] = responder(fn[1], corpo, new Set());
          return route.fulfill({ status: st, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify(j) });
        }
        return route.abort();
      });
      const p = perfil && PERFIS[perfil];
      await page.addInitScript(([modo, p]) => {
        let semente = 7;
        Math.random = () => ((semente = (semente * 16807) % 2147483647) - 1) / 2147483646;
        localStorage.setItem('bzd_modo', modo);
        if (p && !sessionStorage.getItem('bzdTesteIni')) {
          sessionStorage.setItem('bzdTesteIni', '1');
          localStorage.setItem('bzd_cod', p.codigo);
          localStorage.setItem('bzd_eu', JSON.stringify({ nome: p.eu.nome, papel: p.eu.papel, perfil: p.eu.perfil, perm: p.perm }));
          localStorage.setItem('bzd_perm', JSON.stringify(p.perm));
        }
      }, [modo, p || null]);
      await page.goto(url);
      await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {});
      if (extra) { await extra(page); await page.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => {}); }
      await page.addStyleTag({ content: '*,*::before,*::after{animation:none!important;transition:none!important}' });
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
