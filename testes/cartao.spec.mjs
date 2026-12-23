// Cartão de embarque: "Mandar meu cartão" na Viagem e em "Com você", e o Compartilhar > BZD (o que é cartão e o que vai para a IA).
// Servidor falso (falso.mjs), dados inventados. Roda no GitHub antes de publicar.
import { test, expect } from '@playwright/test';
import { VIAGEM, VOO_TESTE } from './falso.mjs';
import { preparar, calma, conferirFim } from './preparar.mjs';

test.afterAll(conferirFim);

test('Mandar meu cartão: quem viaja manda o próprio cartão na Viagem do show e em "Com você"', async ({ page }) => {
  VIAGEM.voos = [{ ...VOO_TESTE }]; VIAGEM.mandados.length = 0; VIAGEM.meus.length = 0;
  try {
    const erros = await preparar(page, 'banda');
    await page.goto('agenda/agenda.html');
    await page.waitForFunction(() => typeof SHOWS !== 'undefined' && SHOWS.length > 0);
    await page.evaluate(() => window.abrirShow('show-teste-2'));
    await calma(page);
    const linha = page.locator('.rsViaV .bzCm[data-cm="v7"]');
    await expect(linha).toContainText('Mandar meu cartão');
    expect(await page.locator('[data-vlan]').count(), 'perfil só de leitura não ganha o Lançar').toBe(0);
    const [fc] = await Promise.all([page.waitForEvent('filechooser'), linha.click()]);
    await fc.setFiles({ name: 'cartao.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgo=', 'base64') });
    await expect(page.locator('.rsViaV .bzCm.ok')).toContainText('G31234');
    await expect(page.locator('.rsViaV .bzVo-cart')).toContainText('Seu cartão de embarque');
    expect(VIAGEM.mandados).toEqual([{ quem: 2, voo_id: 7, show_id: null, mime: 'image/png', b64: true }]);
    // "Com você": voo de avião daqui a 1 dia, ainda sem cartão
    VIAGEM.meus.length = 0; VIAGEM.voos[0].data = new Date(Date.now() - 3 * 36e5 + 864e5).toISOString().slice(0, 10);
    await page.goto('agenda/index.html');
    await calma(page);
    await expect(page.locator('#hmPendL .bzCmRow .bzCm')).toContainText('Mandar meu cartão');
    expect(erros, erros.join('\n')).toEqual([]);
  } finally { VIAGEM.voos = []; VIAGEM.mandados.length = 0; VIAGEM.meus.length = 0; }
});

// Compartilhar > BZD: põe o arquivo onde o sw.js guarda o que veio de outro app e abre a agenda como o Android abre
async function compartilharArq(page, k, tipo, txt) {
  await page.evaluate(async ([k, tipo, txt]) => { const c = await caches.open('bzd-share'); await c.put(k, new Response(new Blob([txt], { type: tipo }))); }, [k, tipo, txt]);
  await page.goto('agenda/agenda.html?shared=1');
}

test('Compartilhar > BZD, quem não usa a IA: o arquivo vai como cartão e só para quem mandou', async ({ page }) => {
  VIAGEM.mandados.length = 0; VIAGEM.meus.length = 0;
  const compartilhar = (k, tipo, txt) => compartilharArq(page, k, tipo, txt);
  try {
    const erros = await preparar(page, 'banda');
    await page.goto('agenda/agenda.html');
    await page.waitForFunction(() => typeof SHOWS !== 'undefined' && SHOWS.length > 0);
    // PDF do e-mail da companhia: um show só perto do voo, grava direto
    await compartilhar('pdf0', 'application/pdf', '%PDF-1.4 cartao inventado');
    await expect(page.locator('.bzVF h2')).toHaveText('Pronto');
    await expect(page.locator('.bzVF')).toContainText('G31234');
    expect(VIAGEM.mandados).toEqual([{ quem: 2, voo_id: null, show_id: null, mime: 'application/pdf', b64: true }]);
    await page.locator('.bzVF [data-cmf=""]').click();
    await expect(page.locator('.bzVF')).toHaveCount(0);
    // print do app da companhia com dois shows perto: a pessoa escolhe o show
    VIAGEM.escolher = true; VIAGEM.mandados.length = 0;
    await compartilhar('img0', 'image/png', 'png inventado');
    await expect(page.locator('.bzVF h2')).toHaveText('Qual show é este voo?');
    await page.locator('.bzVF [data-cmsh="show-teste-2"]').click();
    await expect(page.locator('.bzVF h2')).toHaveText('Pronto');
    expect(VIAGEM.mandados).toEqual([{ quem: 2, voo_id: null, show_id: 'show-teste-2', mime: 'image/png', b64: true }]);
    await page.locator('.bzVF [data-cmf="show-teste-2"]').click();
    await expect(page.locator('#t-show')).toBeVisible();
    // cartão de outra pessoa: não grava e explica
    VIAGEM.escolher = false; VIAGEM.recusa = 'outra_pessoa'; VIAGEM.mandados.length = 0;
    await compartilhar('pdf0', 'application/pdf', '%PDF-1.4 outro');
    await expect(page.locator('.bzVF h2')).toHaveText('Não salvei o cartão');
    await expect(page.locator('.bzVF')).toContainText('outra pessoa');
    expect(VIAGEM.mandados).toEqual([]);
    expect(erros, erros.join('\n')).toEqual([]);
  } finally { VIAGEM.escolher = false; VIAGEM.recusa = ''; VIAGEM.mandados.length = 0; VIAGEM.meus.length = 0; }
});

test('Compartilhar > BZD, quem usa a IA: arquivo qualquer vai para a IA; só o que tem o código do cartão de embarque vira cartão', async ({ page }) => {
  VIAGEM.mandados.length = 0; VIAGEM.meus.length = 0;
  // código de barras do cartão no padrão das companhias (BCBP), inventado
  const CARTAO = 'M1' + 'TESTE/PESSOA ADMIN'.padEnd(20) + 'E' + 'ABC123 ' + 'BSBGYN' + 'G3 01234' + '352' + 'Y012C0001 100';
  try {
    const erros = await preparar(page, 'admin');
    // o leitor de código do Android e o pdf.js de mentira: o teste diz qual código o arquivo tem
    await page.addInitScript(() => {
      window.BarcodeDetector = class { async detect() { const c = localStorage.getItem('teste_codigo'); return c ? [{ rawValue: c }] : []; } };
      const pg = { getViewport: () => ({ width: 10, height: 10 }), render: () => ({ promise: Promise.resolve() }) };
      window.bzPdfJs = { getDocument: () => ({ promise: Promise.resolve({ numPages: 1, getPage: async () => pg }) }) };
      // print de verdade (1x1), para o leitor de imagem do navegador abrir
      window.PNG1 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
    });
    await page.goto('agenda/agenda.html');
    await page.waitForFunction(() => typeof SHOWS !== 'undefined' && SHOWS.length > 0);
    const codigo = (c) => page.evaluate((c) => localStorage.setItem('teste_codigo', c), c);
    const foto = async () => { await page.evaluate(async () => { const b = await (await fetch('data:image/png;base64,' + window.PNG1)).blob(); await (await caches.open('bzd-share')).put('img0', new Response(b)); }); await page.goto('agenda/agenda.html?shared=1'); };
    // 1. PDF qualquer (rider, contrato): entra na IA, sem folhinha de cartão
    await codigo('');
    await compartilharArq(page, 'pdf0', 'application/pdf', '%PDF-1.4 rider inventado');
    await expect(page.locator('#iaAnx')).toContainText('documento 1.pdf');
    await expect(page.locator('.bzVF')).toHaveCount(0);
    // 2. print com QR que não é de cartão de embarque: IA também
    await codigo('https://exemplo.invalid/ingresso');
    await foto();
    await expect(page.locator('#iaAnx')).toContainText('imagem 1');
    await expect(page.locator('.bzVF')).toHaveCount(0);
    expect(VIAGEM.mandados).toEqual([]);
    // 3. cartão de verdade no PDF do e-mail: grava no próprio usuário, sem passar pela IA
    await codigo(CARTAO);
    await compartilharArq(page, 'pdf0', 'application/pdf', '%PDF-1.4 cartao inventado');
    await expect(page.locator('.bzVF h2')).toHaveText('Pronto');
    expect(VIAGEM.mandados).toEqual([{ quem: 1, voo_id: null, show_id: null, mime: 'application/pdf', b64: true }]);
    await page.locator('.bzVF [data-cmf=""]').click();
    // 4. print do cartão no app da companhia
    VIAGEM.mandados.length = 0;
    await foto();
    await expect(page.locator('.bzVF h2')).toHaveText('Pronto');
    expect(VIAGEM.mandados).toEqual([{ quem: 1, voo_id: null, show_id: null, mime: 'image/png', b64: true }]);
    expect(erros, erros.join('\n')).toEqual([]);
  } finally { VIAGEM.mandados.length = 0; VIAGEM.meus.length = 0; }
});
