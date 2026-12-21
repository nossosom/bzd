// Medida dos !important (ferramenta da limpeza do tema): abre as telas principais nos modos noite e dia e, em cada uma,
// tira o !important de todas as regras dos arquivos .css de uma vez e compara o estilo calculado de todos os elementos
// (e dos ::before/::after) com o de antes. O que muda volta a ser !important, até não mudar mais nada.
// O que sobra em todas as telas pode perder o !important sem mudar o visual destas telas; regra de :hover, :focus e
// :active fica de fora (o teste não passa o dedo). Resultado em testes/test-results/importante.json.
// Só roda com IMPORTANTE=1 (workflow "Medir !important"). Depois de tirar, o "Comparar visual" confere as fotos.
import { test } from '@playwright/test';
import fs from 'node:fs';
import { servidorFalso, PERFIS } from './falso.mjs';

test.skip(!process.env.IMPORTANTE, 'só na medida dos !important');
test.describe.configure({ mode: 'serial' });

const TELAS = [
  ['inicio', 'admin', 'agenda/index.html'],
  ['checklist', 'admin', 'agenda/index.html', async (p) => p.evaluate(() => window.go && window.go('checklist'))],
  ['rider', 'admin', 'agenda/index.html', async (p) => p.evaluate(() => window.go && window.go('rider'))],
  ['agenda', 'admin', 'agenda/agenda.html'],
  ['show', 'admin', 'agenda/agenda.html', async (p) => p.evaluate(() => abrirShow('show-teste-1'))],
  ['tecnica', 'admin', 'agenda/agenda.html', async (p) => { await p.evaluate(() => abrirShow('show-teste-1')); await p.evaluate(() => shAba('tec')); }],
  ['arquivos', 'admin', 'agenda/agenda.html', async (p) => { await p.evaluate(() => abrirShow('show-teste-1')); await p.evaluate(() => shAba('arq')); }],
  ['editar', 'admin', 'agenda/agenda.html', async (p) => { await p.evaluate(() => abrirShow('show-teste-1')); await p.evaluate(() => editar('show-teste-1')); }],
  ['ia', 'admin', 'agenda/agenda.html#ia'],
  ['contatos', 'admin', 'agenda/agenda.html#mapa'],
  ['mais', 'admin', 'agenda/agenda.html#mais'],
  ['acoes', 'admin', 'agenda/acoes.html'],
  ['midia', 'videomaker', 'agenda/midia.html'],
  ['banda', 'banda', 'agenda/index.html'],
  ['viagem', 'banda', 'agenda/agenda.html', async (p) => p.evaluate(() => abrirShow('show-teste-2'))],
];
const R = {};

// roda dentro da página: devolve as declarações !important que podem sair sem mudar nada nesta tela
function medir() {
  const regras = [];
  const visitar = (lista, arq) => { for (const r of lista) { if (r.cssRules && !r.selectorText) visitar(r.cssRules, arq); else if (r.selectorText && r.style) { for (const p of r.style) if (r.style.getPropertyPriority(p) === 'important') regras.push({ r, p, arq }); } } };
  for (const s of document.styleSheets) { let rs; try { rs = s.cssRules; } catch (e) { continue; } const h = s.href ? new URL(s.href).pathname.split('/').pop() : ''; if (/\.css$/.test(h)) visitar(rs, h); }
  const ativo = (x) => /:(hover|focus|focus-visible|focus-within|active)\b/.test(x.r.selectorText);
  const cand = regras.filter((x) => !ativo(x));
  const els = [...document.querySelectorAll('body, body *')];
  const foto = () => els.map((e) => [getComputedStyle(e), getComputedStyle(e, '::before'), getComputedStyle(e, '::after')].map((c) => { const o = {}; for (const p of c) o[p] = c.getPropertyValue(p); return o; }));
  const antes = foto();
  const tira = (x, on) => { const v = x.r.style.getPropertyValue(x.p); x.r.style.setProperty(x.p, v, on ? 'important' : ''); };
  cand.forEach((x) => tira(x, false));
  const casa = (sel, e) => { try { return e.matches(sel.replace(/::?(before|after|placeholder|marker|selection|-webkit-[a-z-]+)\b/g, '')); } catch (_) { return true; } };
  const cobre = (p, q) => p === q || q.startsWith(p + '-') || (p === 'inset' && /^(top|right|bottom|left)$/.test(q)) || (p === 'font' && /^(line-height|font-)/.test(q)) || (p === 'background' && q.startsWith('background')) || (p === 'gap' && /gap$/.test(q)) || (p === 'flex' && q.startsWith('flex')) || (p === 'overflow' && q.startsWith('overflow')) || (p === 'place-items' && /-items$/.test(q)) || (p === 'border' && q.startsWith('border')) || (p === 'outline' && q.startsWith('outline')) || (p === 'text-decoration' && q.startsWith('text-decoration'));
  let fora = new Set(), voltas = 0;
  for (; voltas < 12; voltas++) {
    const depois = foto(), dif = [];
    depois.forEach((tr, i) => tr.forEach((o, k) => { for (const p in o) if (o[p] !== antes[i][k][p]) dif.push([els[i], p]); }));
    if (!dif.length) break;
    let volta = 0;
    for (const x of cand) {
      if (fora.has(x)) continue;
      if (dif.some(([e, q]) => cobre(x.p, q) && casa(x.r.selectorText, e))) { tira(x, true); fora.add(x); volta++; }
    }
    if (!volta) { cand.forEach((x) => { if (!fora.has(x)) { tira(x, true); fora.add(x); } }); break; }
  }
  const k = (x) => x.arq + '\t' + x.r.selectorText + '\t' + x.p;
  const visto = cand.filter((x) => els.some((e) => casa(x.r.selectorText, e))).map(k);
  return { total: regras.length, candidatas: cand.length, voltas, sai: cand.filter((x) => !fora.has(x)).map(k), fica: [...fora].map(k), visto };
}

for (const modo of ['noite', 'dia']) {
  for (const [nome, perfil, url, extra] of TELAS) {
    test(`${nome} (${modo})`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await servidorFalso(page, new Set());
      const p = PERFIS[perfil];
      await page.addInitScript(([modo, p]) => {
        localStorage.setItem('bzd_modo', modo);
        if (!sessionStorage.getItem('bzdTesteIni')) {
          sessionStorage.setItem('bzdTesteIni', '1');
          localStorage.setItem('bzd_cod', p.codigo);
          localStorage.setItem('bzd_eu', JSON.stringify({ nome: p.eu.nome, papel: p.eu.papel, perfil: p.eu.perfil, perm: p.perm }));
          localStorage.setItem('bzd_perm', JSON.stringify(p.perm));
        }
      }, [modo, p]);
      await page.goto(url);
      await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {});
      if (extra) { await extra(page); await page.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => {}); }
      await page.addStyleTag({ content: '*,*::before,*::after{animation:none!important;transition:none!important}' });
      await page.waitForTimeout(1200);
      R[nome + '-' + modo] = await page.evaluate(medir);
    });
  }
}

test.afterAll(() => {
  // pode sair: a regra valeu em pelo menos uma tela e em nenhuma tela precisou do !important
  const fica = new Set(), visto = new Set();
  for (const r of Object.values(R)) { r.fica.forEach((x) => fica.add(x)); r.visto.forEach((x) => visto.add(x)); }
  const pode = [...visto].filter((x) => !fica.has(x)).sort();
  fs.mkdirSync('test-results', { recursive: true });
  fs.writeFileSync('test-results/importante.json', JSON.stringify({ telas: Object.fromEntries(Object.entries(R).map(([k, v]) => [k, { total: v.total, candidatas: v.candidatas, fica: v.fica.length, voltas: v.voltas }])), pode, fica: [...fica].sort(), sem_uso: [...new Set(Object.values(R).flatMap((r) => r.sai))].filter((x) => !visto.has(x)).length }, null, 1));
});
