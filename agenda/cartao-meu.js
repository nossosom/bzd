/* BZD: "Mandar meu cartão" (dez/2026). Qualquer pessoa da equipe manda o próprio cartão de embarque (foto, print ou PDF).
   - Na Viagem do show: uma linha tracejada no lugar do cartão, em cada voo em que a pessoa está e ainda não tem cartão;
     se ela não está em nenhum voo do show, uma linha só para o show (o servidor cria o trecho só com ela).
   - Em "Com você" (Início): voo de avião de hoje até 3 dias, sem cartão.
   - A IA confere o nome impresso e o voo; o servidor (ação cartao_meu) grava sempre em quem está logado. Só a pessoa e o admin veem.
   Usa as funções de voos.js (window.bzVo), carregado antes. Não abre o Lançar nem outras edições. */
(function () {
  var V = window.bzVo; if (!V) return;
  var E = BZD.esc, ST = {}, ALVO = null;
  var css = document.createElement('style');
  css.textContent = [
    '.bzCm{display:flex;flex-direction:column;align-items:flex-start;justify-content:center;gap:2px;width:100%;box-sizing:border-box;min-height:48px;margin-top:10px;padding:8px 12px;border:1px dashed var(--destL);border-radius:12px;background:transparent;color:var(--destL);font:600 14px/1.3 Arquivo,sans-serif;text-align:left;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent}',
    '.bzCm small{font:500 12px/1.4 Arquivo,sans-serif;color:var(--tx2)}',
    '.bzCm.er small{color:#ffb36b}.bzCm.ok{border-style:solid;border-color:var(--linha);color:var(--tx1);cursor:default}',
    '.bzCm[disabled]{cursor:progress;opacity:.8}',
    '.bzCmRow::after{display:none}.bzCmRow .bzCm{margin-top:8px}'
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
  window.bzCm = { voo: voo, show: show, inicio: inicio };
  V.varre();
})();
