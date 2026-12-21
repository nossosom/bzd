// Medida dos !important (ferramenta da limpeza do tema): abre as telas principais nos modos noite e dia e, em cada uma,
// tira o !important de todas as regras (regra inteira) dos arquivos .css de uma vez e compara o estilo calculado de todos os elementos
// (e dos ::before/::after) com o de antes. O que muda volta a ser !important, até não mudar mais nada.
// O que sobra em todas as telas pode perder o !important sem mudar o visual destas telas; regra de :hover, :focus e
// :active fica de fora (o teste não passa o dedo). Resultado em testes/test-results/importante.json.
// Só roda com IMPORTANTE=1 (workflow "Medir !important"). Depois de tirar, o "Comparar visual" confere as fotos.
import { test } from '@playwright/test';
import fs from 'node:fs';
import { abrirParada } from './falso.mjs';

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

// roda dentro da página: devolve as regras com !important que podem ficar sem ele sem mudar nada nesta tela.
// Trabalha por regra inteira (cssText), para não quebrar atalhos com var() como "font: … var(--fCond)".
function medir() {
  const LAYOUT = /^(width|height|inline-size|block-size|top|right|bottom|left|inset-[a-z-]+|transform-origin|perspective-origin|grid-template-(rows|columns))$/;
  const regras = [];
  const visitar = (lista, arq, cond) => { for (const r of lista) { if (r.cssRules && !r.selectorText) visitar(r.cssRules, arq, (cond ? cond + ' | ' : '') + (r.conditionText || r.media && r.media.mediaText || '')); else if (r.selectorText && r.style && /!\s*important/.test(r.style.cssText)) regras.push({ r, arq, cond: cond || '', orig: r.style.cssText, props: [...r.style] }); } };
  for (const s of document.styleSheets) { let rs; try { rs = s.cssRules; } catch (e) { continue; } const h = s.href ? new URL(s.href).pathname.split('/').pop() : ''; if (/\.css$/.test(h)) visitar(rs, h, ''); }
  const ativo = (x) => /:(hover|focus|focus-visible|focus-within|active)\b/.test(x.r.selectorText);
  const cand = regras.filter((x) => !ativo(x));
  const els = [...document.querySelectorAll('body, body *')];
  const foto = () => els.map((e) => [getComputedStyle(e), getComputedStyle(e, '::before'), getComputedStyle(e, '::after')].map((c) => { const o = {}; for (const p of c) o[p] = c.getPropertyValue(p); return o; }));
  const antes = foto();
  const sem = (x) => { x.r.style.cssText = x.orig.replace(/\s*!\s*important/g, ''); };
  const com = (x) => { x.r.style.cssText = x.orig; };
  cand.forEach(sem);
  const limpo = (sel) => sel.replace(/::?(before|after|placeholder|marker|selection|backdrop|-webkit-[a-z-]+)\b(\([^)]*\))?/g, '');
  const casa = (sel, e) => { try { return !!e.closest(limpo(sel)); } catch (_) { return true; } };
  const cobre = (p, q) => p === q || q.startsWith(p + '-') || p.startsWith(q + '-') || (/^(font|line-height)/.test(p) && /^(font|line-height)/.test(q)) || p.startsWith('--') || q.startsWith('--') || p === 'zoom' || (p === 'color' && /-color$/.test(q)) || (/^(display|position|float|content)$/.test(p) && LAYOUT.test(q));
  const fora = new Set();
  let sobra = [];
  let voltas = 0;
  for (; voltas < 15; voltas++) {
    const depois = foto(), dif = [];
    depois.forEach((tr, i) => tr.forEach((o, k) => { for (const p in o) if (o[p] !== antes[i][k][p]) dif.push([els[i], p]); }));
    // largura, altura e posição calculadas mudam em cadeia (o vizinho cresce): só contam no elemento cuja regra declara a medida
    const proprio = (e, q) => cand.some((x) => x.props.some((p) => cobre(p, q)) && (() => { try { return e.matches(limpo(x.r.selectorText)); } catch (_) { return true; } })());
    for (let n = dif.length - 1; n >= 0; n--) if (LAYOUT.test(dif[n][1]) && !proprio(dif[n][0], dif[n][1])) dif.splice(n, 1);
    if (!dif.length) break;
    let volta = 0;
    for (const x of cand) {
      if (fora.has(x)) continue;
      if (dif.some(([e, q]) => x.props.some((p) => cobre(p, q)) && casa(x.r.selectorText, e))) { com(x); fora.add(x); volta++; }
    }
    if (!volta) {
      // sem dono pelo seletor (herança por variável, zoom, medida em cadeia): volta toda regra que mexe numa dessas propriedades
      sobra = dif.slice(0, 12).map(([e, q]) => (e.tagName + (e.id ? '#' + e.id : '') + (e.className && typeof e.className === 'string' ? '.' + e.className.trim().split(/\s+/).slice(0, 2).join('.') : '')) + ' ' + q);
      const qs = new Set(dif.map((d) => d[1]));
      for (const x of cand) if (!fora.has(x) && x.props.some((p) => [...qs].some((q) => cobre(p, q)))) { com(x); fora.add(x); volta++; }
      if (!volta) { voltas = 99; break; }
    }
  }
  cand.forEach(com);
  const k = (x) => x.arq + '\t' + x.cond + '\t' + x.r.selectorText;
  const visto = cand.filter((x) => els.some((e) => { try { return e.matches(limpo(x.r.selectorText)); } catch (_) { return false; } })).map(k);
  return { total: regras.length, candidatas: cand.length, voltas, sobra, sai: cand.filter((x) => !fora.has(x)).map(k), fica: [...fora].map(k).concat(regras.filter(ativo).map(k)), visto };
}

for (const modo of ['noite', 'dia']) {
  for (const [nome, perfil, url, extra] of TELAS) {
    test(`${nome} (${modo})`, async ({ page }) => {
      await abrirParada(page, { modo, perfil, url, extra });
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
  fs.writeFileSync('test-results/importante.json', JSON.stringify({ telas: Object.fromEntries(Object.entries(R).map(([k, v]) => [k, { total: v.total, candidatas: v.candidatas, fica: v.fica.length, voltas: v.voltas, sobra: v.sobra }])), pode, fica: [...fica].sort(), sem_uso: [...new Set(Object.values(R).flatMap((r) => r.sai))].filter((x) => !visto.has(x)).length }, null, 1));
});
