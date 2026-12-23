/* BZD: "Mandar meu cartão" (dez/2026). Qualquer pessoa da equipe manda o próprio cartão de embarque (foto, print ou PDF).
   - Na Viagem do show: uma linha tracejada no lugar do cartão, em cada voo em que a pessoa está e ainda não tem cartão;
     se ela não está em nenhum voo do show, uma linha só para o show (o servidor cria o trecho só com ela).
   - Em "Com você" (Início): voo de avião de hoje até 3 dias, sem cartão.
   - A IA confere o nome impresso e o voo; o servidor (ação cartao_meu) grava sempre em quem está logado. Só a pessoa e o admin veem.
   - Compartilhar > BZD: só o arquivo com o código de barras do cartão (padrão das companhias) vem para cá; o resto vai para a IA do app.
     receber() abre uma folhinha, confere e grava; mais de um show perto do voo, a pessoa escolhe.
   Usa as funções de voos.js (window.bzVo), carregado antes. Quem não usa a IA do app manda qualquer arquivo por aqui. */
(function () {
  var V = window.bzVo; if (!V) return;
  var E = BZD.esc, ST = {}, ALVO = null;
  var css = document.createElement('style');
  css.textContent = [
    '.bzCm{display:flex;flex-direction:column;align-items:flex-start;justify-content:center;gap:2px;width:100%;box-sizing:border-box;min-height:48px;margin-top:10px;padding:8px 12px;border:1px dashed var(--destL);border-radius:12px;background:transparent;color:var(--destL);font:600 14px/1.3 Arquivo,sans-serif;text-align:left;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent}',
    '.bzCm small{font:500 13px/1.4 Arquivo,sans-serif;color:var(--tx2)}',
    '.bzCm.er small{color:#ffb36b}.bzCm.ok{border-style:solid;border-color:var(--linha);color:var(--tx1);cursor:default}',
    '.bzCm[disabled]{cursor:progress;opacity:.8}',
    '.bzCmRow::after{display:none}.bzCmRow .bzCm{margin-top:8px}',
    '.bzCm.op{border-style:solid;border-color:var(--linha);color:var(--tx1)}.bzCmR{padding:10px 0;border-top:1px solid var(--linha);font-size:15px;line-height:1.45}.bzCmR small{display:block;color:var(--tx2);font-size:13px}'
  ].join('');
  document.head.appendChild(css);
  var inp = document.createElement('input');
  inp.type = 'file'; inp.accept = 'image/*,application/pdf'; inp.hidden = true; inp.setAttribute('aria-hidden', 'true');
  (document.body || document.documentElement).appendChild(inp);

  /* quem pode: está logado, vê a agenda e não está no "ver como" (só olhar) */
  function pode() { var c = null; try { c = localStorage.getItem('bzd_como'); } catch (e) { } return !c && !!V.eu().nome && V.pode('agenda', 1); }
  function souEu(p) { var u = V.eu(); return u.id ? p.id === u.id : p.nome === u.nome; }
  function meu(v) { return (v.pessoas || []).some(souEu); }
  function temCartao(v) { return (V.J('bzd_cartoes', []) || []).some(function (c) { return c.voo_id === v.id && V.vale(c); }); }
  function aviao(v) { return !v.meio || v.meio === 'aviao'; }
  function falta(v) { return aviao(v) && v.data >= V.hojeBR() && meu(v) && !temCartao(v); }

  /* a linha tocável; o estado (lendo, erro, pronto) fica guardado por chave e volta a cada redesenho */
  function linha(k, alvo, rot) {
    var s = ST[k] || {};
    if (s.st === 'lendo') return '<button type="button" class="bzCm" disabled role="status">⏳ Conferindo o cartão…<small>A IA está lendo o nome e o voo.</small></button>';
    if (s.st === 'ok') return '<div class="bzCm ok" role="status">✓ ' + E(s.msg) + '<small>Só você e o admin veem o cartão.</small></div>';
    return '<button type="button" class="bzCm' + (s.st === 'erro' ? ' er' : '') + '" data-cm="' + E(k) + '" data-cmv="' + E(alvo) + '">🎫 ' + E(rot) +
      '<small>' + E(s.st === 'erro' ? s.msg + ' Toque para mandar outro arquivo.' : 'Foto, print ou PDF. A IA confere o seu nome e o voo.') + '</small></button>';
  }
  function voo(v) { return pode() && (falta(v) || ST['v' + v.id]) ? linha('v' + v.id, 'v:' + v.id, 'Mandar meu cartão de embarque') : ''; }
  function show(s, L) {
    if (!s || !pode() || !(s.data >= V.hojeBR(-3))) return '';
    if (L.some(falta) || (L.length && !L.some(aviao))) return '';
    var nada = !L.some(function (v) { return aviao(v) && meu(v); });
    return linha('s' + s.id, 's:' + s.id, nada ? 'Mandar meu cartão de embarque' : 'Mandar outro cartão de embarque');
  }
  function inicio() {
    var L = document.getElementById('v-home') && typeof window.bzPendL === 'function' && window.bzPendL(); if (!L) return;
    var vs = pode() ? V.voos().filter(function (v) { return (falta(v) || ST['v' + v.id]) && v.data <= V.hojeBR(3); }) : [], ids = {};
    vs.forEach(function (v) {
      var id = 'bzCm-' + v.id; ids[id] = 1;
      var el = document.getElementById(id);
      if (!el) { el = document.createElement('div'); el.id = id; el.className = 'hmRow bzCmRow'; el.style.cssText = 'display:block;padding-right:14px'; L.appendChild(el); }
      var h = '<span class="hmRx"><span class="hmRt">✈️ ' + E(v.numero || 'Voo') + '</span><span class="hmRs">' + E([V.rota(v.origem, v.destino), V.dTx(v.data)].filter(Boolean).join(' · ')) + '</span></span>' + voo(v);
      if (el.dataset.h !== h) { el.dataset.h = h; el.innerHTML = h; }
    });
    Array.prototype.slice.call(L.querySelectorAll('.bzCmRow')).forEach(function (el) { if (!ids[el.id]) el.remove(); });
    if (vs.length) { var box = document.getElementById('hmPend'); if (box) box.hidden = false; }
  }

  async function mandar(f) {
    var k = ALVO.k, a = ALVO.v.split(':'); ALVO = null;
    ST[k] = { st: 'lendo' }; V.varre();
    try {
      var arq = await V.lerArq(f), d = { arquivo: { mime: arq.mime, b64: arq.b64 } };
      if (a[0] === 'v') d.voo_id = +a[1]; else d.show_id = a[1];
      var j = await V.call('cartao_meu', d);
      ST[k] = { st: 'ok', msg: 'Cartão do ' + (j.numero || 'voo') + (j.data ? ' · ' + V.dTx(j.data) : '') + ' salvo' + (j.voo_novo ? '. O voo entrou na Viagem do show.' : '.') };
      if (j.voo_novo) await V.recarregar();
      await V.buscaCartoes();
      setTimeout(function () { delete ST[k]; V.varre(); }, 6000);
    } catch (e) { ST[k] = { st: 'erro', msg: V.erroTx(e) }; }
    V.varre();
  }
  inp.addEventListener('change', function () { var f = inp.files && inp.files[0]; inp.value = ''; if (f && ALVO) mandar(f); });
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-cm]'); if (!b || b.disabled) return;
    e.preventDefault(); e.stopPropagation();
    ALVO = { k: b.dataset.cm, v: b.dataset.cmv }; inp.click();
  }, true);
  /* ---------- Compartilhar > BZD ---------- */
  function arquivo(b, i) { var t = b.type || 'image/jpeg'; return new File([b], 'cartao-' + (i + 1) + (t === 'application/pdf' ? '.pdf' : '.' + (t.split('/')[1] || 'jpg')), { type: t }); }
  /* Só é cartão de embarque quando o código de barras do arquivo é o do padrão das companhias (BCBP: "M1", nome, localizador,
     origem e destino), lido pelo leitor do próprio Android. Foto pelo BarcodeDetector; PDF desenhado pelo pdf.js (carregado só aqui).
     Qualquer outro arquivo segue para a IA. true = cartão; false = não é; null = o aparelho não sabe ler. */
  var BCBP = /^M[1-4].{20}[E ].{7}[A-Z]{6}.{8}\d{3}/, PDFJS = 'https://unpkg.com/pdfjs-dist@4.10.38/build/';
  function bcbp(t) { return BCBP.test(String(t || '')); }
  async function leCodigo(src) {
    if (!('BarcodeDetector' in window)) return null;
    try { var l = await new window.BarcodeDetector({ formats: ['pdf417', 'aztec', 'qr_code', 'data_matrix'] }).detect(src); return l.some(function (c) { return bcbp(c.rawValue); }); } catch (e) { return null; }
  }
  async function pdfjs() {
    if (window.bzPdfJs) return window.bzPdfJs;
    var m = await import(PDFJS + 'pdf.min.mjs'); m.GlobalWorkerOptions.workerSrc = PDFJS + 'pdf.worker.min.mjs'; return (window.bzPdfJs = m);
  }
  async function codigoPdf(b) {
    if (!('BarcodeDetector' in window)) return null;
    try {
      var doc = await (await pdfjs()).getDocument({ data: new Uint8Array(await b.arrayBuffer()) }).promise, r = false;
      for (var n = 1; n <= Math.min(doc.numPages, 2) && !r; n++) {
        var pg = await doc.getPage(n), vp = pg.getViewport({ scale: 2.5 }), cv = document.createElement('canvas');
        cv.width = Math.ceil(vp.width); cv.height = Math.ceil(vp.height);
        await pg.render({ canvasContext: cv.getContext('2d'), viewport: vp }).promise;
        r = (await leCodigo(cv)) === true;
      }
      return r;
    } catch (e) { return null; }
  }
  async function ehCartao(o) {
    for (var i = 0; i < o.pdfs.length; i++) if ((await codigoPdf(o.pdfs[i])) === true) return true;
    for (var k = 0; k < o.imgs.length; k++) { var bm = null; try { bm = await createImageBitmap(o.imgs[k]); } catch (e) { } if (bm && (await leCodigo(bm)) === true) return true; }
    return false;
  }
  function folhinha() {
    var el = document.createElement('div'); el.className = 'bzVF'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Cartão de embarque');
    document.body.appendChild(el); document.body.style.overflow = 'hidden';
    el.fecha = function () { el.remove(); document.body.style.overflow = ''; };
    return el;
  }
  function qual(el, j) {
    return new Promise(function (ok) {
      el.innerHTML = '<h2>Qual show é este voo?</h2><p class="sub">O voo ' + E(j.numero) + ' de ' + E(V.dTx(j.data)) + ' fica perto de mais de um show.</p>' +
        j.escolher.map(function (s) { return '<button type="button" class="bzCm op" data-cmsh="' + E(s.id) + '">' + E(s.titulo) + '<small>' + E([V.dTx(s.data), s.local].filter(Boolean).join(' · ')) + '</small></button>'; }).join('') +
        '<div class="rodape"><button type="button" class="bzVo-b" data-cmsh="">Não salvar</button></div>';
      el.onclick = function (e) { var b = e.target.closest('[data-cmsh]'); if (b) { el.onclick = null; ok(b.dataset.cmsh); } };
    });
  }
  /* Compartilhar > BZD. Devolve true quando cuidou do arquivo; false = segue para a IA do app (o caminho de sempre).
     Quem usa a IA: só entra aqui o que tem o código do cartão de embarque. Quem não usa a IA (só vê a agenda): tudo vem para cá. */
  async function receber(o) {
    if (!pode()) return false;
    var ia = V.pode('lancar', 1), fs = o.pdfs.map(arquivo).concat(o.imgs.map(function (b, i) { return arquivo(b, i + o.pdfs.length); })).slice(0, 4);
    if (ia && (await ehCartao(o)) !== true) return false;
    var el = folhinha(), feitos = [], show = '';
    for (var i = 0; i < fs.length; i++) {
      el.innerHTML = '<h2>' + (ia ? 'Cartão de embarque' : 'Arquivo compartilhado') + '</h2><p class="sub" role="status">⏳ Conferindo ' + (fs.length > 1 ? 'o arquivo ' + (i + 1) + ' de ' + fs.length : ia ? 'o cartão' : 'o arquivo') + '… A IA está lendo o nome e o voo.</p>';
      var a = await V.lerArq(fs[i]), d = { arquivo: { mime: a.mime, b64: a.b64 } };
      try {
        var j = await V.call('cartao_meu', d);
        if (j.escolher) {
          var sid = await qual(el, j);
          if (!sid) { feitos.push({ erro: 'Você escolheu não salvar o cartão do ' + j.numero + '.' }); continue; }
          el.innerHTML = '<h2>Cartão de embarque</h2><p class="sub" role="status">⏳ Salvando…</p>';
          d.show_id = sid; j = await V.call('cartao_meu', d);
        }
        feitos.push(j); show = show || j.show_id;
      } catch (e) {
        var m = e.dados && e.dados.motivo;
        /* não é cartão, ou é o cartão de outra pessoa: quem usa a IA segue para ela com o arquivo (lá tem o Lançar como viagem) */
        if (!feitos.length && ia && /^(nao_cartao|outra_pessoa|nome)$/.test(m || '')) { el.fecha(); return false; }
        feitos.push({ erro: V.erroTx(e) });
      }
    }
    var bons = feitos.filter(function (f) { return f.ok; });
    el.innerHTML = '<h2>' + (bons.length ? 'Pronto' : 'Não salvei o cartão') + '</h2>' +
      feitos.map(function (f) { return '<div class="bzCmR">' + (f.ok ? '✓ Cartão do ' + E(f.numero) + ' · ' + E(V.dTx(f.data)) + (f.voo_novo ? '<small>O voo entrou na Viagem do show.</small>' : '') : '✗ ' + E(f.erro)) + '</div>'; }).join('') +
      (bons.length ? '<p class="sub">Só você e o admin veem o cartão.</p>' : '') +
      '<div class="rodape">' + (show ? '<button type="button" class="bzVo-b pr" data-cmf="' + E(show) + '">Abrir o show</button>' : '') + '<button type="button" class="bzVo-b" data-cmf="">Fechar</button></div>';
    el.onclick = function (e) { var b = e.target.closest('[data-cmf]'); if (!b) return; el.fecha(); if (b.dataset.cmf && typeof window.abrirShow === 'function') window.abrirShow(b.dataset.cmf); };
    if (bons.length) { if (bons.some(function (f) { return f.voo_novo; })) await V.recarregar(); await V.buscaCartoes(); }
    return true;
  }
  window.bzCm = { voo: voo, show: show, inicio: inicio, receber: receber };
  V.varre();
})();
