// Ordem da tela Agenda (23/12): "tira as ações lá de cima, bota lá para baixo" e os shows que já passaram numa linha só,
// "Shows anteriores", no fim da lista (ele disse "Troca"). Ordem: próximos shows, Shows anteriores, faixa de ações.
import { test, expect } from '@playwright/test';
import { abrirParada, PESSOAL, VIAGEM, VOO_TESTE } from './falso.mjs';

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
  await expect(mes.locator(':scope > summary .mq')).toHaveText(/^\d+ confirmados?( · \d+ feitos?)?( · faltam? \d+)?$/);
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

// 28/12: "B, linha do tempo" (escolhida entre 3 prévias): um dia por linha com a data uma vez só, viagem marcada no trilho,
// dias seguidos de recesso numa linha só e nada de selos de bateria/multicabo/mesa no que não é show
test('Agenda em linha do tempo: dia, viagem, recesso numa linha e sem selos fora de show', async ({ page }) => {
  const erros = [];
  page.on('pageerror', (e) => erros.push(String(e && e.stack || e).split('\n')[0]));
  await abrirParada(page, { perfil: 'admin', url: 'agenda/agenda.html' });
  await page.evaluate(() => {
    const d = (n) => new Date(Date.now() - 3 * 36e5 + n * 864e5).toISOString().slice(0, 10);
    const sh = (id, n, titulo, status) => ({ id, data: d(n), titulo, local: titulo.split(' – ').pop(), status, equip: {}, info: '' });
    SHOWS.push(sh('v1', 20, 'Festa Um – Salvador/BA', 'CONFIRMADO'), sh('v2', 21, 'Festa Dois – Recife/PE', 'ON'), sh('v3', 21, 'Festa Três – Recife/PE', 'CONFIRMADO'),
      sh('r0', 30, 'Recesso – Brasília/DF', 'OUTROS'), sh('r1', 31, 'Recesso – Brasília/DF', 'OUTROS'), sh('r2', 32, 'Recesso – Brasília/DF', 'OUTROS'));
    render();
  });
  await expect(page.locator('.tlDia:has(#c-v2) .card.sh')).toHaveCount(2);
  await expect(page.locator('.tlV').first()).toContainText('Salvador/BA → Recife/PE');
  await expect(page.locator('.tlDia:has(#c-v1)')).toHaveClass(/via/);
  await expect(page.locator('#t-agenda .card.sh', { hasText: 'Recesso' })).toHaveCount(1);
  await expect(page.locator('#c-r0 .lin')).toContainText('3 dias');
  await expect(page.locator('#c-r0 .b3i')).toHaveCount(0);
  await expect(page.locator('#c-v1 .b3i')).toHaveCount(3);
  await expect(page.locator('#c-show-teste-1 .tlP')).toHaveText(/^Próximo show · (amanhã|em \d+ dias)$/);
  expect(erros, erros.join('\n')).toEqual([]);
});

// Agenda pessoal (29/12): cada pessoa liga a própria agenda do Google e vê os compromissos no meio dos shows, só ela
test('Agenda pessoal: conectar, aparece no próprio trilho sem selos, desligar some', async ({ page }) => {
  const erros = [];
  page.on('pageerror', (e) => erros.push(String(e && e.stack || e).split('\n')[0]));
  PESSOAL.clear();
  // o voo G31234 já está em Voos do app: o mesmo voo na agenda pessoal some (30/12, "Esconde")
  VIAGEM.voos = [VOO_TESTE];
  try {
    await abrirParada(page, { perfil: 'banda', url: 'agenda/agenda.html' });
    const linha = page.locator('#t-agenda .pesL');
    await expect(linha).toContainText('Conectar minha agenda do Google');
    await expect(page.locator('#t-agenda .tlPes')).toHaveCount(0);
    await linha.click();
    await page.fill('#pesUrl', 'https://outro.site.invalid/x.ics');
    await page.click('#pesBox .btn:not(.sec)');
    await expect(page.locator('#pesMsg')).toContainText('não serve');
    await page.fill('#pesUrl', 'https://calendar.google.com/calendar/ical/pessoa%40exemplo.invalid/private-inventado/basic.ics');
    await page.click('#pesBox .btn:not(.sec)');
    await expect(page.locator('#t-agenda .tlPes')).toHaveCount(2);
    await expect(page.locator('#t-agenda')).not.toContainText('G3 1234');
    await expect(page.locator('#t-agenda .tlPes').first()).toContainText('14h–15h');
    await expect(page.locator('#t-agenda .tlPes').first()).toContainText('Dentista inventado');
    // no mesmo dia do show, o compromisso vem depois do show e o ponto do dia continua o do show
    const dia = page.locator('.tlDia', { has: page.locator('.tlPes', { hasText: 'Dentista inventado' }) });
    await expect(dia.locator('.card.sh')).toHaveCount(1);
    await expect(dia.locator('.tlN')).toHaveCount(1);
    // duas linhas no tempo (30/12): com a agenda ligada, cada dia tem o segundo trilho, e o dia só pessoal fica sem ponto da banda
    await expect(page.locator('html')).toHaveClass(/com-pes/);
    await expect(dia.locator('.tlR2')).toBeVisible();
    await expect(page.locator('.tlDia', { has: page.locator('.tlPes', { hasText: 'Aniversário' }) }).locator('.tlN')).toHaveCount(0);
    await expect(linha).toContainText('Sua agenda pessoal');
    // a cópia do aparelho é de quem ligou: outra pessoa entrando no mesmo aparelho não vê
    const outro = await page.evaluate(() => { const x = JSON.parse(localStorage.getItem('bzd_pes')); EU = { ...EU, id: 999 }; render(); return x.dono; });
    expect(outro).toBe(2);
    await expect(page.locator('#t-agenda .tlPes')).toHaveCount(0);
    await page.evaluate(() => { EU = { ...EU, id: 2 }; render(); });
    await linha.click();
    await page.click('#pesBox button:has-text("Desligar")');
    await expect(page.locator('#t-agenda .tlPes')).toHaveCount(0);
    await expect(linha).toContainText('Conectar minha agenda do Google');
    await expect(page.locator('html')).not.toHaveClass(/com-pes/);
    await expect(page.locator('.tlR2').first()).toBeHidden();
    expect(erros, erros.join('\n')).toEqual([]);
  } finally { PESSOAL.clear(); VIAGEM.voos = []; }
});
