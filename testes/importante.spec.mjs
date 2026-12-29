// Medida dos !important (ferramenta da limpeza do tema, refeita em 29/12/2026): abre muitas telas ao mesmo tempo
// (noite e dia, celular e computador, com folhas e menus abertos) e, declaração por declaração, tira o !important
// em todas as telas juntas. Se o estilo calculado de algum elemento que a regra pega (e dos ::before/::after dele) muda
// em qualquer tela, o !important volta; senão fica de fora e a próxima declaração já é medida sem ele.
// Só sai o que apareceu em pelo menos uma tela. Fica sempre: regra de :hover/:focus/:active, de outros
// pseudo-elementos (::placeholder, ::-webkit-scrollbar…) e o que nenhuma tela mostra (pode valer numa tela não aberta).
// Resultado em testes/test-results/importante.json; ferramentas/tirar-importante.mjs aplica no código.
// Só roda com IMPORTANTE=1 (workflow "Medir !important" ou no computador). Depois, o "Comparar visual" confere as fotos.
import { test, devices } from '@playwright/test';
import fs from 'node:fs';
import { abrirParada } from './falso.mjs';
import { lerRegras } from './css-regras.mjs';

test.skip(!process.env.IMPORTANTE, 'só na medida dos !important');
test.setTimeout(60 * 60 * 1000);

const ARQS = ['tema.css', 'index-telas.css', 'index.css', 'agenda.css', 'agenda-resumo.css', 'agenda-ia.css', 'agenda-linha.css', 'show.css', 'listas.css', 'bilhete.css', 'inicio-bilhete.css', 'index-listas.css', 'tema-leitura.css', 'acoes.css', 'midia.css', 'confirmar.css'];
const ev = (js) => (p) => p.evaluate(js);
const show = (id) => ev(`abrirShow(${JSON.stringify(id)})`);
const TELAS = [
  ['inicio', 'admin', 'agenda/index.html'],
  ...['checklist', 'rider', 'input', 'output', 'bandejas'].map((t) => [t, 'admin', 'agenda/index.html', ev(`window.go&&go(${JSON.stringify(t)})`)]),
  ['agenda', 'admin', 'agenda/agenda.html'],
  ['show', 'admin', 'agenda/agenda.html', show('show-teste-1')],
  ['editar', 'admin', 'agenda/agenda.html', async (p) => { await show('show-teste-1')(p); await p.evaluate(() => editar('show-teste-1')); }],
  ['horarios', 'admin', 'agenda/agenda.html', async (p) => { await show('show-teste-2')(p); await p.evaluate(() => rsEd('show-teste-2', 'hor')); }],
  ['alerta', 'admin', 'agenda/agenda.html', async (p) => { await show('show-teste-1')(p); await p.evaluate(() => alAbrir('show-teste-1')); }],
  ['contatos-ev', 'admin', 'agenda/agenda.html', async (p) => { await show('show-teste-1')(p); await p.evaluate(() => ctEvPapel('show-teste-1')); }],
  ['status', 'admin', 'agenda/agenda.html', async (p) => { await show('show-teste-1')(p); await p.locator('#t-show .st[data-id]').first().click(); }],
  ['ia', 'admin', 'agenda/agenda.html#ia'],
  ['contatos', 'admin', 'agenda/agenda.html', async (p) => { await p.evaluate(() => aba('contatos')); await p.waitForTimeout(300); await p.evaluate(() => document.querySelectorAll('#lc details').forEach((d) => { d.open = true; })); }],
  ['casas', 'admin', 'agenda/agenda.html', async (p) => { await p.evaluate(() => aba('contatos')); await p.waitForTimeout(300); await p.locator('.bz-ctmodo button', { hasText: /casas/i }).first().click({ timeout: 2000 }).catch(() => {}); }],
  ['mais', 'admin', 'agenda/agenda.html#mais'],
  ['mais-shows', 'admin', 'agenda/agenda.html#shows', ev(`document.querySelectorAll('#t-shows details').forEach(d=>d.open=true)`)],
  ['mais-adm', 'admin', 'agenda/agenda.html#adm', ev(`document.querySelectorAll('#t-adm details').forEach(d=>d.open=true)`)],
  ['acoes', 'admin', 'agenda/acoes.html', ev(`document.querySelectorAll('details').forEach(d=>d.open=true)`)],
  ['midia', 'videomaker', 'agenda/midia.html'],
  ['banda-inicio', 'banda', 'agenda/index.html'],
  ['banda-agenda', 'banda', 'agenda/agenda.html'],
  ['banda-viagem', 'banda', 'agenda/agenda.html', show('show-teste-2')],
  ['banda-mais', 'banda', 'agenda/agenda.html#mais'],
  ['confirmar', null, 'agenda/confirmar.html?s=show-teste-1&t=teste'],
];
const LARGO = new Set(['inicio', 'agenda', 'show', 'mais', 'acoes', 'checklist', 'rider', 'contatos', 'editar', 'midia', 'confirmar']);

// ---- dentro da página ----
function prep(R) {
  const nz = (s) => s.replace(/\s+/g, '').replace(/["']/g, '').replace(/::/g, ':').toLowerCase();
  const M = {};
  for (const s of document.styleSheets) {
    let rs; try { rs = s.cssRules; } catch (e) { continue; }
    const arq = s.href ? new URL(s.href).pathname.split('/').pop() : ''; const fonte = R[arq]; if (!fonte) continue;
    const lista = []; const visita = (L) => { for (const r of L) { if (r.selectorText != null && r.style) lista.push(r); else if (r.cssRules && !/keyframes/i.test(r.constructor.name)) visita(r.cssRules); } }; visita(rs);
    let j = 0;
    for (const r of lista) { let k = j; while (k < fonte.length && k < j + 4 && nz(fonte[k].sel) !== nz(r.selectorText)) k++; if (k < fonte.length && nz(fonte[k].sel) === nz(r.selectorText)) { M[arq + '#' + k] = r; j = k + 1; } }
  }
  window.__M = M; window.__R = R; window.__fora = new Set();
  return Object.keys(M).length;
}
function medirDecl(chave) {
  const [arq, ri, di] = chave.split('#'); const r = window.__M[arq + '#' + ri]; if (!r) return { visto: false };
  const css = (tira) => window.__R[arq][ri].decls.map((d, i) => `${d.prop}: ${d.valor}${d.imp && !window.__fora.has(arq + '#' + ri + '#' + i) && i !== tira ? ' !important' : ''}`).join('; ');
  const limpo = r.selectorText.replace(/::?(before|after)\b/g, '');
  let els; try { els = [...document.querySelectorAll(limpo)]; } catch (e) { return { visto: false }; }
  if (!els.length) return { visto: false };
  const foto = () => els.map((e) => [getComputedStyle(e), getComputedStyle(e, '::before'), getComputedStyle(e, '::after')].map((c) => { let o = ''; for (let i = 0; i < c.length; i++) o += c[i] + ':' + c.getPropertyValue(c[i]) + ';'; return o; }).join('|'));
  const a = foto();
  r.style.cssText = css(+di);
  const b = foto();
  const muda = a.some((x, i) => x !== b[i]);
  if (muda) r.style.cssText = css(-1);
  // por quê: o elemento que mudou tem style="" escrito no código (ou posto pelo script) com a mesma propriedade?
  const prop = window.__R[arq][ri].decls[+di].prop, base = prop.split('-')[0];
  const inline = muda && els.some((e, i) => a[i] !== b[i] && e.style && [...e.style].some((q) => q === prop || q.startsWith(base + '-') || q === base));
  return { visto: true, muda, inline };
}
function confirmar([chave, sai]) {
  const [arq, ri] = chave.split('#'); if (sai) window.__fora.add(chave); const r = window.__M[arq + '#' + ri]; if (!r) return;
  r.style.cssText = window.__R[arq][ri].decls.map((d, i) => `${d.prop}: ${d.valor}${d.imp && !window.__fora.has(arq + '#' + ri + '#' + i) ? ' !important' : ''}`).join('; ');
}

test('medir os !important em todas as telas juntas', async ({ browser }) => {
  const R = {}, cands = [];
  for (const a of ARQS) {
    const f = '../agenda/' + a; if (!fs.existsSync(f)) continue;
    R[a] = lerRegras(fs.readFileSync(f, 'utf8')).map((r) => ({ sel: r.sel, cond: r.cond, decls: r.decls.map((d) => ({ prop: d.prop, valor: d.valor, imp: d.imp })) }));
    R[a].forEach((r, ri) => r.decls.forEach((d, di) => {
      if (!d.imp) return;
      const ativo = /:(hover|focus|focus-visible|focus-within|active|checked|target)\b/.test(r.sel), outroPseudo = /::?(placeholder|marker|selection|backdrop|-webkit-[a-z-]+|-moz-[a-z-]+|file-selector-button|first-line|first-letter)\b/i.test(r.sel);
      cands.push({ chave: a + '#' + ri + '#' + di, fixo: ativo || outroPseudo, sel: r.sel, cond: r.cond, prop: d.prop });
    }));
  }
  const base = { locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', baseURL: 'http://localhost:4173/bzd/', serviceWorkers: 'block' };
  const paginas = [];
  for (const modo of ['noite', 'dia']) for (const [nome, perfil, url, extra] of TELAS) for (const largo of [false, true]) {
    if (largo && (!LARGO.has(nome) || modo === 'dia')) continue;
    const ctx = await browser.newContext(largo ? { ...base, viewport: { width: 1280, height: 900 } } : { ...devices['Pixel 7'], ...base });
    const page = await ctx.newPage();
    try { await abrirParada(page, { modo, perfil, url, extra }); await page.waitForTimeout(800); const n = await page.evaluate(prep, R); paginas.push({ nome: nome + '-' + modo + (largo ? '-largo' : ''), page, n }); }
    catch (e) { console.log('não abriu', nome, modo, largo, String(e).slice(0, 160)); await ctx.close(); }
  }
  console.log('telas abertas:', paginas.length);
  const sai = [], fica = [], semTela = [];
  const so = process.env.SO ? new Set(JSON.parse(fs.readFileSync(process.env.SO, 'utf8'))) : null;
  for (const c of cands) {
    if (so && !so.has(c.chave)) continue;
    if (c.fixo) { fica.push({ ...c, por: 'pseudo' }); continue; }
    const res = await Promise.all(paginas.map((p) => p.page.evaluate(medirDecl, c.chave)));
    const visto = res.some((x) => x.visto), muda = res.map((x, i) => x.muda ? paginas[i].nome : null).filter(Boolean);
    const ok = visto && !muda.length;
    await Promise.all(paginas.map((p) => p.page.evaluate(confirmar, [c.chave, ok])));
    if (ok) sai.push(c); else if (!visto) semTela.push(c); else fica.push({ ...c, por: muda.slice(0, 4), inline: res.some((x) => x.inline) });
  }
  fs.mkdirSync('test-results', { recursive: true });
  fs.writeFileSync('test-results/importante.json', JSON.stringify({ telas: paginas.map((p) => [p.nome, p.n]), total: cands.length, sai: sai.map((c) => c.chave), fica, semTela }, null, 1));
  console.log(`total ${cands.length} · sai ${sai.length} · fica ${fica.length} · sem tela ${semTela.length}`);
});
