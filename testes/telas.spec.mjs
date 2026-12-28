// Abre cada tela do app como pessoas diferentes (admin, banda, videomaker), com um servidor falso,
// e falha se aparecer qualquer erro de JavaScript não tratado. Roda no GitHub antes de publicar.
import { test, expect } from '@playwright/test';
import { PERFIS, GRAVADOS, IA_APLICADO, IA_LEITURA, ERROS_TELA } from './falso.mjs';
import { preparar, calma, conferirFim } from './preparar.mjs';

test.afterAll(conferirFim);

test('entrar com o código leva ao Início', async ({ page }) => {
  const erros = await preparar(page, null);
  await page.goto('agenda/agenda.html');
  await expect(page.locator('#cod')).toBeVisible();
  await page.fill('#cod', PERFIS.admin.codigo);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await page.waitForURL(/\/agenda\/(index\.html)?(\?.*)?$/);
  await calma(page);
  expect(erros, erros.join('\n')).toEqual([]);
});

test('código errado mostra aviso e não entra', async ({ page }) => {
  const erros = await preparar(page, null);
  await page.goto('agenda/agenda.html');
  await page.fill('#cod', '0000');
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page.locator('#lmsg')).not.toBeEmpty();
  expect(erros, erros.join('\n')).toEqual([]);
});

for (const perfil of ['admin', 'banda']) {
  test(`Início (${perfil}): todas as telas abrem sem erro`, async ({ page }) => {
    const erros = await preparar(page, perfil);
    await page.goto('agenda/');
    await calma(page);
    const telas = await page.evaluate(() => [...document.querySelectorAll('[id^="v-"]')].map((e) => e.id.slice(2)));
    for (const t of telas) {
      await page.evaluate((t) => { try { window.go && window.go(t); } catch (e) { setTimeout(() => { throw e; }); } }, t);
      await calma(page);
    }
    expect(erros, erros.join('\n')).toEqual([]);
  });

  test(`Agenda (${perfil}): menu, show e abas abrem sem erro`, async ({ page }) => {
    const erros = await preparar(page, perfil);
    await page.goto('agenda/agenda.html');
    await expect(page.locator('#app')).toBeVisible();
    await calma(page);
    await expect(page.locator('#t-agenda')).toContainText('Show de Teste Um');
    for (const b of await page.locator('nav button[data-t]:visible').all()) { await b.click(); await calma(page); }
    await page.evaluate(() => window.abrirShow && window.abrirShow('show-teste-1'));
    await calma(page);
    await expect(page.locator('#t-show')).toContainText('Show de Teste Um');
    expect(erros, erros.join('\n')).toEqual([]);
  });

  test(`Ações (${perfil}): lista abre sem erro`, async ({ page }) => {
    const erros = await preparar(page, perfil);
    await page.goto('agenda/acoes.html');
    await calma(page);
    await expect(page.locator('body')).toContainText(perfil === 'admin' ? 'Confirmar hotel' : 'Ensaiar repertório');
    expect(erros, erros.join('\n')).toEqual([]);
  });
}

test('Agenda: card mostra os equipamentos confirmados do contratante', async ({ page }) => {
  const erros = await preparar(page, 'banda');
  await page.goto('agenda/agenda.html');
  await calma(page);
  const eq = page.locator('#c-show-teste-1 .eqs .ok');
  expect(await eq.count()).toBeGreaterThan(0);
  await expect(eq.first()).toContainText('✓');
  expect(erros, erros.join('\n')).toEqual([]);
});

test('Cards de show: Bateria, Multicabo e Mesa de som sempre, sem informação = não', async ({ page }) => {
  const erros = await preparar(page, 'banda');
  await page.goto('agenda/agenda.html');
  await calma(page);
  const tem = page.locator('#c-show-teste-1 .b3i');
  await expect(tem).toHaveCount(3);
  await expect(tem.nth(0)).toHaveText('✓Bateria');
  await expect(tem.nth(1)).toHaveText('✓Multicabo');
  await expect(tem.nth(2)).toContainText('Mesa de som Yamaha QL1');
  await expect(tem.nth(2)).toHaveAttribute('aria-label', 'Mesa de som: tem, Yamaha QL1');
  const nada = page.locator('#c-show-teste-2 .b3i');
  await expect(nada).toHaveCount(3);
  for (let i = 0; i < 3; i++) await expect(nada.nth(i)).not.toHaveClass(/sim/);
  await expect(nada.nth(0)).toHaveAttribute('aria-label', 'Bateria: não tem');
  // os três não se repetem na lista de baixo
  await expect(page.locator('#c-show-teste-1 .eqs .ok', { hasText: 'Multicabo' })).toHaveCount(0);
  // Início: próximo show e a lista de próximos shows
  await page.goto('agenda/index.html');
  await calma(page);
  await expect(page.locator('#proxShow .b3i')).toHaveCount(3);
  await expect(page.locator('#proxShow .b3i.sim')).toHaveCount(3);
  const lista = page.locator('#hmMais .hmSh .b3');
  expect(await lista.count()).toBeGreaterThan(0);
  expect(erros, erros.join('\n')).toEqual([]);
});

test('Show no celular: topo compacto, tela única que rola inteira, equipamentos à vista', async ({ page }) => {
  const erros = await preparar(page, 'admin');
  await page.goto('agenda/agenda.html');
  await calma(page);
  await page.evaluate(() => window.abrirShow('show-teste-1'));
  await calma(page);
  const topo = await page.evaluate(() => { const t = document.querySelector('#t-show .shTop').getBoundingClientRect(); return t.height; });
  expect(topo, 'topo do show (nome, data e endereço) cabe em pouco espaço').toBeLessThanOrEqual(200);
  expect(await page.locator('#t-show .shBar, #t-show .shTabs').count(), 'sem abas').toBe(0);
  // equipamentos confirmados aparecem logo, sem tocar em nada
  await expect(page.locator('#shInfo')).toContainText('Informações técnicas');
  await page.evaluate(() => scrollTo(0, 600));
  await page.waitForTimeout(200);
  const sumiu = await page.evaluate(() => document.querySelector('#t-show .shTop').getBoundingClientRect().bottom <= document.querySelector('header').getBoundingClientRect().bottom + 1);
  expect(sumiu, 'nome, data e endereço rolam junto com a página').toBe(true);
  expect(erros, erros.join('\n')).toEqual([]);
});

test('Mídia (videomaker): abre sem erro', async ({ page }) => {
  const erros = await preparar(page, 'videomaker');
  await page.goto('agenda/midia.html');
  await calma(page);
  expect(erros, erros.join('\n')).toEqual([]);
});

test('Formulário do contratante abre pelo link e mostra o show', async ({ page }) => {
  const erros = await preparar(page, null);
  await page.goto('agenda/confirmar.html?s=show-teste-1&t=teste');
  await calma(page);
  await expect(page.locator('body')).toContainText('Show de Teste Um');
  // os equipamentos do formulário vêm do catálogo único (agenda/catalogo.js)
  await expect(page.locator('.it[data-k]')).toHaveCount(8);
  await expect(page.locator('.it[data-k="luz"]')).toContainText('Iluminação');
  // o que falta vem com nome (o servidor manda {k, n}): nenhum botão vazio
  await expect(page.locator('.faltaBox button[data-ir]').first()).toHaveText('Monitores');
  expect(erros, erros.join('\n')).toEqual([]);
});

test('Catálogo: mural reconhece equipamentos e a tela tem os 4 grupos', async ({ page }) => {
  const erros = await preparar(page, 'admin');
  await page.goto('agenda/agenda.html');
  await expect(page.locator('#app')).toBeVisible();
  await page.waitForFunction(() => typeof SHOWS !== 'undefined' && SHOWS.length > 0);
  const r = await page.evaluate(() => ({
    grupos: (typeof EQ !== 'undefined' ? EQ : []).map((g) => g[0]),
    sug: window.eqInterp('A casa tem multicabo e monitores. Não tem side fill. Bateria só corpo. Mesa CL5.'),
    // cada trecho entre vírgulas tem o seu sim ou não
    sug2: window.eqInterp('sem praticáveis, camarim ok, luz da casa, banco e tapete a banda leva'),
    // equipamentos vêm do campo próprio do show (shows.equip), não das linhas do texto
    eq: eqEf(SHOWS.find((s) => s.id === 'show-teste-1')).o,
    ida: BZD_CAT.porChave({ 'Mesa de som': 'Midas M32', 'Luz': 'sim', 'Nada': 'SIM' }),
  }));
  expect(r.grupos).toEqual(['Áudio', 'Bateria', 'Percussão', 'Palco e luz']);
  expect(r.sug).toMatchObject({ 'Multicabo': 'SIM', 'Monitores': 'SIM', 'Side fill': 'NÃO', 'Corpo de bateria': 'SIM', 'Ferragens de bateria': 'NÃO', 'Mesa de som': 'Yamaha CL5' });
  expect(r.sug2).toEqual({ 'Praticáveis': 'NÃO', 'Camarim': 'SIM', 'Luz': 'SIM', 'Banco de bateria': 'NÃO', 'Tapete para bateria': 'NÃO' });
  expect(r.eq).toMatchObject({ 'Mesa de som': 'Yamaha QL1', 'Multicabo': 'SIM', 'Side fill': 'NÃO', 'Camarim': 'SIM' });
  expect(r.ida).toEqual({ mesa: 'Midas M32', luz: 'SIM' });
  expect(erros, erros.join('\n')).toEqual([]);
});

test('Um caminho só: a tela manda só o que mudou e avisa quando outra pessoa mudou o mesmo campo', async ({ page }) => {
  const erros = await preparar(page, 'admin');
  await page.goto('agenda/agenda.html');
  await expect(page.locator('#app')).toBeVisible();
  await page.waitForFunction(() => typeof SHOWS !== 'undefined' && SHOWS.length > 0);
  GRAVADOS.length = 0;
  const r = await page.evaluate(async () => {
    const s = SHOWS.find((x) => x.id === 'show-teste-1');
    const ok = await gravarShow(s.id, { ...s, inicio: '22:00', equip: { ...s.equip } }); // equipamento igual não vai
    const s2 = SHOWS.find((x) => x.id === 'show-teste-1'); // já com o início novo
    const nada = await gravarShow(s2.id, { ...s2 });
    let conflito = null;
    try { await gravarShow(s2.id, { ...s2, fim: '23:30' }, { ...s2, fim: '22:45' }); } catch (e) { conflito = { flag: !!e.conflito, msg: e.message }; }
    return { ok: ok.ok, nada: !!nada.nada, conflito };
  });
  expect(r.ok).toBe(true);
  expect(r.nada).toBe(true);
  expect(r.conflito).toMatchObject({ flag: true });
  expect(r.conflito.msg).toContain('enquanto você editava');
  expect(GRAVADOS[0]).toMatchObject({ acao: 'salvar_show', id: 'show-teste-1', mudou: { inicio: '22:00' }, antes: { inicio: '21:00' } });
  expect(Object.keys(GRAVADOS[0].mudou)).toEqual(['inicio']);
  expect(GRAVADOS.every((g) => !g.show)).toBe(true);
  expect(erros, erros.join('\n')).toEqual([]);
});

test('Núcleo comum: todas as telas usam o mesmo BZD (endereço, escape, permissões e chamada)', async ({ page }) => {
  const erros = await preparar(page, 'banda');
  for (const pg of ['agenda/index.html', 'agenda/agenda.html', 'agenda/acoes.html', 'agenda/midia.html']) {
    await page.goto(pg);
    await calma(page);
    const r = await page.evaluate(async () => {
      const B = window.BZD;
      let inval = null;
      try { await B.chamar('bzd', 'login', {}, { codigo: '0000' }); } catch (e) { inval = !!e.codigoInvalido; }
      return {
        tem: !!B, api: B.API.endsWith('/functions/v1/bzd?forceFunctionRegion=us-west-2'), acoes: B.ACOES.endsWith('/functions/v1/bzd-acoes?forceFunctionRegion=us-west-2'),
        esc: B.esc(`<a href="x">'&`), vazio: B.esc(null),
        pAgenda1: B.pode('agenda', 1), pAgenda2: B.pode('agenda', 2), pMidia: B.pode('midia'),
        pAdmin: B.pode('equipe', 1, { papel: 'admin', perm: {} }), pSemPerfil: B.pode('agenda', 2, { papel: '', perm: null }),
        ninguem: B.pode('agenda', 1, null), inval,
        login: (await B.chamar('bzd', 'login', {})).nome || null,
      };
    });
    expect(r, pg).toEqual({
      tem: true, api: true, acoes: true,
      esc: '&lt;a href=&quot;x&quot;&gt;&#39;&amp;', vazio: '',
      pAgenda1: true, pAgenda2: false, pMidia: false,
      pAdmin: true, pSemPerfil: true, ninguem: false, inval: true, login: 'Pessoa Banda',
    });
  }
  expect(erros, erros.join('\n')).toEqual([]);
});

test('Checklist: o Compartilhar manda só o que foi marcado', async ({ page }) => {
  const erros = await preparar(page, 'admin');
  await page.goto('agenda/index.html');
  await calma(page);
  await page.waitForFunction(() => typeof ITEMS !== 'undefined' && ITEMS.length > 1 && SHOWS.length > 0);
  const t = await page.evaluate(async () => {
    curShow = SHOWS[0].id;
    const [a, b] = ITEMS; // um marcado, um não
    marks = { [keyOf(curShow, etapa, a.id)]: { checked: true } };
    Object.defineProperty(navigator, 'canShare', { value: () => false, configurable: true });
    const r = new Promise((ok) => { navigator.share = (d) => { ok({ txt: d.text, a: a.name, b: b.name }); return Promise.resolve(); }; });
    document.getElementById('ckShare').click();
    return r;
  });
  expect(t.txt).toContain('*BENZADEUS · CHECKLIST*');
  expect(t.txt).toContain('✓ ' + t.a);
  expect(t.txt, 'o que falta não vai').not.toContain(t.b);
  expect(t.txt).not.toMatch(/FALTAM|•/);
  expect(erros, erros.join('\n')).toEqual([]);
});

test('Convite: a entrada diz de onde vem o código e o link com #c= já entra', async ({ page }) => {
  const erros = await preparar(page, null);
  await page.goto('agenda/agenda.html');
  await expect(page.locator('#codDica')).toContainText('convite');
  // página nova (só trocar o # na mesma página não recarrega o app)
  await page.goto('about:blank');
  await page.goto('agenda/agenda.html#c=' + PERFIS.banda.codigo);
  await page.waitForURL(/\/agenda\/(index\.html)?(\?.*)?$/);
  await calma(page);
  expect(await page.evaluate(() => localStorage.getItem('bzd_cod'))).toBe(PERFIS.banda.codigo);
  expect(erros, erros.join('\n')).toEqual([]);
});

test('Boas-vindas: aparecem uma vez para a banda e nunca para o admin', async ({ page }) => {
  const erros = await preparar(page, 'banda');
  await page.goto('agenda/');
  const bv = page.locator('#bzBv');
  await expect(bv).toBeVisible({ timeout: 8000 });
  await expect(bv).toContainText('hotel');
  await bv.getByRole('button', { name: 'Entendi' }).click();
  await expect(bv).toHaveCount(0);
  await page.reload();
  await semBoasVindas(page);
  expect(erros, erros.join('\n')).toEqual([]);
});

// o cartão espera até 3 s para saber se o aviso das 9h já está ligado; depois disso, se não apareceu, não aparece mais
async function semBoasVindas(page) {
  await calma(page);
  await page.waitForTimeout(3500);
  await expect(page.locator('#bzBv')).toHaveCount(0);
}

test('Boas-vindas: o admin não vê', async ({ page }) => {
  const erros = await preparar(page, 'admin');
  await page.goto('agenda/');
  await semBoasVindas(page);
  expect(erros, erros.join('\n')).toEqual([]);
});

test('Início do videomaker: Mídia social vem primeiro em "Com você"', async ({ page }) => {
  const erros = await preparar(page, 'videomaker');
  await page.goto('agenda/');
  await calma(page);
  await expect(page.locator('#hmPendL > :first-child')).toHaveAttribute('id', 'hmMdRow');
  expect(erros, erros.join('\n')).toEqual([]);
});

test('Equipe e acessos: mostra quem já entrou, quem ligou o aviso e o convite com o link que entra', async ({ page }) => {
  const erros = await preparar(page, 'admin');
  await page.goto('agenda/agenda.html#mais');
  await calma(page);
  await page.locator('#mxAdmL').click();
  await page.locator('#mxEq > summary').click();
  await expect(page.locator('#eqRes')).toContainText('1 de 2 já entraram no app · 1 com o aviso das 9h ligado');
  await expect(page.locator('#leq')).toContainText('ainda não entrou');
  const href = await page.locator('.eqp[data-id="2"] .eqWa').getAttribute('href');
  expect(decodeURIComponent(href)).toContain('agenda.html#c=9002');
  expect(erros, erros.join('\n')).toEqual([]);
});

test('Mais: uma lista por uso, Shows e Administração em linhas que abrem a própria tela, e a aparência no fim', async ({ page }) => {
  const erros = await preparar(page, 'admin');
  await page.goto('agenda/agenda.html#mais');
  await calma(page);
  await expect(page.locator('#mxLinks .mxr:visible')).toHaveCount(4);
  await expect(page.locator('#mxShN')).toHaveText('4');
  await expect(page.locator('#mxShS')).toHaveText('Painel do ano, mapa dos shows, formulário técnico e relatório');
  await expect(page.locator('#mxAdmN')).toHaveText('4');
  expect(await page.locator('[onclick^="autoEq("]').count(), 'sem o botão antigo de ler anotações').toBe(0);
  await page.locator('#mxShL').click();
  await expect(page.locator('#t-shows')).toBeVisible();
  await expect(page.locator('#hTit')).toHaveText('Shows');
  for (const sel of ['.mx-pn', '.mx-rt', '.mx-fm', '#mxRel']) await expect(page.locator('#t-shows ' + sel)).toBeVisible();
  await voltar(page);
  await expect(page.locator('#t-mais'), 'voltar de Shows leva ao Mais').toBeVisible();
  await page.locator('#mxAdmL').click();
  await expect(page.locator('#t-adm')).toBeVisible();
  await expect(page.locator('#t-mais')).toBeHidden();
  await expect(page.locator('#hTit')).toHaveText('Administração');
  await expect(page.locator('nav button[data-t=mais]')).toHaveClass(/\bon\b/);
  for (const id of ['mxEq', 'mxComo', 'mxLix', 'mxBk']) await expect(page.locator('#' + id)).toBeVisible();
  await voltar(page);
  await expect(page.locator('#t-mais'), 'voltar da Administração leva ao Mais').toBeVisible();
  await page.locator('.bzModoC button[data-m="noite"]').click();
  await expect(page.locator('html')).toHaveAttribute('data-modo', 'noite');
  await expect(page.locator('.bzModoC button[data-m="noite"]')).toHaveAttribute('aria-checked', 'true');
  expect(erros, erros.join('\n')).toEqual([]);
});

test('Barra de baixo: Início, Agenda, IA, Contatos e Mais; Ações, Rider e Checklist no topo do Mais', async ({ page }) => {
  const erros = await preparar(page, 'admin');
  await page.goto('agenda/index.html');
  await calma(page);
  const nomes = async (sel) => (await page.locator(sel).evaluateAll((L) => L.filter((e) => e.offsetParent).map((e) => { const c = e.cloneNode(true); c.querySelectorAll('.navN').forEach((n) => n.remove()); return c.textContent.trim(); }))).join(' | ');
  expect(await nomes('#appNav a')).toBe('Início | Agenda | IA | Contatos | Mais');
  await expect(page.locator('#navMais2 .navN'), 'o número de ações com você vai no Mais').toHaveText('1');
  await page.goto('agenda/agenda.html#mais');
  await calma(page);
  expect(await nomes('nav button')).toBe('Início | Agenda | IA | Contatos | Mais');
  expect(await nomes('#mxLinks .mxr > b')).toBe('Ações | Rider, input e bandejas | Checklist | Mídia social');
  expect(erros, erros.join('\n')).toEqual([]);
});

test('Mais (banda): Shows com o Painel do ano e o mapa, sem administração nem lixeira vazia', async ({ page }) => {
  const erros = await preparar(page, 'banda');
  await page.goto('agenda/agenda.html#mais');
  await calma(page);
  await expect(page.locator('#t-mais')).toBeVisible();
  await expect(page.locator('#mxAdmL')).toBeHidden();
  await expect(page.locator('nav button[data-t="contatos"]')).toBeVisible();
  await expect(page.locator('nav button[data-t="lancar"]')).toBeHidden();
  await expect(page.locator('#mxShS')).toHaveText('Painel do ano e mapa dos shows');
  await expect(page.locator('#mxShN')).toHaveText('2');
  await expect(page.locator('.bzModoC')).toBeVisible();
  expect(erros, erros.join('\n')).toEqual([]);
});

test('Card sem erro: um horário por show, Waze só com endereço e aviso quando o texto diz outro horário', async ({ page }) => {
  const erros = await preparar(page, 'admin');
  await page.goto('agenda/index.html');
  await calma(page);
  // próximo show (endereço completo): nome sem repetir a cidade e Waze
  const px = page.locator('#proxShow');
  await expect(px.locator('.nm')).toHaveText('Show de Teste Um');
  await expect(px.locator('.pxWz')).toHaveCount(1);
  // show só com a cidade: sem Waze, "Endereço a confirmar", horários dos campos e o aviso
  await page.goto('agenda/agenda.html');
  await calma(page);
  await page.evaluate(() => window.abrirShow('show-teste-2'));
  await calma(page);
  const loc = page.locator('#t-show .shLoc');
  await expect(loc).toContainText('Endereço a confirmar · Goiânia/GO');
  await expect(loc.locator('.rsWz')).toHaveCount(0);
  const hor = page.locator('#t-show .rsHs');
  await expect(hor).toContainText('Montagem');
  await expect(hor).toContainText('18h');
  await expect(hor).toContainText('16h–17h');
  await expect(page.locator('#t-show .rsCf')).toContainText('Horário: 21h');
  // tocar nos horários: chegada, montagem, passagem e abertura se editam ali e vão no campo próprio
  GRAVADOS.length = 0;
  await page.evaluate(() => rsEd('show-teste-2', 'hor'));
  await expect(page.locator('#rsH_montagem')).toHaveValue('18h');
  await page.fill('#rsH_chegada', '15h');
  await page.evaluate(() => { window.iaShow = async (a, b) => b; }); // a conferência da IA não é o que se testa aqui
  await page.click('#rsSv');
  await expect.poll(() => GRAVADOS.length).toBeGreaterThan(0);
  expect(GRAVADOS[0]).toMatchObject({ acao: 'salvar_show', id: 'show-teste-2', mudou: { horarios: { chegada: '15h', montagem: '18h', passagem: '16h–17h' } } });
  expect(Object.keys(GRAVADOS[0].mudou)).toEqual(['horarios']);
  // tocar na plaquinha da Montagem e digitar: muda só a montagem, nunca o horário do show
  await expect(page.locator('#cevSh')).toBeHidden();
  GRAVADOS.length = 0;
  await page.locator('#t-show .rsHp', { hasText: 'Montagem' }).click();
  await expect(page.locator('#rsH_montagem')).toBeFocused();
  await page.keyboard.type('8h');
  await page.click('#rsSv');
  await expect.poll(() => GRAVADOS.length).toBeGreaterThan(0);
  expect(Object.keys(GRAVADOS[0].mudou)).toEqual(['horarios']);
  expect(GRAVADOS[0].mudou.horarios).toMatchObject({ montagem: '8h' });
  expect(erros, erros.join('\n')).toEqual([]);
});

test('Versão nova: a folha aberta sem nada digitado não segura a atualização, e cópia antiga não grava', async ({ page }) => {
  const erros = await preparar(page, 'admin');
  // publicado: uma versão mais nova que a desta cópia (versao.json, conferido ao voltar para a janela)
  await page.route('**/agenda/versao.json*', (r) => r.fulfill({ contentType: 'application/json', body: '{"ver":"209901010000"}' }));
  const publicou = () => page.evaluate(() => { window.__antiga = 1; sessionStorage.removeItem('bzdRec'); BZD.VER = '202601010000'; window.dispatchEvent(new Event('focus')); });
  await page.goto('agenda/agenda.html');
  await calma(page);
  await page.evaluate(() => window.abrirShow('show-teste-2'));
  await calma(page);
  // toda chamada leva a versão desta cópia do app
  await page.evaluate(() => { window.iaShow = async (a, b) => b; }); // a conferência da IA não é o que se testa aqui
  GRAVADOS.length = 0;
  await page.locator('#t-show .rsHp', { hasText: 'Montagem' }).click();
  await expect(page.locator('#rsH_montagem')).toBeFocused();
  await page.keyboard.type('9h');
  await page.click('#rsSv');
  await expect.poll(() => GRAVADOS.length).toBeGreaterThan(0);
  expect(GRAVADOS[0].ver).toBe('dev');
  // folha aberta, campos com o valor de sempre: a versão nova entra na hora (página abre de novo com ?atualizar)
  await page.locator('#t-show .rsHp', { hasText: 'Montagem' }).click();
  await expect(page.locator('#rsH_montagem')).toBeFocused();
  const nav = page.waitForNavigation();
  await publicou();
  await nav;
  await expect.poll(() => page.evaluate(() => window.__antiga).catch(() => 1)).toBeUndefined();
  await calma(page);
  expect(page.url()).not.toContain('atualizar'); // o endereço volta limpo
  // com algo digitado e não salvo: não recarrega, mostra o aviso
  await page.evaluate(() => window.abrirShow('show-teste-2'));
  await calma(page);
  await page.locator('#t-show .rsHp', { hasText: 'Montagem' }).click();
  await expect(page.locator('#rsH_montagem')).toBeFocused();
  await page.keyboard.type('7h');
  await publicou();
  await expect(page.locator('#bzNova')).toBeVisible();
  expect(await page.evaluate(() => window.__antiga)).toBe(1);
  // cópia antiga (sem versão) não grava: o servidor recusa e a tela se atualiza sozinha
  await page.evaluate(() => { window.__antiga = 1; });
  const r = await page.evaluate(() => BZD.chamar('bzd', 'salvar_show', { id: 'show-teste-2', mudou: { inicio: '15:00' }, antes: { inicio: '21:00' }, ver: '' }, { codigo: BZD.cod() }).then(() => 'gravou', (e) => e.message));
  expect(r).toContain('versão antiga');
  await expect.poll(() => page.evaluate(() => window.__antiga).catch(() => 1), { timeout: 8000 }).toBeUndefined();
  expect(erros.filter((e) => !/versão antiga|409/.test(e)), erros.join('\n')).toEqual([]);
});

test('Leitura no palco: data lida por extenso, card como botão, sem setas soltas e texto de 13 px ou mais', async ({ page }) => {
  const erros = await preparar(page, 'admin');
  await page.goto('agenda/agenda.html');
  await calma(page);
  const DIAS = /(domingo|segunda|terça|quarta|quinta|sexta|sábado), \d{1,2} de (janeiro|fevereiro|março|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)/;
  // o nome do show é um botão de verdade, e o leitor lê o dia por extenso, não as letras das plaquinhas
  const bt = page.locator('#c-show-teste-1 .shLk');
  await expect(bt).toBeVisible();
  expect(await bt.evaluate((b) => b.textContent)).toMatch(DIAS);
  expect(await page.locator('.tlDia:has(#c-show-teste-1) .tlD').getAttribute('aria-hidden')).toBe('true');
  // Enter no botão abre o show
  await bt.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#t-show')).toBeVisible();
  await calma(page);
  // nenhum texto visível abaixo de 13 px e nenhuma seta solta para o leitor
  const peq = await page.evaluate(() => [...document.querySelectorAll('body *')].filter((e) => e.offsetParent && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && parseFloat(getComputedStyle(e).fontSize) < 13 && !e.closest('[aria-hidden="true"],.sr')).map((e) => e.className + ': ' + e.textContent.trim().slice(0, 30)).slice(0, 5));
  expect(peq).toEqual([]);
  const setas = await page.evaluate(() => [...document.querySelectorAll('body *')].filter((e) => e.offsetParent && [...e.childNodes].some((n) => n.nodeType === 3 && /^[›▾▸]$/.test(n.textContent.trim())) && !e.closest('[aria-hidden="true"]')).length);
  expect(setas).toBe(0);
  expect(erros, erros.join('\n')).toEqual([]);
});

/* Voltar do celular (agenda/voltar.js): sempre a tela anterior do app; janela aberta fecha antes; só sai no Início */
const voltar = async (page) => { await page.evaluate(() => history.back()); await page.waitForTimeout(450); };
const passo = (page) => page.evaluate(() => history.state && history.state.n);
/* do Início até o show, com toques de verdade (o voltar só empilha depois do primeiro toque) */
async function ateOShow(page) {
  await page.goto('agenda/index.html');
  await calma(page);
  expect(await passo(page), 'o Início é a raiz').toBe(0);
  await page.locator('#appNav a[data-k="agenda"]').click();
  await page.waitForURL(/agenda\.html/);
  await calma(page);
  await page.locator('#c-show-teste-1').click();
  await expect(page.locator('#t-show')).toBeVisible();
}
async function naRaiz(page) {
  await page.waitForURL(/\/agenda\/(index\.html)?$/);
  await calma(page);
  expect(await passo(page), 'chegou no Início, a raiz (o próximo voltar sai do app)').toBe(0);
}

test('Voltar do celular: janela, show, agenda e Início, nessa ordem', async ({ page }) => {
  const erros = await preparar(page, 'admin');
  await ateOShow(page);
  await page.locator('header .bzB-bt').click();
  await expect(page.locator('.bzB')).toBeVisible();
  await voltar(page);
  await expect(page.locator('.bzB'), 'a busca fecha primeiro').toBeHidden();
  await expect(page.locator('#t-show')).toBeVisible();
  await voltar(page);
  await expect(page.locator('#t-agenda'), 'depois do show, a agenda').toBeVisible();
  await voltar(page);
  await naRaiz(page);
  expect(erros, erros.join('\n')).toEqual([]);
});

test('Voltar do celular: o botão Início leva à raiz, sem empilhar telas', async ({ page }) => {
  const erros = await preparar(page, 'admin');
  await ateOShow(page);
  await page.evaluate(() => BZD.irInicio());
  await naRaiz(page);
  expect(erros, erros.join('\n')).toEqual([]);
});

test('Voltar do celular: aba trocada pelo menu (com a transição de tela) volta para a aba anterior, não sai do app', async ({ page }) => {
  const erros = await preparar(page, 'admin');
  await page.goto('agenda/agenda.html');
  await calma(page);
  await page.locator('nav button[data-t="lancar"]').click();
  await expect(page.locator('#t-lancar')).toBeVisible();
  await page.waitForTimeout(400);
  await voltar(page);
  await expect(page.locator('#t-agenda'), 'volta para a Agenda').toBeVisible();
  expect(erros, erros.join('\n')).toEqual([]);
});

test('Voltar do celular: show aberto por link volta para o Início, não sai do app', async ({ page }) => {
  const erros = await preparar(page, 'admin');
  await page.goto('agenda/agenda.html?show=show-teste-1');
  await calma(page);
  await expect(page.locator('#t-show')).toBeVisible();
  await voltar(page);
  await naRaiz(page);
  expect(erros, erros.join('\n')).toEqual([]);
});

test('Voltar do celular: Ações fecha a janela e fica nas Ações; Mídia volta para a aba anterior', async ({ page }) => {
  const erros = await preparar(page, 'admin');
  await page.goto('agenda/acoes.html');
  await calma(page);
  await page.locator('.acC .acAbre').first().press('Enter');
  await expect(page.locator('#evo')).toBeVisible();
  await voltar(page);
  await expect(page.locator('#evo')).toBeHidden();
  expect(page.url()).toMatch(/acoes\.html/);
  await page.goto('agenda/midia.html');
  await calma(page);
  const ab = page.locator('#main [data-aba]');
  const k0 = await page.evaluate(() => ABA);
  const outra = page.locator(`#main [data-aba]:not([data-aba="${k0}"])`).first();
  const k1 = await outra.getAttribute('data-aba');
  await outra.click();
  await calma(page);
  expect(await page.evaluate(() => ABA)).toBe(k1);
  await voltar(page);
  expect(await page.evaluate(() => ABA), 'volta para a aba anterior da Mídia').toBe(k0);
  expect(await ab.count()).toBeGreaterThan(1);
  expect(erros, erros.join('\n')).toEqual([]);
});

test('IA: um lugar só; a conferência mostra cada mudança e grava só o que ficou marcado', async ({ page }) => {
  IA_APLICADO.length = 0;
  const erros = await preparar(page, 'admin');
  await page.goto('agenda/agenda.html');
  await page.waitForFunction(() => typeof SHOWS !== 'undefined' && SHOWS.length > 0);
  // show numa tela só: sem abas, equipamentos à vista, arquivos numa linha e a IA uma vez só, no fim
  await page.evaluate(() => window.abrirShow('show-teste-1'));
  expect(await page.locator('#t-show .shTabs, #t-show [role="tablist"]').count()).toBe(0);
  await expect(page.locator('#t-show .shPane')).toHaveCount(1);
  await expect(page.locator('#t-show')).toContainText('Informações técnicas');
  await expect(page.locator('#arqBox summary')).toContainText('· 1');
  await page.locator('#arqBox summary').click();
  await expect(page.locator('#arqLista')).toContainText('Rider da casa inventado.pdf');
  await expect(page.locator('#t-show .rsIA')).toHaveCount(1);
  await page.locator('#t-show .rsIA').click();
  await expect(page.locator('#iaPara')).toContainText('Show de Teste Um');
  await expect(page.locator('header #hTit')).toHaveText('IA');
  await page.locator('#txt').fill('Passagem 17h, show 21h às 23h. Técnico Pessoa (61) 90000-0001. A casa tem CL5 e monitores.');
  await page.locator('#bAn').click();
  const res = page.locator('#iaRes');
  await expect(res).toContainText('Confira antes de salvar');
  for (const t of ['Passagem de som', 'Mesa de luz', 'Pessoa Técnica Inventada', 'Line array inventado', 'Confirmar o gerador']) await expect(res).toContainText(t);
  // o que dá para mudar vem num campo
  await expect(res.locator('.iaV[data-v="casa"]')).toHaveValue('Casa Inventada');
  await expect(res.locator('.iaV[data-v="a:0"]')).toHaveValue('Acesso ao palco só por escada');
  await expect(res.locator('.iaV[data-v="reg"]')).toHaveValue('Palco 6 x 4 m');
  await expect(res.locator('.iaSh')).toHaveValue('show-teste-1');
  // a pessoa desmarca o transporte e o alerta
  await res.locator('.iaC[data-k="transporte"]').uncheck();
  await res.locator('.iaC[data-k="a:0"]').uncheck();
  await page.locator('#bIA').click();
  await expect.poll(() => IA_APLICADO.length).toBe(1);
  const a = IA_APLICADO[0];
  expect(a).toMatchObject({ show_id: 'show-teste-1', entrada_id: 77, casa: 'Casa Inventada', inicio: '21:00', fim: '23:00', horarios: { passagem: '17:00' }, registro: 'Palco 6 x 4 m' });
  expect(a.equip).toEqual({ 'Mesa de som': 'Yamaha CL5', 'Mesa de luz': 'grandMA3', 'Monitores': 'SIM' });
  expect(a.contatos).toHaveLength(1);
  expect(a.alertas, 'alerta desmarcado não vai').toEqual([]);
  expect('transporte' in a, 'transporte desmarcado não vai').toBe(false);
  expect(a.ficha).toMatchObject({ chave: 'casa inventada' });
  expect(erros, erros.join('\n')).toEqual([]);
});

/* Botão Início do menu de baixo, com toque de verdade, de cada tela (21/12: "O botão início não está funcionando") */
async function tocaInicio(page) {
  const bt = page.locator('nav:not(#nav) button:has-text("Início"):visible, #appNav a[data-k="inicio"]:visible').first();
  await expect(bt).toBeVisible();
  const box = await bt.boundingBox();
  const quem = await page.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y); return e ? (e.closest('nav,#appNav') ? 'menu' : (e.id || e.className || e.tagName)) : 'nada'; }, [box.x + box.width / 2, box.y + box.height / 2]);
  expect(quem, 'nada cobre o botão Início').toBe('menu');
  await bt.click();
}
async function inicioAbre(page) {
  await tocaInicio(page);
  await page.waitForURL(/\/agenda\/(index\.html)?(#home)?$/);
  await calma(page);
  await expect(page.locator('#v-home')).toBeVisible();
}
for (const [nome, ir] of [
  ['agenda', async (p) => { await p.locator('#appNav a[data-k="agenda"]').click(); await p.waitForURL(/agenda\.html/); }],
  ['show aberto', async (p) => { await p.locator('#appNav a[data-k="agenda"]').click(); await p.waitForURL(/agenda\.html/); await calma(p); await p.locator('#c-show-teste-1').click(); await expect(p.locator('#t-show')).toBeVisible(); await p.evaluate(() => scrollTo(0, 400)); }],
  ['IA', async (p) => { await p.locator('#appNav a[data-k="lancar"]').click(); await p.waitForURL(/agenda\.html/); await calma(p); await expect(p.locator('#t-lancar')).toBeVisible(); }],
  ['Ações', async (p) => { await p.locator('#appNav a[data-k="mais"]').click(); await p.waitForURL(/agenda\.html/); await calma(p); await p.locator('#t-mais .mx-ac').click(); await p.waitForURL(/acoes\.html/); }],
  ['checklist', async (p) => { await p.evaluate(() => go('checklist')); }],
]) {
  test(`Botão Início funciona a partir de: ${nome}`, async ({ page }) => {
    const erros = await preparar(page, 'admin');
    await page.goto('agenda/index.html');
    await calma(page);
    await ir(page);
    await calma(page);
    await inicioAbre(page);
    expect(erros, erros.join('\n')).toEqual([]);
  });
}
test('Botão Início funciona na agenda aberta direto (sem histórico) e no show aberto por link', async ({ page }) => {
  const erros = await preparar(page, 'admin');
  for (const u of ['agenda/agenda.html', 'agenda/agenda.html?show=show-teste-1']) {
    await page.goto(u);
    await calma(page);
    await inicioAbre(page);
  }
  expect(erros, erros.join('\n')).toEqual([]);
});
test('Botão Início funciona mesmo quando a sessão lembra passos que o navegador não tem (app reaberto, janela do compartilhar)', async ({ page }) => {
  const erros = await preparar(page, 'admin');
  await page.goto('agenda/index.html');
  await calma(page);
  // sessão copiada de outra janela: pilha longa, histórico curto
  await page.evaluate(() => { sessionStorage.setItem('bzPilha', JSON.stringify([{ p: 'raiz' }, { p: 'inicio', d: 'x', t: { v: 'home' }, c: 0 }, { p: 'agenda', d: 'y', t: { a: 'agenda' }, c: 0 }, { p: 'agenda', d: 'y', t: { a: 'lancar' }, c: 0 }, { p: 'agenda', d: 'y', t: { a: 'agenda' }, c: 0 }])); sessionStorage.setItem('bzCur', '4'); });
  await page.goto('agenda/agenda.html');
  await calma(page);
  await inicioAbre(page);
  expect(erros, erros.join('\n')).toEqual([]);
});

/* 23/12, pedido do Artur: "Eu possa sair da tela de IA, ir para outras telas, e quando eu voltar, ele está lá ainda lendo" */
test('IA lê em segundo plano: sai para o Início, o menu mostra que está lendo e, ao voltar, a conferência está lá', async ({ page }) => {
  IA_LEITURA.voltas = 3;
  try {
    const erros = await preparar(page, 'admin');
    await page.goto('agenda/index.html');
    await calma(page);
    await page.locator('#appNav a[data-k="lancar"]').click();
    await page.waitForURL(/agenda\.html/);
    await expect(page.locator('#t-lancar')).toBeVisible();
    await page.locator('#txt').fill('Show 21h às 23h. A casa tem CL5.');
    await page.locator('#bAn').click();
    await expect(page.locator('#iaRes')).toContainText('A IA está lendo');
    await expect(page.locator('nav button[data-t="lancar"]')).toHaveClass(/iaLendo/);
    // sai para o Início no meio da leitura
    await page.locator('nav:not(#nav) button:has-text("Início")').click();
    await page.waitForURL(/\/agenda\/(index\.html)?(#home)?$/);
    const ia = page.locator('#appNav a[data-k="lancar"]');
    await expect(ia).toHaveClass(/iaLendo/);
    await expect(ia, 'ficou pronta enquanto estava no Início').toHaveClass(/iaPronto/, { timeout: 15000 });
    // volta para a IA: a conferência e a mensagem estão lá
    await ia.click();
    await page.waitForURL(/agenda\.html/);
    await expect(page.locator('#iaRes')).toContainText('Confira antes de salvar');
    await expect(page.locator('#txt')).toHaveValue(/CL5/);
    await expect(page.locator('nav button[data-t="lancar"]')).not.toHaveClass(/iaPronto|iaLendo/);
    expect(erros, erros.join('\n')).toEqual([]);
  } finally { IA_LEITURA.voltas = 0; }
});

/* 24/12, "O app bzd está travado numa leitura de texto na ia": a leitura que para no meio aparece como parada, com a mensagem de volta e um toque para mandar de novo */
test('IA: leitura que para no meio não trava a tela, mostra o motivo e manda de novo com um toque', async ({ page }) => {
  IA_LEITURA.voltas = 1; IA_LEITURA.falhas = 1;
  try {
    const erros = await preparar(page, 'admin');
    await page.goto('agenda/agenda.html#ia');
    await calma(page);
    await expect(page.locator('#t-lancar')).toBeVisible();
    await page.locator('#txt').fill('Show 21h às 23h. A casa tem CL5.');
    await page.locator('#bAn').click();
    await expect(page.locator('#iaRes')).toContainText('A leitura parou', { timeout: 15000 });
    await expect(page.locator('#iaRes')).toContainText('Mande de novo');
    await expect(page.locator('nav button[data-t="lancar"]')).not.toHaveClass(/iaLendo/);
    await expect(page.locator('#bAn')).toBeEnabled();
    await expect(page.locator('#txt')).toHaveValue(/CL5/);
    // a mensagem segue guardada: recarregou, ela volta com o aviso
    await page.reload();
    await calma(page);
    await expect(page.locator('#txt')).toHaveValue(/CL5/);
    await expect(page.locator('#iaRes')).toContainText('A leitura parou');
    await page.locator('#iaRes button:has-text("Mandar de novo")').click();
    await expect(page.locator('#iaRes')).toContainText('Confira antes de salvar', { timeout: 15000 });
    expect(erros, erros.join('\n')).toEqual([]);
  } finally { IA_LEITURA.voltas = 0; IA_LEITURA.falhas = 0; }
});

test('Erro na tela vai para a lista de erros do servidor, uma vez só e sem o erro que o servidor já registrou', async ({ page }) => {
  await preparar(page, 'banda');
  await page.addInitScript(() => { window.BZD_RELATAR = true; });
  await page.goto('agenda/agenda.html');
  await calma(page);
  const antes = ERROS_TELA.length;
  await page.evaluate(() => {
    setTimeout(() => { throw new Error('erro inventado do teste'); });
    setTimeout(() => { throw new Error('erro inventado do teste'); });
    const e = new Error('Seu perfil não tem acesso a isso'); e.dados = { erro: 'x' }; Promise.reject(e);
  });
  await page.waitForTimeout(800);
  const novos = ERROS_TELA.slice(antes);
  expect(novos.length, JSON.stringify(novos)).toBe(1);
  expect(novos[0].tela).toBe('agenda.html');
  expect(novos[0].msg).toMatch(/erro inventado do teste @ .*· vdev/);
});
