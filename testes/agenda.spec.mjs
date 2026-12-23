// Ordem da tela Agenda. 23/12: "tira as ações lá de cima, bota lá para baixo" e os meses que já passaram "pode ficar em cima".
import { test, expect } from '@playwright/test';
import { abrirParada } from './falso.mjs';

test('Agenda: faixa de ações depois dos próximos shows, meses passados no topo', async ({ page }) => {
  const erros = [];
  page.on('pageerror', (e) => erros.push(String(e && e.stack || e).split('\n')[0]));
  await abrirParada(page, { perfil: 'admin', url: 'agenda/agenda.html' });
  await expect(page.locator('#agAvisos #bzAvisos')).toHaveCount(1);
  const ordem = () => page.evaluate(() => {
    const y = (el) => (el ? el.getBoundingClientRect().top + scrollY : null);
    const cards = [...document.querySelectorAll('#t-agenda .card.sh[id^="c-"]')];
    return { faixa: y(document.getElementById('bzAvisos')), ultimo: y(cards[cards.length - 1]), passados: y(document.getElementById('agPas')) };
  });
  let o = await ordem();
  expect(o.faixa).toBeGreaterThan(o.ultimo);
  expect(o.passados).toBeLessThan(o.ultimo);
  // a lista é desenhada de novo (nova carga): a faixa continua embaixo, uma só
  await page.evaluate(() => render());
  await expect(page.locator('#bzAvisos')).toHaveCount(1);
  await expect(page.locator('#agAvisos #bzAvisos')).toHaveCount(1);
  o = await ordem();
  expect(o.faixa).toBeGreaterThan(o.ultimo);
  expect(erros, erros.join('\n')).toEqual([]);
});
