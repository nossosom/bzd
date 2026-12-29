import { test } from '@playwright/test';
import { preparar } from './preparar.mjs';
test('sonda', async ({ page }) => {
  const n = {}; let nav = 0;
  page.on('request', (r) => { let a = r.url().replace(/\?.*/, '').split('/').pop(); try { const b = JSON.parse(r.postData() || '{}'); if (b.acao) a += ':' + b.acao; } catch (e) {} n[a] = (n[a] || 0) + 1; });
  page.on('framenavigated', () => nav++);
  page.on('console', (m) => { if (/SONDA/.test(m.text())) console.log(m.text()); });
  await preparar(page, 'admin');
  await page.goto('agenda/agenda.html?show=show-teste-1');
  await page.waitForTimeout(6000);
  console.log('NAV', nav, 'URL', page.url());
  console.log('REQ', JSON.stringify(Object.entries(n).sort((a, b) => b[1] - a[1]).slice(0, 12)));
  console.log('HIST', await page.evaluate(() => history.length + ' ' + JSON.stringify(history.state)).catch((e) => 'erro ' + e));
});
