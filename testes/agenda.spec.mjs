// Ordem da tela Agenda (23/12): "tira as ações lá de cima, bota lá para baixo" e os shows que já passaram numa linha só,
// "Shows anteriores", no fim da lista (ele disse "Troca"). Ordem: próximos shows, Shows anteriores, faixa de ações.
import { test, expect } from '@playwright/test';
import { abrirParada } from './falso.mjs';

test('Agenda: próximos shows no topo, depois Shows anteriores (uma linha) e a faixa de ações', async ({ page }) => {
  const erros = [];
  page.on('pageerror', (e) => erros.push(String(e && e.stack || e).split('\n')[0]));
  await abrirParada(page, { perfil: 'admin', url: 'agenda/agenda.html' });
  await expect(page.locator('#agAvisos #bzAvisos')).toHaveCount(1);
  const ordem = () => page.evaluate(() => {
    const y = (el) => (el ? el.getBoundingClientRect().top + scrollY : null);
    const cards = [...document.querySelectorAll('#t-agenda > .card.sh[id^="c-"]')];
    return { faixa: y(document.getElementById('bzAvisos')), ultimo: y(cards[cards.length - 1]), passados: y(document.getElementById('agPas')) };
  });
  let o = await ordem();
  expect(o.passados).toBeGreaterThan(o.ultimo);
  expect(o.faixa).toBeGreaterThan(o.passados);
  // uma linha só, fechada, com o show que passou dentro; nada de mês passado no topo
  await expect(page.locator('#t-agenda details.mesP')).toHaveCount(1);
  await expect(page.locator('#agPas > summary')).toContainText('Shows anteriores');
  await expect(page.locator('#agPas')).not.toHaveAttribute('open', '');
  await expect(page.locator('#agPas .card.sh')).toHaveCount(1);
  await expect(page.locator('#agPas .card.sh')).toContainText('Show que Passou');
  // a lista é desenhada de novo (nova carga): a faixa continua embaixo, uma só
  await page.evaluate(() => render());
  await expect(page.locator('#bzAvisos')).toHaveCount(1);
  await expect(page.locator('#agAvisos #bzAvisos')).toHaveCount(1);
  o = await ordem();
  expect(o.faixa).toBeGreaterThan(o.ultimo);
  expect(erros, erros.join('\n')).toEqual([]);
});

// 23/12: "Esse mapa de distância dos shows pode sair lá da agenda": fica em Mais > Shows
test('Mapa e distâncias: fora da Agenda, em Mais > Shows, e volta para Shows', async ({ page }) => {
  await abrirParada(page, { perfil: 'admin', url: 'agenda/agenda.html' });
  await expect(page.locator('#t-agenda')).not.toContainText('Mapa e distâncias');
  await page.evaluate(() => aba('shows'));
  const linha = page.locator('#t-shows .mx-rt');
  await expect(linha).toBeVisible();
  await linha.click();
  await expect(page.locator('#t-rota')).toBeVisible();
  await page.locator('#t-rota .bk').click();
  await expect(page.locator('#t-shows')).toBeVisible();
});
