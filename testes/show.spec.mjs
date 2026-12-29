// Show aberto em bilhete + lista (29/12/2026, pedido do Artur: levar o bilhete do Início para o resto do app).
// Topo: o mesmo bilhete amarelo do Início; embaixo uma lista só, sem caixa dentro de caixa.
import { test, expect } from '@playwright/test';
import { preparar, calma, conferirFim } from './preparar.mjs';

test.afterAll(conferirFim);

test('Show no celular: bilhete no topo, uma lista só sem caixas, tela única que rola inteira', async ({ page }) => {
  const erros = await preparar(page, 'admin');
  await page.goto('agenda/agenda.html');
  await calma(page);
  await page.evaluate(() => window.abrirShow('show-teste-1'));
  await calma(page);
  // topo: o mesmo bilhete do Início, com os três selos de sempre, cabendo na primeira tela do celular
  await expect(page.locator('#t-show .shBil .bil .nm')).toHaveText('Show de Teste Um');
  await expect(page.locator('#t-show .shBil .b3 .b3i')).toHaveCount(3);
  const topo = await page.evaluate(() => { const t = document.querySelector('#t-show .shTop').getBoundingClientRect(); return t.height; });
  expect(topo, 'bilhete do show (nome, data, horário, endereço e equipamentos) cabe na primeira tela').toBeLessThanOrEqual(560);
  // uma lista só: nenhuma caixa (card) dentro da lista do show
  expect(await page.locator('#shInfo .card').count(), 'sem caixa dentro de caixa').toBe(0);
  expect(await page.locator('#t-show .shBar, #t-show .shTabs').count(), 'sem abas').toBe(0);
  // equipamentos confirmados aparecem logo, sem tocar em nada: nos selos do bilhete, todos (sem "+N")
  await expect(page.locator('#t-show .shBil .bilX')).toContainText('Monitores');
  await expect(page.locator('#shInfo')).toContainText('Informações técnicas');
  await page.evaluate(() => scrollTo(0, 900));
  await page.waitForTimeout(200);
  const sumiu = await page.evaluate(() => document.querySelector('#t-show .shTop').getBoundingClientRect().bottom <= document.querySelector('header').getBoundingClientRect().bottom + 1);
  expect(sumiu, 'nome, data e endereço rolam junto com a página').toBe(true);
  expect(erros, erros.join('\n')).toEqual([]);
});
