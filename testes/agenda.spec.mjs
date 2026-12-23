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
    const cards = [...document.querySelectorAll('#t-agenda > details.mesF .card.sh[id^="c-"]')];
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

// 23/12: "quando eu clico em dezembro, ele recolha toda a agenda de dezembro e deixa o resumo";
// ao lado do mês: "X confirmados · Y feitos · faltam Z", sempre à vista; o aparelho lembra o mês fechado
test('Agenda: mês abre e fecha com um toque no nome, resumo ao lado e fechado fica guardado', async ({ page }) => {
  await abrirParada(page, { perfil: 'admin', url: 'agenda/agenda.html' });
  const mes = page.locator('#t-agenda > details.mesF').first();
  await expect(mes).toHaveAttribute('open', '');
  await expect(mes.locator(':scope > summary .mq')).toHaveText(/^\d+ confirmados?( · \d+ feitos?)?( · faltam \d+)?$/);
  const card = mes.locator('.card.sh').first();
  await expect(card).toBeVisible();
  await mes.locator(':scope > summary').click();
  await expect(mes).not.toHaveAttribute('open', '');
  await expect(card).toBeHidden();
  await expect(mes.locator(':scope > summary .mq')).toBeVisible();
  // nova carga da lista e nova visita: continua fechado
  await page.evaluate(() => render());
  await expect(page.locator('#t-agenda > details.mesF').first()).not.toHaveAttribute('open', '');
  await page.reload();
  await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {});
  await expect(page.locator('#t-agenda > details.mesF').first()).not.toHaveAttribute('open', '');
  await page.locator('#t-agenda > details.mesF > summary').first().click();
  await expect(page.locator('#t-agenda > details.mesF').first()).toHaveAttribute('open', '');
  // dentro de Shows anteriores, cada mês também tem o resumo e abre e fecha
  await expect(page.locator('#agPas details.mesFp > summary .mq').first()).toHaveText(/confirmad/);
});
