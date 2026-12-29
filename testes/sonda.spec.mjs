import { test } from '@playwright/test';
import { preparar } from './preparar.mjs';
for (const v of ['normal', 'sem-js', 'sem-resposta', 'sem-render']) test('sonda ' + v, async ({ page }) => {
  let vivo = 'ok';
  await preparar(page, 'admin');
  if (v === 'sem-js') await page.route('**/agenda-pessoal.js*', (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: '' }));
  if (v === 'sem-resposta') await page.route('**/functions/v1/bzd*', async (r) => { const b = JSON.parse(r.request().postData() || '{}'); if (b.acao === 'minha_agenda') return r.abort(); return r.fallback(); });
  if (v === 'sem-render') await page.addInitScript(() => { const iv = setInterval(() => { if (window.pesDias) { const f = window.pesDias; window.pesDias = (h) => []; clearInterval(iv); } }, 1); });
  page.on('crash', () => { vivo = 'CRASH'; });
  await page.goto('agenda/agenda.html?show=show-teste-1');
  await page.waitForTimeout(5000);
  const r = await Promise.race([page.evaluate(() => 'eval ok ' + history.length).catch((e) => 'erro'), new Promise((s) => setTimeout(() => s('TRAVOU'), 4000))]);
  console.log('SONDA', v, vivo, r);
});
