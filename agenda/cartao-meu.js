/* BZD: "Mandar meu cartão" (dez/2026). Qualquer pessoa da equipe manda o próprio cartão de embarque (foto, print ou PDF).
   - Na Viagem do show: uma linha tracejada no lugar do cartão, em cada voo em que a pessoa está e ainda não tem cartão;
     se ela não está em nenhum voo do show, uma linha só para o show (o servidor cria o trecho só com ela).
   - Em "Com você" (Início): voo de avião de hoje até 3 dias, sem cartão.
   - A IA confere o nome impresso e o voo; o servidor (ação cartao_meu) grava sempre em quem está logado. Só a pessoa e o admin veem.
   - Compartilhar > BZD (app da companhia ou PDF do e-mail): receber() abre uma folhinha, confere e grava; mais de um show perto do voo, a pessoa escolhe.
   Usa as funções de voos.js (window.bzVo), carregado antes. Não abre o Lançar para quem só vê a agenda. */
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
  /* o código de barras do cartão (PDF417, Aztec, QR), pelo leitor do próprio Android; null = o aparelho não sabe ler */
  async function temCodigo(f) {
    if (!('BarcodeDetector' in window)) return null;
    try { var l = await new window.BarcodeDetector({ formats: ['pdf417', 'aztec', 'qr_code', 'data_matrix'] }).detect(await createImageBitmap(f)); return l.length > 0; } catch (e) { return null; }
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
  /* devolve true quando cuidou do que foi compartilhado; false = segue o caminho de sempre (Lançar) */
  async function receber(o) {
    if (!pode()) return false;
    var ed = V.pode('agenda', 2), fs = o.pdfs.map(arquivo).concat(o.imgs.map(function (b, i) { return arquivo(b, i + o.pdfs.length); })).slice(0, 4);
    /* só fotos: quem lança só tenta como cartão se a foto tem o código de barras do cartão */
    if (!o.pdfs.length && ed && (await temCodigo(fs[0])) !== true) return false;
    var el = folhinha(), feitos = [], arqs = [], show = '';
    for (var i = 0; i < fs.length; i++) {
      el.innerHTML = '<h2>Cartão de embarque</h2><p class="sub" role="status">⏳ Conferindo ' + (fs.length > 1 ? 'o arquivo ' + (i + 1) + ' de ' + fs.length : 'o cartão') + '… A IA está lendo o nome e o voo.</p>';
      var a = await V.lerArq(fs[i]), d = { arquivo: { mime: a.mime, b64: a.b64 } }; arqs.push(a);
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
        /* não é cartão, ou é o cartão de outra pessoa: quem lança segue para o Lançar viagem com o arquivo */
        if (!feitos.length && ed && /^(nao_cartao|outra_pessoa|nome)$/.test(m || '')) {
          el.fecha();
          /* não é cartão de embarque (PDF da locadora, rider, contrato): vai para a IA preencher o show */
          if (!o.pdfs.length || m === 'nao_cartao') return false;
          for (var k = i + 1; k < fs.length; k++) arqs.push(await V.lerArq(fs[k]));
          V.folha('', arqs); return true;
        }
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
