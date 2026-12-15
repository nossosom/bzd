/* BZD: busca geral — um campo só que acha shows, casas, contatos e ações (dez/2026).
   Cada perfil só acha o que já pode ver: quem filtra é o servidor (bzd "buscar" e bzd-acoes "acoes_buscar").
   Sem sinal, busca na cópia salva no aparelho. */
(function () {
  var COD = null; try { COD = localStorage.getItem('bzd_cod'); } catch (e) {}
  if (!COD) return;
  var F = 'https://axbpgfktzmjtlntdhape.supabase.co/functions/v1/';
  var MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  var aqui = location.pathname.split('/').pop() || 'index.html';
  var naAgenda = /agenda\.html$/.test(aqui), nasAcoes = /acoes\.html$/.test(aqui);

  function E(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function nz(t) { return String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim(); }
  function dt(d) { if (!d) return ''; var p = String(d).split('-'); return +p[2] + ' ' + MES[+p[1] - 1] + (p[0] !== String(new Date().getFullYear()) ? ' ' + p[0].slice(2) : ''); }
  function hoje() { return new Date(Date.now() - 3 * 36e5).toISOString().slice(0, 10); }
  function ck(t) { return String(t || '').replace(/\[[^\]]*\]/g, '').split(/\s[–—-]\s/)[0].toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim(); }
  function fone(t) { var d = String(t || '').replace(/\D/g, ''); if (d.length >= 10 && d.length <= 11) d = '55' + d; return d.length >= 12 ? d : ''; }
  function ls(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }

  var css = document.createElement('style'); css.id = 'bzBCss';
  css.textContent = [
    '.bzB-bt{flex-shrink:0;width:44px;height:44px;border-radius:12px;border:1px solid var(--line,#232327);background:transparent;color:var(--tx,#f3f3ef);font-size:19px;display:grid;place-items:center;cursor:pointer;margin-left:auto;-webkit-tap-highlight-color:transparent;touch-action:manipulation}',
    '.bzB-bt+#quem,.bzB-bt+.quem{margin-left:0}',
    '.bzB-campo{display:flex;align-items:center;gap:10px;width:100%;min-height:48px;margin:0 0 12px;padding:0 14px;border-radius:14px;border:1px solid var(--line,#232327);background:var(--card,#161618);color:var(--mut,#a8a8a3);font:400 15px/1.3 inherit;text-align:left;cursor:pointer;-webkit-tap-highlight-color:transparent;touch-action:manipulation}',
    '.bzB-campo b{font-size:18px;color:var(--tx,#f3f3ef);font-weight:400;flex-shrink:0}',
    '.bzB{position:fixed;inset:0;z-index:100000;background:var(--bg,#0b0b0c);color:var(--tx,#f3f3ef);display:flex;flex-direction:column;height:100dvh;overscroll-behavior:contain}',
    '.bzB[hidden]{display:none}',
    '.bzB-top{display:flex;gap:8px;align-items:center;padding:calc(10px + env(safe-area-inset-top)) max(14px,env(safe-area-inset-right)) 10px max(14px,env(safe-area-inset-left));border-bottom:1px solid var(--line,#232327)}',
    '.bzB-top input{flex:1;min-width:0;height:46px;border-radius:12px;border:1px solid var(--line,#1b1b1e);background:var(--card,#161618);color:var(--tx,#f3f3ef);font-size:16px;padding:0 14px;caret-color:var(--gaffer,#ffd60a)}',
    '.bzB-top input:focus{outline:2px solid var(--gaffer,#ffd60a);outline-offset:1px}',
    '.bzB-x{flex-shrink:0;height:46px;padding:0 12px;border:0;background:transparent;color:var(--tx,#f3f3ef);font-size:15px;cursor:pointer}',
    '.bzB-res{flex:1;overflow-y:auto;overscroll-behavior:contain;padding:6px max(14px,env(safe-area-inset-right)) calc(24px + env(safe-area-inset-bottom)) max(14px,env(safe-area-inset-left))}',
    '.bzB-av{color:var(--mut,#a8a8a3);font-size:14px;line-height:1.5;padding:14px 2px}',
    '.bzB h3{margin:18px 0 6px;font:700 12px/1.2 inherit;letter-spacing:.06em;text-transform:uppercase;color:var(--mut,#a8a8a3)}',
    '.bzB-it{display:flex;align-items:center;gap:10px;min-height:52px;padding:8px 2px;border-bottom:1px solid var(--line,#161618)}',
    '.bzB-it a.bzB-ab{flex:1;min-width:0;color:inherit;text-decoration:none;display:block;-webkit-tap-highlight-color:transparent}',
    '.bzB-it a.bzB-ab:active{opacity:.6}',
    '.bzB-n{display:block;font-size:15px;line-height:1.3;overflow-wrap:anywhere}',
    '.bzB-cod{display:inline-block;padding:0 5px;border-radius:3px;background:var(--fita,#ffd60a);color:var(--marca,#111111);font:400 12px/1.4 Marcador,sans-serif;white-space:nowrap}',
    '.bzB-s{display:block;font-size:13px;line-height:1.35;color:var(--mut,#a8a8a3);margin-top:2px;font-variant-numeric:tabular-nums}',
    '.bzB-dt{flex-shrink:0;width:44px;text-align:center;font:700 13px/1.15 inherit;color:var(--gaffer,#ffd60a);font-variant-numeric:tabular-nums}',
    '.bzB-dt small{display:block;font-weight:400;color:var(--mut,#a8a8a3);font-size:11px;text-transform:uppercase}',
    '.bzB-ac{flex-shrink:0;display:flex;gap:6px}',
    '.bzB-ac a{min-width:44px;height:40px;padding:0 10px;border-radius:10px;border:1px solid var(--line,#1b1b1e);color:var(--tx,#f3f3ef);text-decoration:none;display:grid;place-items:center;font-size:13px}',
    '.bzB-st{flex-shrink:0;font-size:12px;white-space:nowrap;color:var(--mut,#a8a8a3)}',
    '.bzB mark{background:none;color:var(--gaffer,#ffd60a);font-weight:700}',
    '@media (hover:hover) and (pointer:fine){.bzB-it a.bzB-ab:hover .bzB-n{text-decoration:underline}.bzB-bt:hover,.bzB-campo:hover{border-color:var(--gaffer,#ffd60a)}}'
  ].join('\n');
  document.head.appendChild(css);

  var tela = document.createElement('div'); tela.className = 'bzB'; tela.hidden = true;
  tela.setAttribute('role', 'dialog'); tela.setAttribute('aria-modal', 'true'); tela.setAttribute('aria-label', 'Buscar');
  tela.innerHTML = '<div class="bzB-top"><input type="search" enterkeyhint="search" autocomplete="off" placeholder="Show, casa, contato ou ação" aria-label="Buscar show, casa, contato ou ação"><button type="button" class="bzB-x">Fechar</button></div><div class="bzB-res" aria-live="polite"></div>';
  var inp = tela.querySelector('input'), res = tela.querySelector('.bzB-res');
  var DICA = '<div class="bzB-av">Digite pelo menos 2 letras. Acha shows, casas, contatos e ações que você já pode ver.</div>';

  var empurrou = false, depois = null;
  function abrir() {
    if (!tela.isConnected) document.body.appendChild(tela);
    tela.hidden = false; document.documentElement.style.overflow = 'hidden';
    if (!inp.value) res.innerHTML = DICA;
    try { history.pushState({ bzB: 1 }, ''); empurrou = true; } catch (e) {}
    setTimeout(function () { inp.focus(); inp.select(); }, 30);
  }
  function some() { tela.hidden = true; document.documentElement.style.overflow = ''; }
  function fechar(fn) {
    if (empurrou) { depois = fn || null; empurrou = false; history.back(); }
    else { some(); if (fn) fn(); }
  }
  addEventListener('popstate', function () {
    if (tela.hidden) return;
    empurrou = false; some(); var f = depois; depois = null; if (f) setTimeout(f, 0);
  });
  tela.querySelector('.bzB-x').onclick = function () { fechar(); };
  tela.addEventListener('keydown', function (e) { if (e.key === 'Escape') fechar(); });

  // ---- busca ----
  var seq = 0, tmr = 0;
  inp.addEventListener('input', function () { clearTimeout(tmr); tmr = setTimeout(buscar, 260); });
  inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); clearTimeout(tmr); buscar(); inp.blur(); } });

  function post(fn, body, ms) {
    var ac = new AbortController(), t = setTimeout(function () { ac.abort(); }, ms || 9000);
    return fetch(F + fn, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify(Object.assign({ codigo: COD }, body)), signal: ac.signal })
      .then(function (r) { return r.json(); }).finally(function () { clearTimeout(t); });
  }

  function local(q) {
    var tk = nz(q).split(' ').filter(Boolean), hj = hoje();
    function bate(t) { t = nz(t); return tk.every(function (k) { return t.indexOf(k) >= 0; }); }
    var ss = ls('bzd_cache') || ls('bzd_ini_shows') || [];
    if (!Array.isArray(ss)) ss = ss.shows || [];
    var ach = ss.filter(function (s) { return s && s.data && bate(s.titulo + ' ' + (s.local || '')); });
    var fut = ach.filter(function (s) { return s.data >= hj; }).sort(function (a, b) { return a.data.localeCompare(b.data); });
    var pas = ach.filter(function (s) { return s.data < hj; }).sort(function (a, b) { return b.data.localeCompare(a.data); });
    var G = {};
    ss.forEach(function (s) {
      if (!s || !s.data || /^(ENSAIO|LEMBRETES)$/i.test(s.status || '')) return;
      var k = ck(s.titulo); if (k.length < 2) return;
      var p = String(s.titulo || '').replace(/\[[^\]]*\]/g, '').split(/\s[–—-]\s/);
      var g = G[k] || (G[k] = { k: k, nome: p[0].trim(), cidade: (p[1] || '').trim(), n: 0, ultimo: null, proximo: null });
      g.n++; if (s.data < hj) { if (!g.ultimo || s.data > g.ultimo) g.ultimo = s.data; } else if (!g.proximo || s.data < g.proximo) g.proximo = s.data;
    });
    var cs = (ls('bzd_cont') || []).filter(function (c) { return bate([c.nome, c.funcao, c.empresa, c.cidade].join(' ')); });
    var ac = ls('bzd_acoes'); ac = (ac && ac.acoes) || [];
    return {
      shows: fut.concat(pas).slice(0, 8),
      casas: Object.keys(G).map(function (k) { return G[k]; }).filter(function (g) { return bate(g.nome + ' ' + g.cidade); }).sort(function (a, b) { return b.n - a.n; }).slice(0, 6),
      contatos: cs.slice(0, 8),
      acoes: ac.filter(function (a) { return bate([a.acao, a.responsavel, a.tema, a.setor, a.codigo, '#' + (a.codigo || ''), String(a.codigo || '').replace('-', '')].join(' ')); }).slice(0, 8)
    };
  }

  function buscar() {
    var q = inp.value.trim(), n = ++seq;
    if (nz(q).length < 2) { res.innerHTML = DICA; return; }
    var L = local(q);
    desenha(q, L, 'busca');
    Promise.allSettled([post('bzd', { acao: 'buscar', q: q }), post('bzd-acoes', { acao: 'acoes_buscar', q: q })]).then(function (r) {
      if (n !== seq) return;
      var a = r[0].status === 'fulfilled' && r[0].value && !r[0].value.erro ? r[0].value : null;
      var b = r[1].status === 'fulfilled' && r[1].value && !r[1].value.erro ? r[1].value : null;
      if (!a && !b) { desenha(q, L, 'off'); return; }
      desenha(q, { shows: (a && a.shows) || L.shows, casas: (a && a.casas) || L.casas, contatos: (a && a.contatos) || L.contatos, acoes: (b && b.acoes) || L.acoes }, a && b ? '' : 'off');
    });
  }

  function marca(t, q) {
    var s = E(t), tk = nz(q).split(' ').filter(function (x) { return x.length >= 2; });
    if (!tk.length) return s;
    var base = nz(t);
    if (base.length !== String(t).length) return s;
    var on = new Array(base.length).fill(false);
    tk.forEach(function (k) { var i = base.indexOf(k); while (i >= 0) { for (var j = i; j < i + k.length; j++) on[j] = true; i = base.indexOf(k, i + k.length); } });
    var o = '', dentro = false, src = String(t);
    for (var i = 0; i < src.length; i++) { if (on[i] && !dentro) { o += '<mark>'; dentro = true; } if (!on[i] && dentro) { o += '</mark>'; dentro = false; } o += E(src[i]); }
    return o + (dentro ? '</mark>' : '');
  }

  function desenha(q, R, modo) {
    var h = '', hj = hoje();
    if (modo === 'off') h += '<div class="bzB-av">Sem sinal: mostrando o que está salvo no aparelho.</div>';
    if (R.shows && R.shows.length) {
      h += '<h3>Shows</h3>' + R.shows.map(function (s) {
        var p = String(s.data).split('-'), pas = s.data < hj;
        var st = String(s.status || '').toUpperCase();
        return '<div class="bzB-it"><span class="bzB-dt"' + (pas ? ' style="color:var(--mut,#a8a8a3)"' : '') + '>' + (+p[2]) + '<small>' + MES[+p[1] - 1] + (p[0] !== String(new Date().getFullYear()) ? ' ' + p[0].slice(2) : '') + '</small></span>' +
          '<a class="bzB-ab" href="agenda.html?show=' + encodeURIComponent(s.id) + '" data-show="' + E(s.id) + '"><span class="bzB-n">' + marca(s.titulo, q) + '</span>' +
          '<span class="bzB-s">' + E([s.local, s.inicio ? String(s.inicio).slice(0, 5) : '', st && st !== 'CONFIRMADO' ? st.toLowerCase() : ''].filter(Boolean).join(' · ')) + '</span></a></div>';
      }).join('');
    }
    if (R.casas && R.casas.length) {
      h += '<h3>Casas</h3>' + R.casas.map(function (g) {
        var sub = [g.cidade, g.n + (g.n === 1 ? ' show' : ' shows'), g.proximo ? 'próximo ' + dt(g.proximo) : g.ultimo ? 'último ' + dt(g.ultimo) : ''].filter(Boolean).join(' · ');
        return '<div class="bzB-it"><a class="bzB-ab" href="agenda.html?casa=' + encodeURIComponent(g.k) + '" data-casa="' + E(g.k) + '"><span class="bzB-n">' + marca(g.nome, q) + '</span><span class="bzB-s">' + E(sub) + '</span></a></div>';
      }).join('');
    }
    if (R.contatos && R.contatos.length) {
      h += '<h3>Contatos</h3>' + R.contatos.map(function (c) {
        var f = fone(c.telefone), sub = [c.funcao, c.empresa, c.cidade].filter(Boolean).join(' · ');
        return '<div class="bzB-it"><a class="bzB-ab" href="agenda.html?q=' + encodeURIComponent(c.nome || '') + '" data-q="' + E(c.nome || '') + '"><span class="bzB-n">' + marca(c.nome || 'Sem nome', q) + '</span>' + (sub ? '<span class="bzB-s">' + E(sub) + '</span>' : '') + '</a>' +
          (f ? '<span class="bzB-ac"><a href="tel:+' + f + '" aria-label="Ligar para ' + E(c.nome) + '">Ligar</a><a href="https://wa.me/' + f + '" target="_blank" rel="noopener" aria-label="WhatsApp de ' + E(c.nome) + '">Zap</a></span>' : '') + '</div>';
      }).join('');
    }
    if (R.acoes && R.acoes.length) {
      h += '<h3>Ações</h3>' + R.acoes.map(function (a) {
        var sub = [a.responsavel, a.prazo_data ? 'prazo ' + dt(a.prazo_data) : a.prazo || ''].filter(Boolean).join(' · ');
        return '<div class="bzB-it"><a class="bzB-ab" href="acoes.html#acao-' + encodeURIComponent(a.id) + '" data-acao="' + E(a.id) + '"><span class="bzB-n">' + (a.codigo ? '<b class="bzB-cod">' + E(a.codigo) + '</b> ' : '') + marca(a.acao, q) + '</span>' + (sub ? '<span class="bzB-s">' + E(sub) + '</span>' : '') + '</a><span class="bzB-st">' + E(a.status || '') + '</span></div>';
      }).join('');
    }
    if (!/<h3>/.test(h)) h += modo === 'busca' ? '<div class="bzB-av">Buscando…</div>' : '<div class="bzB-av">Nada encontrado para “' + E(q) + '”. Tente outra parte do nome.</div>';
    else if (modo === 'busca') h += '<div class="bzB-av">Buscando no servidor…</div>';
    res.innerHTML = h;
  }

  // abre o resultado na mesma tela quando dá, sem recarregar
  res.addEventListener('click', function (e) {
    var a = e.target.closest('a.bzB-ab'); if (!a) return;
    var d = a.dataset;
    if (naAgenda && d.show && typeof abrirShow === 'function' && typeof SHOWS !== 'undefined' && SHOWS.some(function (s) { return s.id === d.show; })) { e.preventDefault(); fechar(function () { abrirShow(d.show); }); return; }
    if (naAgenda && d.casa && window.bzAbrirCasa && typeof aba === 'function') { e.preventDefault(); fechar(function () { aba('contatos'); bzAbrirCasa(d.casa); scrollTo(0, 0); }); return; }
    if (naAgenda && d.q != null && typeof aba === 'function' && document.getElementById('busca')) { e.preventDefault(); fechar(function () { document.getElementById('busca').value = d.q; aba('contatos'); if (window.bzAbrirCasa) bzAbrirCasa(null); if (typeof rMapa === 'function') rMapa(); }); return; }
    if (nasAcoes && d.acao) { e.preventDefault(); fechar(function () { location.hash = 'acao-' + d.acao; }); return; }
    e.preventDefault(); var url = a.getAttribute('href'); fechar(function () { location.href = url; });
  });

  // ---- onde aparece ----
  function botoes() {
    var hd = document.querySelector('body > header, #app > header, header');
    if ((naAgenda || nasAcoes) && hd && !hd.querySelector('.bzB-bt')) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'bzB-bt'; b.setAttribute('aria-label', 'Buscar show, casa, contato ou ação'); b.textContent = '🔍';
      b.onclick = abrir;
      var q = hd.querySelector('#quem'); hd.insertBefore(b, q || null);
    }
    var home = document.getElementById('v-home');
    if (home && !home.querySelector('.bzB-campo')) {
      var c = document.createElement('button'); c.type = 'button'; c.className = 'bzB-campo';
      c.innerHTML = '<b aria-hidden="true">🔍</b><span>Buscar show, casa, contato ou ação</span>';
      c.onclick = abrir; home.insertBefore(c, home.firstChild);
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', botoes); else botoes();
  window.bzBuscar = abrir;
})();
