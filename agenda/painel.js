/* BZD: Painel do ano (dez/2026). Shows por mês, por cidade e por casa, e as próximas datas livres no fim de semana.
   Usa só a lista de shows que a pessoa já vê na Agenda (SHOWS), então respeita o perfil. */
(function () {
  var MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  var DS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
  var FORA = /^(EXCLUIDO|ENSAIO|LEMBRETES|CANCELADO)$/i;
  function E(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function iso(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function lista() { var l = (typeof SHOWS !== 'undefined' && SHOWS) || []; if (!l.length) { try { l = JSON.parse(localStorage.getItem('bzd_cache') || '[]'); } catch (e) {} } return l.filter(function (s) { return s && s.data && !FORA.test(s.status || ''); }); }
  function partes(s) { return String(s.titulo || '').replace(/\[[^\]]*\]/g, '').split(/\s[–—-]\s/); }
  function cidade(s) { var p = partes(s); var c = (p[1] || '').trim(); if (!c) { var l = String(s.local || ''); var m = l.match(/([A-Za-zÀ-ú .']+\/[A-Z]{2})\b/); c = m ? m[1].trim() : ''; } return c || 'Sem cidade'; }
  function ck(s) { try { return casaKey(s); } catch (e) { return String(partes(s)[0]).toLowerCase().trim(); } }
  function conf(s) { return String(s.status || '').toUpperCase() === 'CONFIRMADO'; }
  function plural(n, a, b) { return n + ' ' + (n === 1 ? a : b); }

  var css = document.createElement('style');
  css.textContent = [
    '.bzP{position:fixed;inset:0;z-index:100000;background:var(--bg,#0b0b0c);color:var(--tx,#f3f3ef);display:flex;flex-direction:column;height:100dvh;overscroll-behavior:contain}',
    '.bzP[hidden]{display:none}',
    '.bzP-top{display:flex;align-items:center;gap:8px;padding:calc(10px + env(safe-area-inset-top)) max(14px,env(safe-area-inset-right)) 10px max(14px,env(safe-area-inset-left));border-bottom:1px solid var(--line,#232327)}',
    '.bzP-top h2{flex:1;margin:0;font:800 22px/1.1 "Arquivo",Arquivo,sans-serif;letter-spacing:.03em;text-transform:uppercase}',
    '.bzP-top button{flex-shrink:0;min-width:44px;height:44px;border-radius:12px;border:1px solid var(--line,#1b1b1e);background:transparent;color:var(--tx,#f3f3ef);font-size:15px;cursor:pointer;touch-action:manipulation}',
    '.bzP-top .ano{min-width:auto;border:0;font:700 18px Arquivo,system-ui,sans-serif;font-variant-numeric:tabular-nums;cursor:default}',
    '.bzP-b{flex:1;overflow-y:auto;overscroll-behavior:contain;padding:14px max(16px,env(safe-area-inset-right)) calc(28px + env(safe-area-inset-bottom)) max(16px,env(safe-area-inset-left))}',
    '.bzP-res{font-size:17px;line-height:1.4;margin:0 0 4px}.bzP-res b{color:var(--destL,#ffd60a);font-variant-numeric:tabular-nums}',
    '.bzP-sub{font-size:13px;color:var(--mut,#a8a8a3);margin:0 0 6px;line-height:1.45}',
    '.bzP h3{margin:26px 0 10px;font:700 13px/1.2 Arquivo,system-ui,sans-serif;letter-spacing:.06em;text-transform:uppercase;color:var(--mut,#a8a8a3)}',
    '.bzP-mes{display:grid;grid-template-columns:repeat(12,minmax(0,1fr));gap:4px;align-items:end;height:150px}',
    '.bzP-mc{display:flex;flex-direction:column;align-items:center;justify-content:flex-end;height:100%;min-width:0}',
    '.bzP-mc i{font-style:normal;font-size:12px;font-weight:700;margin-bottom:3px;font-variant-numeric:tabular-nums}',
    '.bzP-mc .cl{width:100%;max-width:26px;display:flex;flex-direction:column-reverse;border-radius:4px 4px 0 0;overflow:hidden}',
    '.bzP-mc .cf{background:var(--gaffer,#ffd60a)}.bzP-mc .ab{background:rgba(255,214,10,.32)}',
    '.bzP-mc small{margin-top:5px;font-size:11px;color:var(--mut,#a8a8a3);text-transform:uppercase}',
    '.bzP-mc.hoje small{color:var(--tx,#f3f3ef);font-weight:700}',
    '.bzP-leg{display:flex;gap:14px;margin-top:10px;font-size:12px;color:var(--mut,#a8a8a3)}.bzP-leg span::before{content:"";display:inline-block;width:10px;height:10px;border-radius:2px;margin-right:5px;vertical-align:-1px;background:var(--gaffer,#ffd60a)}.bzP-leg span.ab::before{background:rgba(255,214,10,.32)}',
    '.bzP-hb{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:4px 10px;align-items:center}',
    '.bzP-hb .nm{min-width:0;font-size:14px;line-height:1.3;overflow-wrap:anywhere}.bzP-hb .nm button{all:unset;cursor:pointer;text-decoration:underline;text-decoration-color:rgba(255,214,10,.5);text-underline-offset:3px}',
    '.bzP-hb .vl{font-size:14px;font-weight:700;font-variant-numeric:tabular-nums;text-align:right}',
    '.bzP-hb .br{grid-column:1/-1;height:8px;border-radius:4px;background:color-mix(in srgb,var(--tx1) 6%,transparent);margin-bottom:8px;overflow:hidden}.bzP-hb .br span{display:block;height:100%;background:var(--gaffer,#ffd60a);border-radius:4px}',
    '.bzP-lv{display:flex;flex-wrap:wrap;gap:8px}.bzP-lv span{min-height:36px;padding:0 12px;display:inline-flex;align-items:center;border-radius:10px;border:1px solid var(--line,#1b1b1e);font-size:14px;font-variant-numeric:tabular-nums}',
    '.bzP-vz{font-size:14px;color:var(--mut,#a8a8a3)}',
    '@media (hover:hover) and (pointer:fine){.bzP-top button:not(.ano):hover{border-color:var(--destL,#ffd60a)}}'
  ].join('\n');
  document.head.appendChild(css);

  var box = null, ANO = new Date().getFullYear();
  function monta() {
    box = document.createElement('div'); box.className = 'bzP'; box.hidden = true;
    box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', 'Painel do ano');
    box.innerHTML = '<div class="bzP-top"><h2>Painel do ano</h2><button type="button" data-a="-1" aria-label="Ano anterior">‹</button><button type="button" class="ano" tabindex="-1"></button><button type="button" data-a="1" aria-label="Próximo ano">›</button><button type="button" data-a="x">Fechar</button></div><div class="bzP-b"></div>';
    document.body.appendChild(box);
    box.addEventListener('click', function (e) {
      var b = e.target.closest('[data-a]'); if (b) { if (b.dataset.a === 'x') return fecha(); ANO += +b.dataset.a; return desenha(); }
      var c = e.target.closest('[data-casa]'); if (c && window.bzAbrirCasa && typeof aba === 'function') { fecha(); aba('contatos'); bzAbrirCasa(c.dataset.casa); scrollTo(0, 0); }
    });
    box.addEventListener('keydown', function (e) { if (e.key === 'Escape') fecha(); });
  }
  function barras(itens, max, casas) {
    return '<div class="bzP-hb">' + itens.map(function (x) {
      var nm = casas ? '<button type="button" data-casa="' + E(x.k) + '">' + E(x.nome) + '</button>' : E(x.nome);
      return '<span class="nm">' + nm + '</span><span class="vl">' + x.n + '</span><span class="br" aria-hidden="true"><span style="width:' + Math.max(4, Math.round(x.n / max * 100)) + '%"></span></span>';
    }).join('') + '</div>';
  }
  function desenha() {
    box.querySelector('.ano').textContent = ANO;
    var hoje = new Date(Date.now() - 3 * 36e5), hj = iso(hoje), mesHoje = hoje.getFullYear() === ANO ? hoje.getMonth() : -1;
    var todos = lista(), L = todos.filter(function (s) { return +s.data.slice(0, 4) === ANO; });
    var nConf = L.filter(conf).length, feitos = L.filter(function (s) { return s.data < hj; }).length;
    var M = []; for (var i = 0; i < 12; i++) M.push({ c: 0, a: 0 });
    L.forEach(function (s) { var m = +s.data.slice(5, 7) - 1; if (conf(s)) M[m].c++; else M[m].a++; });
    var mx = Math.max.apply(null, M.map(function (x) { return x.c + x.a; }).concat([1]));
    var top = M.map(function (x, i) { return { i: i, n: x.c + x.a }; }).sort(function (a, b) { return b.n - a.n; })[0];
    var h = '';
    h += '<p class="bzP-res"><b>' + L.length + '</b> ' + (L.length === 1 ? 'show' : 'shows') + ' em ' + ANO + (L.length ? ', <b>' + nConf + '</b> ' + (nConf === 1 ? 'confirmado' : 'confirmados') : '') + '.</p>';
    if (L.length) h += '<p class="bzP-sub">' + (hoje.getFullYear() === ANO ? plural(feitos, 'já feito', 'já feitos') + ' e ' + plural(L.length - feitos, 'pela frente', 'pela frente') + '. ' : '') + 'Mês mais cheio: ' + MES[top.i] + ' (' + plural(top.n, 'show', 'shows') + ').</p>';
    h += '<h3>Por mês</h3><div class="bzP-mes" role="img" aria-label="' + E(M.map(function (x, i) { return MES[i] + ' ' + (x.c + x.a); }).join(', ')) + '">' + M.map(function (x, i) {
      var t = x.c + x.a, alt = Math.round(t / mx * 112);
      return '<div class="bzP-mc' + (i === mesHoje ? ' hoje' : '') + '"><i>' + (t || '') + '</i><div class="cl" style="height:' + (t ? Math.max(4, alt) : 0) + 'px"><span class="cf" style="flex:' + x.c + '"></span><span class="ab" style="flex:' + x.a + '"></span></div><small>' + MES[i].charAt(0) + '</small></div>';
    }).join('') + '</div><div class="bzP-leg"><span>Confirmados</span><span class="ab">A confirmar ou reservados</span></div>';
    var C = {}; L.forEach(function (s) { var c = cidade(s); C[c] = (C[c] || 0) + 1; });
    var cid = Object.keys(C).map(function (k) { return { nome: k, n: C[k] }; }).sort(function (a, b) { return b.n - a.n || a.nome.localeCompare(b.nome); });
    h += '<h3>Por cidade</h3>' + (cid.length ? barras(cid.slice(0, 8), cid[0].n) + (cid.length > 8 ? '<p class="bzP-sub">e mais ' + plural(cid.length - 8, 'cidade', 'cidades') + '.</p>' : '') : '<p class="bzP-vz">Nenhum show neste ano.</p>');
    var G = {}; L.forEach(function (s) { var k = ck(s); if (!k || k.length < 2) return; var g = G[k] || (G[k] = { k: k, nome: partes(s)[0].trim(), n: 0 }); g.n++; });
    var cas = Object.keys(G).map(function (k) { return G[k]; }).sort(function (a, b) { return b.n - a.n || a.nome.localeCompare(b.nome); });
    h += '<h3>Por casa</h3>' + (cas.length ? barras(cas.slice(0, 8), cas[0].n, true) : '<p class="bzP-vz">Nenhuma casa neste ano.</p>');
    // datas livres: sextas e sábados dos próximos 90 dias sem nenhum show marcado
    var ocup = {}; todos.forEach(function (s) { ocup[s.data] = 1; });
    var livres = [], d = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());
    for (var k = 0; k < 90 && livres.length < 16; k++) { var w = d.getDay(); if ((w === 5 || w === 6) && !ocup[iso(d)]) livres.push(DS[w] + ' ' + d.getDate() + '/' + (d.getMonth() + 1)); d.setDate(d.getDate() + 1); }
    h += '<h3>Próximas datas livres</h3><p class="bzP-sub">Sextas e sábados dos próximos 90 dias sem show na agenda.</p>' + (livres.length ? '<div class="bzP-lv">' + livres.map(function (x) { return '<span>' + x + '</span>'; }).join('') + '</div>' : '<p class="bzP-vz">Todas as sextas e sábados dos próximos 90 dias já têm show.</p>');
    box.querySelector('.bzP-b').innerHTML = h;
  }
  function fecha() { box.hidden = true; document.documentElement.style.overflow = ''; if (location.hash === '#painel') history.replaceState(null, '', location.pathname); }
  window.bzPainel = function () {
    if (!box) monta();
    ANO = new Date().getFullYear(); desenha(); box.hidden = false; document.documentElement.style.overflow = 'hidden';
    setTimeout(function () { box.querySelector('[data-a=x]').focus(); }, 30);
  };
})();
