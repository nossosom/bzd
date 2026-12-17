/* BZD: viagens (avião, ônibus ou van), cartões de embarque, alertas de conflito e histórico do show (dez/2026).
   - Lançar: manda passagem (e-mail, PDF) ou os cartões de embarque de todo mundo; a IA lê e a produção confirma quem é quem.
   - Início: cada pessoa vê só o próprio cartão, até umas horas depois da partida. O servidor apaga cartões 7 dias depois do voo.
   - Show: voos do show, alertas de conflito e "quem mudou o quê". O admin vê os cartões de todos só quando toca em "Ver todos os cartões". */
(function () {
  var API = 'https://axbpgfktzmjtlntdhape.supabase.co/functions/v1/bzd';
  var MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  var SEM = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
  function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { return null; } }
  function E(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function J(k, d) { try { var x = JSON.parse(ls(k) || 'null'); return x == null ? d : x; } catch (e) { return d; } }
  function eu() { return J('bzd_eu', {}) || {}; }
  function admin() { return eu().papel === 'admin'; }
  var PDEF = { agenda: 2, lancar: 1 };
  function pode(k, n) { n = n || 1; if (typeof window.pode === 'function') return window.pode(k, n); if (admin()) return true; var p = J('bzd_perm', {}) || {}; return ((p[k] != null ? p[k] : PDEF[k]) || 0) >= n; }
  async function call(acao, d) {
    if (typeof window.api === 'function') return window.api(acao, d || {});
    var r = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify(Object.assign({ acao: acao, codigo: ls('bzd_cod') }, d || {})) });
    var j = await r.json().catch(function () { return { erro: 'Sem resposta do servidor' }; });
    if (j.erro) throw new Error(j.erro); return j;
  }
  function erroTx(e) { return e instanceof TypeError ? 'Sem internet agora. Tente de novo quando o sinal voltar.' : (e && e.message) || 'Algo deu errado.'; }
  function hojeBR(n) { return new Date(Date.now() - 3 * 36e5 + (n || 0) * 864e5).toISOString().slice(0, 10); }
  function dTx(d) { if (!d) return ''; var x = new Date(d + 'T12:00:00'); return SEM[x.getDay()] + ' ' + x.getDate() + ' ' + MES[x.getMonth()]; }
  function hTx(h) { var m = String(h || '').match(/^(\d{1,2}):(\d{2})/); return m ? (+m[1]) + 'h' + (m[2] !== '00' ? m[2] : '') : ''; }
  function rota(o, d) { return [o, d].filter(Boolean).join(' → '); }
  function shows() { return Array.isArray(window.SHOWS) ? window.SHOWS : (J('bzd_cache', []) || []); }
  function voos() { return J('bzd_voos', []) || []; }
  function plural(n, um, varios) { return n + ' ' + (n === 1 ? um : varios); }
  /* Viagem: avião, ônibus ou van. Só conta para shows fora do DF (a base). Sem estado no cadastro: não mostra */
  var MEIO = { aviao: ['✈️', 'Avião'], onibus: ['🚌', 'Ônibus'], van: ['🚐', 'Van'] };
  function meio(v) { return MEIO[v && v.meio] ? v.meio : 'aviao'; }
  function ico(v) { return MEIO[meio(v)][0]; }
  function nomeV(v) { return v.numero || [MEIO[meio(v)][1], v.cia].filter(Boolean).join(' · '); }
  function foraDF(s) { var u = s && typeof window.bzUfShow === 'function' ? window.bzUfShow(s) : ''; return !!u && u !== 'DF'; }

  var css = document.createElement('style');
  css.textContent = [
    '.bzVo{margin-top:18px}',
    '.bzVo h3,.bzHi summary{margin:0 0 8px;font:800 18px/1.2 "Arquivo",Arquivo,sans-serif;letter-spacing:.04em;text-transform:uppercase;color:var(--destL,#ffd60a)}',
    '.bzVo-v{padding:10px 0;border-bottom:1px solid var(--line,#161618)}',
    '.bzVo-v:last-of-type{border-bottom:0}',
    '.bzVo-t{display:flex;align-items:baseline;gap:8px;font-size:15px;line-height:1.35}',
    '.bzVo-t b{font-variant-numeric:tabular-nums;white-space:nowrap}',
    '.bzVo-t span{flex:1;min-width:0;overflow-wrap:anywhere}',
    '.bzVo-s{font-size:13px;color:var(--mut,#a8a8a3);line-height:1.45;margin-top:2px;font-variant-numeric:tabular-nums}',
    '.bzVo-p{font-size:13px;line-height:1.45;margin-top:4px;overflow-wrap:anywhere}',
    '.bzVo-a{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}',
    '.bzVo-b{min-height:44px;padding:0 14px;border-radius:10px;border:1px solid var(--line,#232327);background:transparent;color:inherit;font:600 14px Arquivo,sans-serif;cursor:pointer;touch-action:manipulation}',
    '.bzVo-b.pr{background:var(--fita,#ffd60a);border-color:var(--destL,#ffd60a);color:var(--marca,#111111);clip-path:var(--rasgoL)}',
    '.bzVo-x{flex-shrink:0;min-width:44px;min-height:36px;border:0;background:transparent;color:var(--mut,#a8a8a3);font-size:13px;cursor:pointer}',
    '.rsViaV .bzVo-v{padding:4px 0 12px}.rsViaV .bzVo-v+.bzVo-v{border-top:1px dashed var(--line,#232327);padding-top:12px}',
    '.bzVo-loc{display:inline-flex;flex-direction:column;align-items:flex-start;margin:0 0 10px;padding:8px 14px 9px;border:1px solid var(--line,#232327);border-radius:10px;background:#111;color:#ffd60a;border-color:#111;cursor:pointer;font:inherit;text-align:left;-webkit-tap-highlight-color:transparent}',
    '.bzVo-loc small{font:700 11px/1.2 Arquivo,sans-serif;letter-spacing:.09em;text-transform:uppercase;color:#a8a8a3}',
    '.bzVo-loc b{font:800 28px/1.1 Arquivo,sans-serif;letter-spacing:.16em;margin-top:3px;font-variant-numeric:tabular-nums}',
    '.bzVo-loc i{font-style:normal;font-size:11px;color:#a8a8a3;margin-top:2px}',
    '.bzVo-cart{display:block;margin-top:10px;border:1px solid var(--line,#232327);border-radius:12px;overflow:hidden;color:inherit;text-decoration:none;background:#fff}',
    '.bzVo-cart img{display:block;width:100%;max-height:260px;object-fit:contain;background:#fff}',
    '.bzVo-cart span{display:block;padding:8px 12px;font:600 13px Arquivo,sans-serif;background:var(--card,#161618);color:var(--tx,#f3f3ef)}',
    '.bzVo-cart.pdf,.bzVo-cart.sem{display:flex;align-items:center;gap:8px;min-height:48px;padding:0 12px;background:none;font:600 14px Arquivo,sans-serif}.bzVo-cart.pdf span{display:inline;padding:0;margin-left:auto;background:none;color:var(--destL,#ffd60a)}',
    '.rsViaV .bzVo-a{margin-top:4px}.rsViaV .bzVo-b{min-height:40px;font-size:13px}',
    '.bzVo-c{display:flex;align-items:center;gap:10px;padding:8px 0;border-top:1px solid var(--line,#161618)}',
    '.bzVo-c .nm{flex:1;min-width:0;font-size:14px;line-height:1.35;overflow-wrap:anywhere}',
    '.bzVo-c a{flex-shrink:0;color:var(--destL,#ffd60a);font-weight:700;font-size:14px;text-decoration:none;min-height:36px;display:inline-flex;align-items:center}',
    '.bzCf{border:1px solid var(--atc);background:rgba(255,176,32,.1);border-radius:12px;padding:10px 12px;margin:0 0 12px;font-size:14px;line-height:1.45}',
    '.bzCf b{color:#ffb36b}',
    '.bzCf div+div{margin-top:6px}',
    '.bzCf a{color:inherit}',
    '.bzHi{margin-top:18px}',
    '.bzHi summary{cursor:pointer;list-style:none;display:flex;align-items:center;gap:6px;min-height:44px}',
    '.bzHi summary::-webkit-details-marker{display:none}',
    '.bzHi summary::after{content:"▾";font-size:14px;color:var(--mut,#a8a8a3)}',
    '.bzHi[open] summary::after{content:"▴"}',
    '.bzHi-l{padding:8px 0;border-bottom:1px solid var(--line,#161618);font-size:14px;line-height:1.45;overflow-wrap:anywhere}',
    '.bzHi-l small{display:block;color:var(--mut,#a8a8a3);font-size:12px;font-variant-numeric:tabular-nums}',
    '.bzHi-l .q{white-space:pre-line;color:var(--mut,#c9c9c3)}',
    /* folha do Lançar */
    '.bzVF{position:fixed;inset:0;z-index:2147480000;background:var(--bg,#161618);overflow:auto;overscroll-behavior:contain;padding:max(14px,env(safe-area-inset-top)) 16px calc(24px + env(safe-area-inset-bottom))}',
    '.bzVF h2{margin:4px 0 6px;font:800 24px/1.15 "Arquivo",Arquivo,sans-serif;letter-spacing:.02em}',
    '.bzVF p.sub{font-size:14px;color:var(--mut,#a8a8a3);line-height:1.5;margin:0 0 12px}',
    '.bzVF textarea,.bzVF select{width:100%;box-sizing:border-box;font-size:16px;border-radius:10px;border:1px solid var(--line,#232327);background:var(--card,#161618);color:inherit;padding:10px}',
    '.bzVF textarea{min-height:110px}',
    '.bzVF-m{display:flex;gap:8px;flex-wrap:wrap;margin:6px 0 12px}.bzVF-m .bzVo-b{flex:1 1 0;min-width:0}.bzVF-m .bzVo-b[aria-pressed="true"]{background:var(--fita,#ffd60a);border-color:var(--destL,#ffd60a);color:var(--marca,#111111);clip-path:var(--rasgoL)}',
    '.bzVF select{min-height:44px}',
    '.bzVF .lb{display:block;font-size:13px;color:var(--mut,#a8a8a3);margin:14px 0 6px}',
    '.bzVF .bk{min-height:44px;border:0;background:transparent;color:var(--destL,#ffd60a);font:600 15px Arquivo,sans-serif;padding:0;cursor:pointer}',
    '.bzVF .arq{display:flex;align-items:center;gap:8px;font-size:14px;padding:6px 0;border-bottom:1px solid var(--line,#161618)}',
    '.bzVF .arq span{flex:1;min-width:0;overflow-wrap:anywhere}',
    '.bzVF .bx{border:1px solid var(--line,#232327);border-radius:12px;padding:10px 12px;margin-top:10px}',
    '.bzVF .ps{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:8px;align-items:center;margin-top:8px;font-size:14px}',
    '.bzVF .ps span{overflow-wrap:anywhere}',
    '.bzVF .msg{margin-top:10px;font-size:14px;line-height:1.45}',
    '.bzVF .msg.er{color:#ff7b7b}',
    '.bzVF .rodape{position:sticky;bottom:0;padding-top:12px;background:linear-gradient(transparent,var(--bg,#161618) 30%)}',
    '.bzVF .rodape .bzVo-b{width:100%}',
    '@media (hover:hover) and (pointer:fine){.bzVo-b:hover{border-color:var(--destL,#ffd60a)}}'
  ].join('');
  document.head.appendChild(css);

  /* ---------- conflitos ---------- */
  var FORA = /^(EXCLUIDO|CANCELADO|OUTROS)$/;
  function ativo(s) { return s && !FORA.test(String(s.status || '').toUpperCase()); }
  function cidade(s) {
    var t = String((s && s.titulo) || '') + ' | ' + String((s && s.local) || '');
    var m = t.match(/([A-Za-zÀ-ÿ'. ]{2,40})\s*\/\s*([A-Z]{2})\b/);
    return m ? m[1].trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '') + '/' + m[2] : '';
  }
  function min(h) { var m = String(h || '').match(/^(\d{1,2}):(\d{2})/); if (!m) return null; var v = +m[1] * 60 + +m[2]; return v < 6 * 60 ? v + 1440 : v; }
  function nomeShow(s) { return String((s && s.titulo) || 'show').split(/\s+[–-]\s+/)[0]; }
  function link(s) { return '<a href="#" onclick="abrirShow(\'' + E(s.id) + '\');return false">' + E(nomeShow(s)) + '</a>'; }
  /* devolve [{ids:[...], txt}] para os próximos 120 dias */
  function conflitos() {
    var h = hojeBR(), ate = hojeBR(120), L = shows().filter(function (s) { return ativo(s) && s.data >= h && s.data <= ate; });
    var porDia = {}, out = [];
    L.forEach(function (s) { (porDia[s.data] = porDia[s.data] || []).push(s); });
    Object.keys(porDia).forEach(function (d) {
      var l = porDia[d];
      for (var i = 0; i < l.length; i++) for (var k = i + 1; k < l.length; k++) {
        var a = l[i], b = l[k], ca = cidade(a), cb = cidade(b), ma = min(a.inicio), mb = min(b.inicio);
        if (ca && cb && ca !== cb) out.push({ ids: [a.id, b.id], dia: d, txt: dTx(d) + ': ' + link(a) + ' e ' + link(b) + ' são em cidades diferentes.' });
        else if (ma != null && mb != null && ma !== 0 && Math.abs(ma - mb) < 120) out.push({ ids: [a.id, b.id], dia: d, txt: dTx(d) + ': ' + link(a) + ' (' + hTx(a.inicio) + ') e ' + link(b) + ' (' + hTx(b.inicio) + ') começam com menos de 2h de diferença.' });
      }
    });
    var S = {};
    shows().forEach(function (s) { S[s.id] = s; });
    var V = voos().filter(function (v) { return v.data >= h && v.data <= ate && foraDF(S[v.show_id]); });
    /* mesma pessoa em duas viagens do mesmo dia para shows diferentes */
    var pv = {};
    V.forEach(function (v) { (v.pessoas || []).forEach(function (p) { var k = p.id + '|' + v.data; (pv[k] = pv[k] || []).push(v); }); });
    Object.keys(pv).forEach(function (k) {
      var l = pv[k].filter(function (v) { return v.show_id; }), ids = {};
      l.forEach(function (v) { ids[v.show_id] = 1; });
      var sids = Object.keys(ids);
      if (sids.length > 1) {
        var p = (l[0].pessoas || []).filter(function (x) { return x.id === +k.split('|')[0]; })[0] || {};
        out.push({ ids: sids, dia: l[0].data, txt: dTx(l[0].data) + ': ' + E(p.nome || 'alguém') + ' está em viagens para ' + sids.map(function (id) { return S[id] ? link(S[id]) : 'outro show'; }).join(' e ') + '.' });
      }
    });
    /* pessoa voando para o show A no dia do show B, em outra cidade */
    V.forEach(function (v) {
      var A = S[v.show_id]; if (!A) return;
      (porDia[v.data] || []).forEach(function (B) {
        if (B.id === A.id || A.data === B.data) return; var ca = cidade(A), cb = cidade(B); if (!ca || !cb || ca === cb) return;
        var n = (v.pessoas || []).map(function (p) { return p.nome; });
        if (!n.length) return;
        out.push({ ids: [A.id, B.id], dia: v.data, txt: dTx(v.data) + ': ' + E(n.slice(0, 3).join(', ') + (n.length > 3 ? ' e mais ' + (n.length - 3) : '')) + ' ' + (n.length === 1 ? 'viaja' : 'viajam') + ' para ' + link(A) + ' no dia de ' + link(B) + '. Confira o horário da viagem.' });
      });
    });
    var vis = {};
    return out.filter(function (c) { if (vis[c.txt]) return false; vis[c.txt] = 1; return true; }).sort(function (a, b) { return a.dia.localeCompare(b.dia); });
  }
  function cfAgenda() {
    var ag = document.getElementById('t-agenda'); if (!ag) return;
    var l = conflitos(), box = document.getElementById('bzCfAg');
    if (!l.length) { if (box) box.remove(); return; }
    var h = '<div><b>⚠️ ' + (l.length === 1 ? 'Confira 1 possível conflito' : 'Confira ' + l.length + ' possíveis conflitos') + '</b></div>' + l.slice(0, 4).map(function (c) { return '<div>' + c.txt + '</div>'; }).join('') + (l.length > 4 ? '<div>E mais ' + (l.length - 4) + '. Abra cada show para ver.</div>' : '');
    if (!box) { box = document.createElement('div'); box.id = 'bzCfAg'; box.className = 'bzCf'; box.setAttribute('role', 'status'); }
    if (box.dataset.h !== h) { box.dataset.h = h; box.innerHTML = h; }
    if (ag.firstElementChild !== box) ag.insertBefore(box, ag.firstChild);
  }

  /* ---------- show: viagem, conflitos e histórico ---------- */
  function vooLinha(v, editar) {
    var ps = (v.pessoas || []).map(function (p) { return p.nome; });
    return '<div class="bzVo-v"><div class="bzVo-t"><b>' + ico(v) + ' ' + E(nomeV(v)) + '</b><span>' + E(rota(v.origem, v.destino)) + '</span>' + (editar ? '<button type="button" class="bzVo-x" data-vx="' + v.id + '" aria-label="Apagar a viagem ' + E(nomeV(v)) + '">Apagar</button>' : '') + '</div>' +
      '<div class="bzVo-s">' + E([dTx(v.data), [hTx(v.partida), hTx(v.chegada)].filter(Boolean).join('–'), v.numero ? v.cia : '', v.localizador ? 'localizador ' + v.localizador : ''].filter(Boolean).join(' · ')) + '</div>' +
      '<div class="bzVo-p">' + (ps.length ? E(ps.join(', ')) : '<span class="bzVo-s">Ninguém da equipe ligado a esta viagem ainda.</span>') + '</div></div>';
  }
  /* uma viagem no Resumo: localizador em destaque (toque copia), trecho, quem vai e o cartão de embarque da própria pessoa */
  var CART_LIDO = 0;
  function meusCartoes(v) {
    var l = (J('bzd_cartoes', []) || []).filter(function (c) { return (c.voo_id === v.id || (!c.voo_id && c.show_id === v.show_id && c.numero === v.numero)) && vale(c); });
    return l.map(function (c) {
      var rot = 'Seu cartão de embarque' + (c.assento ? ' · assento ' + c.assento : '');
      if (!c.url) return '<div class="bzVo-cart sem">' + E(rot) + ' · abra com internet</div>';
      if (/pdf/i.test(c.tipo || '')) return '<a class="bzVo-cart pdf" href="' + E(c.url) + '" target="_blank" rel="noopener">🎫 ' + E(rot) + ' <span>abrir</span></a>';
      return '<a class="bzVo-cart" href="' + E(c.url) + '" target="_blank" rel="noopener" aria-label="' + E(rot) + ', abrir em tela cheia"><img src="' + E(c.url) + '" alt="' + E(rot) + '" loading="lazy"><span>' + E(rot) + '</span></a>';
    }).join('');
  }
  function vooBloco(v, editar) {
    var ps = (v.pessoas || []).map(function (p) { return p.nome; });
    return '<div class="bzVo-v">' +
      (v.localizador ? '<button type="button" class="bzVo-loc" data-vcp="' + E(v.localizador) + '" aria-label="Localizador ' + E(v.localizador) + '. Toque para copiar"><small>Localizador</small><b>' + E(v.localizador) + '</b><i>toque para copiar</i></button>' : '') +
      '<div class="bzVo-t"><b>' + ico(v) + ' ' + E(nomeV(v)) + '</b><span>' + E(rota(v.origem, v.destino)) + '</span>' + (editar ? '<button type="button" class="bzVo-x" data-vx="' + v.id + '" aria-label="Apagar a viagem ' + E(nomeV(v)) + '">Apagar</button>' : '') + '</div>' +
      '<div class="bzVo-s">' + E([dTx(v.data), [hTx(v.partida), hTx(v.chegada)].filter(Boolean).join('–'), v.numero ? v.cia : ''].filter(Boolean).join(' · ')) + '</div>' +
      '<div class="bzVo-p">' + (ps.length ? E(ps.join(', ')) : '<span class="bzVo-s">Ninguém da equipe ligado a esta viagem ainda.</span>') + '</div>' + meusCartoes(v) + '</div>';
  }
  async function buscaCartoes() {
    if (!ls('bzd_cod')) return;
    try { var j = await call('cartoes_meus'); var n = JSON.stringify(j.itens || []); if (n !== ls('bzd_cartoes')) { ls('bzd_cartoes', n); varre(); } } catch (e) { }
  }
  function montaShow(pa) {
    var id = pa.dataset.id, res = pa.closest('.shPane'); if (!res) return;
    var s = shows().filter(function (x) { return x.id === id; })[0];
    /* conflitos no topo do Resumo */
    var cf = conflitos().filter(function (c) { return c.ids.indexOf(id) >= 0; }), cb = res.querySelector('.bzCf');
    if (cf.length) { var hc = '<div><b>⚠️ Possível conflito</b></div>' + cf.map(function (c) { return '<div>' + c.txt + '</div>'; }).join(''); if (!cb) { cb = document.createElement('div'); cb.className = 'bzCf'; cb.setAttribute('role', 'status'); res.insertBefore(cb, res.firstChild); } if (cb.dataset.h !== hc) { cb.dataset.h = hc; cb.innerHTML = hc; } } else if (cb) cb.remove();
    /* viagem */
    var ed = pode('agenda', 2), L = voos().filter(function (v) { return v.show_id === id; });
    var slot = res.querySelector('.rsViaV[data-id]');
    if (slot) {
      var hs = L.length ? L.map(function (v) { return vooBloco(v, ed); }).join('') : '<p class="bzVo-s">' + (ed ? 'Nenhuma viagem lançada para este show.' : 'Nenhuma viagem lançada ainda.') + '</p>';
      hs += (ed || (admin() && L.some(function (v) { return meio(v) === 'aviao'; }))) ? '<div class="bzVo-a">' + (ed ? '<button type="button" class="bzVo-b" data-vlan="' + E(id) + '">＋ Lançar viagem</button>' : '') + (admin() && L.some(function (v) { return meio(v) === 'aviao'; }) ? '<button type="button" class="bzVo-b" data-vtodos="' + E(id) + '">Ver todos os cartões</button>' : '') + '</div><div class="bzVo-ct bzVo"></div>' : '';
      if (slot.dataset.h !== hs) { slot.dataset.h = hs; slot.innerHTML = hs; }
      if (!CART_LIDO) { CART_LIDO = 1; buscaCartoes(); }
    }
    var vb = res.querySelector('.bzVo:not(.bzVo-ct)');
    /* Viagem só aparece quando o show é em outro estado (base: DF). Sem estado no cadastro: não mostra */
    if (slot || !foraDF(s) || (!L.length && !ed)) { if (vb) vb.remove(); } else {
      var hv = '<h3>Viagem</h3>' + (L.length ? L.map(function (v) { return vooLinha(v, ed); }).join('') : '<p class="bzVo-s">Nenhuma viagem lançada para este show.</p>') +
        '<div class="bzVo-a">' + (ed ? '<button type="button" class="bzVo-b" data-vlan="' + E(id) + '">🧳 Lançar viagem (avião, ônibus ou van)</button>' : '') + (admin() && L.some(function (v) { return meio(v) === 'aviao'; }) ? '<button type="button" class="bzVo-b" data-vtodos="' + E(id) + '">Ver todos os cartões</button>' : '') + '</div><div class="bzVo-ct"></div>';
      if (!vb) { vb = document.createElement('div'); vb.className = 'bzVo'; pa.insertBefore(vb, pa.firstChild); }
      if (vb.dataset.h !== hv) { vb.dataset.h = hv; vb.innerHTML = hv; }
    }
    /* histórico, depois da pasta */
    if (!res.querySelector('.bzHi') && s) {
      var d = document.createElement('details'); d.className = 'bzHi'; d.dataset.id = id;
      d.innerHTML = '<summary>Histórico de mudanças</summary><div class="bzHi-b"><p class="bzVo-s">Carregando…</p></div>';
      d.addEventListener('toggle', function () { if (d.open) hist(d); });
      pa.appendChild(d);
    }
  }
  var CAMPO = { data: 'a data', inicio: 'o horário', fim: 'o horário de fim', titulo: 'o nome', local: 'o local', status: 'o status', hotel: 'o hotel', transporte: 'o transporte' };
  function vt(c, x) { x = String(x || ''); if (c === 'inicio' || c === 'fim') return hTx(x) || x; if (c === 'data') return x.split('-').reverse().join('/'); return x; }
  function histTx(r) {
    var q = '<b>' + E(r.quem || 'Alguém') + '</b> ';
    switch (r.campo) {
      case 'criado': return q + 'criou o show.';
      case 'excluido': return q + 'excluiu o show.';
      case 'lancar': return q + 'lançou com a IA:<div class="q">' + E(r.para) + '</div>';
      case 'pasta': return q + 'guardou no mural: ' + E(r.para) + '.';
      case 'voo': return q + 'lançou a viagem ' + E(r.para) + '.';
      case 'cartoes': return q + 'lançou ' + plural(+r.para || 0, 'cartão de embarque', 'cartões de embarque') + '.';
      case 'voo_excluido': return q + 'apagou a viagem ' + E(r.de) + '.';
      case 'equip': return q + 'mudou os equipamentos do contratante.' + (r.de ? '<div class="q">Antes: ' + E(r.de) + '</div>' : '') + (r.para ? '<div class="q">Agora: ' + E(r.para) + '</div>' : '');
      case 'limpeza': return q + 'organizou o texto com a IA.';
      case 'da_casa': return q + 'trouxe do show anterior nesta casa: ' + E(r.para) + '.';
      case 'info': return q + 'mudou as informações.' + (r.de ? '<div class="q">Tirou: ' + E(r.de) + '</div>' : '') + (r.para ? '<div class="q">Pôs: ' + E(r.para) + '</div>' : '');
    }
    var n = CAMPO[r.campo] || r.campo, de = vt(r.campo, r.de), pa = vt(r.campo, r.para);
    if (!de) return q + 'pôs ' + n + ': ' + E(pa) + '.';
    if (!pa) return q + 'tirou ' + n + ' (' + E(de) + ').';
    return q + 'mudou ' + n + ' de ' + E(de) + ' para ' + E(pa) + '.';
  }
  async function hist(d) {
    var b = d.querySelector('.bzHi-b');
    try {
      var j = await call('show_hist', { show_id: d.dataset.id }), it = j.itens || [];
      b.innerHTML = it.length ? it.map(function (r) { var t = new Date(r.quando); return '<div class="bzHi-l"><small>' + t.getDate() + ' ' + MES[t.getMonth()] + ' · ' + t.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) + '</small>' + histTx(r) + '</div>'; }).join('') : '<p class="bzVo-s">Nenhuma mudança registrada ainda. O histórico começa a contar a partir de agora.</p>';
    } catch (e) { b.innerHTML = '<p class="bzVo-s">' + E(erroTx(e)) + '</p>'; }
  }
  async function verTodos(bt) {
    var box = (bt.closest('.bzVo') || bt.closest('.rsViaV')).querySelector('.bzVo-ct'); bt.disabled = true; bt.textContent = 'Carregando…';
    try {
      var j = await call('cartoes_todos', { show_id: bt.dataset.vtodos }), it = j.itens || [];
      box.innerHTML = it.length ? it.map(function (c) { return '<div class="bzVo-c"><span class="nm">' + E(c.pessoa_nome) + ' · ' + E(c.numero) + (c.assento ? ' · ' + E(c.assento) : '') + '</span>' + (c.url ? '<a href="' + E(c.url) + '" target="_blank" rel="noopener">Abrir</a>' : '') + '<button type="button" class="bzVo-x" data-cx="' + c.id + '" aria-label="Apagar o cartão de ' + E(c.pessoa_nome) + '">Apagar</button></div>'; }).join('') : '<p class="bzVo-s">Nenhum cartão de embarque lançado para este show.</p>';
      bt.textContent = 'Esconder os cartões'; bt.dataset.aberto = '1';
    } catch (e) { box.innerHTML = '<p class="bzVo-s">' + E(erroTx(e)) + '</p>'; bt.textContent = 'Ver todos os cartões'; }
    bt.disabled = false;
  }
  async function recarregar() { if (typeof window.carregar === 'function') { try { await window.carregar(); } catch (e) { } } varre(); }

  document.addEventListener('click', async function (e) {
    var cp = e.target.closest && e.target.closest('[data-vcp]');
    if (cp) { var txl = cp.dataset.vcp, i = cp.querySelector('i'); try { await navigator.clipboard.writeText(txl); if (i) { i.textContent = 'copiado'; setTimeout(function () { i.textContent = 'toque para copiar'; }, 1600); } } catch (er) { if (i) i.textContent = txl; } return; }
    var t = e.target.closest && e.target.closest('[data-vlan],[data-vtodos],[data-vx],[data-cx],#bzVoLan');
    if (!t) return;
    if (t.id === 'bzVoLan') return folha('');
    if (t.dataset.vlan != null) return folha(t.dataset.vlan);
    if (t.dataset.vtodos != null) { if (t.dataset.aberto) { (t.closest('.bzVo') || t.closest('.rsViaV')).querySelector('.bzVo-ct').innerHTML = ''; delete t.dataset.aberto; t.textContent = 'Ver todos os cartões'; return; } return verTodos(t); }
    if (t.dataset.vx) {
      if (!confirm('Apagar esta viagem e os cartões de embarque dela? A viagem some do show para toda a equipe.')) return;
      t.disabled = true; try { await call('voo_excluir', { id: +t.dataset.vx }); await recarregar(); } catch (er) { alert(erroTx(er)); t.disabled = false; }
      return;
    }
    if (t.dataset.cx) {
      if (!confirm('Apagar este cartão de embarque?')) return;
      t.disabled = true; try { await call('cartao_excluir', { id: +t.dataset.cx }); t.closest('.bzVo-c').remove(); } catch (er) { alert(erroTx(er)); t.disabled = false; }
    }
  });

  /* ---------- folha: lançar viagem (avião, ônibus ou van) ---------- */
  var F = null;
  function lerArq(f) {
    return new Promise(function (ok, no) {
      var r = new FileReader();
      r.onload = function () {
        var b64 = String(r.result).split(',')[1] || '', mime = f.type || (/\.pdf$/i.test(f.name) ? 'application/pdf' : 'image/jpeg');
        if (/^image\//.test(mime) && f.size > 3.5e6) {
          var im = new Image(); im.onload = function () { var k = Math.min(1, 2400 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); ok({ nome: f.name, mime: 'image/jpeg', b64: c.toDataURL('image/jpeg', .9).split(',')[1] }); };
          im.onerror = function () { ok({ nome: f.name, mime: mime, b64: b64 }); }; im.src = r.result; return;
        }
        ok({ nome: f.name, mime: mime, b64: b64 });
      };
      r.onerror = no; r.readAsDataURL(f);
    });
  }
  function fecha() { if (F && F.el) F.el.remove(); F = null; document.body.style.overflow = ''; }
  function folha(showId) {
    fecha();
    F = { show: showId || '', meio: 'aviao', arqs: [], res: null, el: document.createElement('div') };
    F.el.className = 'bzVF'; F.el.setAttribute('role', 'dialog'); F.el.setAttribute('aria-modal', 'true'); F.el.setAttribute('aria-label', 'Lançar viagem');
    document.body.appendChild(F.el); document.body.style.overflow = 'hidden';
    passo1();
  }
  function passo1() {
    F.el.innerHTML = '<button type="button" class="bk" data-f="fechar">‹ Voltar</button><h2>Lançar viagem</h2>' +
      '<div class="lb">Como a equipe vai?</div><div class="bzVF-m" role="group" aria-label="Meio de transporte">' + Object.keys(MEIO).map(function (k) { return '<button type="button" class="bzVo-b" data-f="meio" data-m="' + k + '" aria-pressed="' + (F.meio === k) + '">' + MEIO[k][0] + ' ' + MEIO[k][1] + '</button>'; }).join('') + '</div>' +
      '<p class="sub">Mande o PDF ou o print da passagem, ou os cartões de embarque de todo mundo de uma vez. Também dá para colar o texto do e-mail da companhia ou da mensagem da van. A IA lê a viagem, o horário e quem vai, e você confere antes de salvar. Cartão de embarque é só de avião, e cada pessoa vê só o seu em Com você.</p>' +
      '<input type="file" id="bzVFa" accept="application/pdf,image/*" multiple hidden>' +
      '<button type="button" class="bzVo-b" data-f="arq" style="width:100%">📎 Escolher PDFs ou fotos</button><div id="bzVFl"></div>' +
      '<label class="lb" for="bzVFt">Ou cole aqui o texto da passagem ou da mensagem</label><textarea id="bzVFt" placeholder="Ex.: Confirmação da reserva G3… ou: Van sai do hotel às 14h para Goiânia…"></textarea>' +
      '<div class="msg" id="bzVFm" role="status"></div><div class="rodape"><button type="button" class="bzVo-b pr" data-f="ler">Ler com a IA</button></div>';
    F.el.querySelector('#bzVFa').addEventListener('change', async function () {
      var fs = Array.prototype.slice.call(this.files || []); this.value = '';
      for (var i = 0; i < fs.length && F.arqs.length < 8; i++) { if (fs[i].size > 9e6) { msg('O arquivo ' + fs[i].name + ' passou de 9 MB. Mande um print do cartão.', 1); continue; } try { F.arqs.push(await lerArq(fs[i])); } catch (e) { } }
      lista();
    });
    lista();
  }
  function lista() { var l = F.el.querySelector('#bzVFl'); if (!l) return; l.innerHTML = F.arqs.map(function (a, i) { return '<div class="arq"><span>' + (a.mime === 'application/pdf' ? '📄 ' : '🖼️ ') + E(a.nome) + '</span><button type="button" class="bzVo-x" data-f="tira" data-i="' + i + '">Tirar</button></div>'; }).join(''); }
  function msg(t, er) { var m = F && F.el.querySelector('#bzVFm'); if (m) { m.textContent = t || ''; m.className = 'msg' + (er ? ' er' : ''); } }
  async function ler(bt) {
    var tx = (F.el.querySelector('#bzVFt') || {}).value || '';
    if (!F.arqs.length && !tx.trim()) return msg('Escolha um arquivo ou cole o texto da viagem.', 1);
    F.texto = tx; bt.disabled = true; bt.textContent = 'Lendo… pode levar uns segundos'; msg('');
    try { F.res = await call('voos_ler', { texto: tx, arquivos: F.arqs, meio: F.meio }); if (!F.show && F.res.show_id) F.show = F.res.show_id; passo2(); }
    catch (e) { msg(erroTx(e), 1); bt.disabled = false; bt.textContent = 'Ler com a IA'; }
  }
  function selPessoa(attr, val) {
    var eq = (F.res.equipe || []);
    return '<select ' + attr + ' aria-label="Quem é da equipe"><option value="">Não é da equipe</option>' + eq.map(function (p) { return '<option value="' + p.id + '"' + (+val === p.id ? ' selected' : '') + '>' + E(p.nome) + '</option>'; }).join('') + '</select>';
  }
  function passo2() {
    var r = F.res, V = r.voos || [], C = r.cartoes || [];
    var sh = (r.shows || []).map(function (s) { return '<option value="' + E(s.id) + '"' + (s.id === F.show ? ' selected' : '') + '>' + E(dTx(s.data) + ' · ' + nomeShow(s)) + '</option>'; }).join('');
    if (F.show && !(r.shows || []).some(function (s) { return s.id === F.show; })) { var s0 = shows().filter(function (s) { return s.id === F.show; })[0]; if (s0) sh = '<option value="' + E(s0.id) + '" selected>' + E(dTx(s0.data) + ' · ' + nomeShow(s0)) + '</option>' + sh; }
    var h = '<button type="button" class="bk" data-f="volta">‹ Voltar</button><h2>Confira antes de salvar</h2>';
    if (!V.length && !C.length) h += '<p class="sub">Não achei viagem nem cartão de embarque nesses arquivos. Confira se é a passagem certa ou mande um print mais nítido.</p>';
    else {
      h += '<label class="lb" for="bzVFs">Para qual show é essa viagem?</label><select id="bzVFs"><option value="">Nenhum show (só a viagem)</option>' + sh + '</select>';
      if (V.length) h += '<div class="lb">' + plural(V.length, 'viagem', 'viagens') + '</div>' + V.map(function (v, i) {
        return '<div class="bx"><div class="bzVo-t"><b>' + ico(v) + ' ' + E(nomeV(v)) + '</b><span>' + E(rota(v.origem, v.destino)) + '</span></div><div class="ps"><span>Meio</span><select data-vm="' + i + '" aria-label="Meio de transporte">' + Object.keys(MEIO).map(function (k) { return '<option value="' + k + '"' + (meio(v) === k ? ' selected' : '') + '>' + MEIO[k][1] + '</option>'; }).join('') + '</select></div><div class="bzVo-s">' + E([dTx(v.data), [hTx(v.partida), hTx(v.chegada)].filter(Boolean).join('–'), v.numero ? v.cia : '', v.localizador ? 'localizador ' + v.localizador : ''].filter(Boolean).join(' · ')) + '</div>' +
          ((v.passageiros || []).length ? (v.passageiros || []).map(function (p, k) { return '<div class="ps"><span>' + E(p.nome) + '</span>' + selPessoa('data-vp="' + i + '-' + k + '"', p.pessoa_id) + '</div>'; }).join('') : '<p class="bzVo-s">' + (meio(v) === 'aviao' ? 'A passagem não mostra os nomes. Os cartões de embarque ligam as pessoas ao voo.' : 'A mensagem não mostra os nomes.') + '</p>') + '</div>';
      }).join('');
      if (C.length) h += '<div class="lb">' + plural(C.length, 'cartão de embarque', 'cartões de embarque') + ' · cada pessoa vê só o seu</div>' + C.map(function (c, i) {
        return '<div class="bx"><div class="bzVo-t"><b>🎫 ' + E(c.passageiro || 'Sem nome') + '</b></div><div class="bzVo-s">' + E([c.numero, rota(c.origem, c.destino), dTx(c.data), hTx(c.partida), c.assento ? 'assento ' + c.assento : ''].filter(Boolean).join(' · ')) + '</div><div class="ps"><span>É de</span>' + selPessoa('data-cp="' + i + '"', c.pessoa_id) + '</div></div>';
      }).join('');
    }
    h += '<div class="msg" id="bzVFm" role="status"></div>' + ((V.length || C.length) ? '<div class="rodape"><button type="button" class="bzVo-b pr" data-f="salvar">Salvar</button></div>' : '');
    F.el.innerHTML = h; F.el.scrollTop = 0;
  }
  async function salvar(bt) {
    var r = F.res, el = F.el;
    var V = (r.voos || []).map(function (v, i) { var sm = el.querySelector('[data-vm="' + i + '"]'); return Object.assign({}, v, { meio: sm ? sm.value : meio(v), passageiros: (v.passageiros || []).map(function (p, k) { var s = el.querySelector('[data-vp="' + i + '-' + k + '"]'); return { nome: p.nome, pessoa_id: s && s.value ? +s.value : null }; }) }); });
    var C = (r.cartoes || []).map(function (c, i) { var s = el.querySelector('[data-cp="' + i + '"]'); return Object.assign({}, c, { pessoa_id: s && s.value ? +s.value : null }); });
    var sem = C.filter(function (c) { return !c.pessoa_id; }).length;
    if (sem && !confirm(plural(sem, 'cartão está', 'cartões estão') + ' como "Não é da equipe" e não ' + (sem === 1 ? 'vai' : 'vão') + ' para ninguém. Salvar mesmo assim?')) return;
    var sid = (el.querySelector('#bzVFs') || {}).value || '';
    bt.disabled = true; bt.textContent = 'Salvando…'; msg('');
    try {
      var j = await call('voos_salvar', { show_id: sid || null, voos: V, cartoes: C.filter(function (c) { return c.pessoa_id; }) });
      el.innerHTML = '<h2>Pronto</h2><p class="sub">Salvei ' + plural(j.voos || 0, 'viagem', 'viagens') + (j.cartoes ? ' e ' + plural(j.cartoes, 'cartão de embarque', 'cartões de embarque') + '. Cada pessoa já vê o seu em Com você. Os cartões somem depois do voo e são apagados 7 dias depois' : '') + '.</p><div class="rodape"><button type="button" class="bzVo-b pr" data-f="fechar">Fechar</button></div>';
      recarregar();
    } catch (e) { msg(erroTx(e), 1); bt.disabled = false; bt.textContent = 'Salvar'; }
  }
  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('.bzVF [data-f]'); if (!t || !F) return;
    var f = t.dataset.f;
    if (f === 'fechar') fecha();
    else if (f === 'arq') F.el.querySelector('#bzVFa').click();
    else if (f === 'tira') { F.arqs.splice(+t.dataset.i, 1); lista(); }
    else if (f === 'ler') ler(t);
    else if (f === 'volta') { var a = F.arqs, tx = F.texto; passo1(); F.arqs = a; lista(); F.el.querySelector('#bzVFt').value = tx || ''; }
    else if (f === 'salvar') salvar(t);
    else if (f === 'meio') { F.meio = t.dataset.m; Array.prototype.forEach.call(F.el.querySelectorAll('[data-f="meio"]'), function (b) { b.setAttribute('aria-pressed', String(b === t)); }); }
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && F) fecha(); });

  /* botão no Lançar */
  function botaoLancar() {
    var l = document.querySelector('#t-lancar .card'); if (!l || document.getElementById('bzVoLan') || !pode('agenda', 2)) return;
    var b = document.createElement('button'); b.type = 'button'; b.id = 'bzVoLan'; b.className = 'btn sec'; b.textContent = '🧳 Viagem: avião, ônibus ou van';
    var ref = l.querySelector('#fRider'); ref = ref && ref.nextElementSibling;
    if (ref && ref.nextSibling) l.insertBefore(b, ref.nextSibling); else l.appendChild(b);
  }

  /* ---------- Início: o cartão de embarque da própria pessoa ---------- */
  function vale(c) { var t = c.partida ? Date.parse(c.data + 'T' + c.partida + ':00-03:00') + 3 * 36e5 : Date.parse(c.data + 'T23:59:00-03:00'); return !isNaN(t) && Date.now() < t; }
  function inicio(it) {
    if (!document.getElementById('v-home') || typeof window.bzPendL !== 'function') return;
    var l = (it || []).filter(vale);
    if (!l.length) { Array.prototype.slice.call(document.querySelectorAll('.bzCeRow')).forEach(function (el) { el.remove(); }); return; }
    var L = window.bzPendL(); if (!L) return;
    var ids = {}, els = [];
    l.forEach(function (c) {
      var id = 'bzCe-' + c.id; ids[id] = 1;
      var el = document.getElementById(id);
      if (!el) { el = document.createElement('a'); el.id = id; el.className = 'hmRow bzCeRow'; el.rel = 'noopener'; }
      if (c.url) { el.href = c.url; el.target = '_blank'; } else { el.href = '#'; el.removeAttribute('target'); }
      var sub = [rota(c.origem, c.destino), dTx(c.data), hTx(c.partida), c.assento ? 'assento ' + c.assento : ''].filter(Boolean).join(' · ') + (c.url ? '' : ' · abra com internet');
      var h = '<span class="hmRx"><span class="hmRt">✈️ Cartão de embarque · ' + E(c.numero) + '</span><span class="hmRs">' + E(sub) + '</span></span>';
      if (el.dataset.h !== h) { el.dataset.h = h; el.innerHTML = h; }
      els.push(el);
    });
    Array.prototype.slice.call(L.querySelectorAll('.bzCeRow')).forEach(function (el) { if (!ids[el.id]) el.remove(); });
    /* depois do checklist e das Ações, que o Início mantém no topo de "Com você" */
    var ref = null;['hmCkRow', 'hmAcRow'].forEach(function (k) { var x = document.getElementById(k); if (x && x.parentNode === L) ref = x; });
    var antes = ref ? ref.nextSibling : L.firstChild;
    els.forEach(function (el) { if (el !== antes) L.insertBefore(el, antes); antes = el.nextSibling; });
    var box = document.getElementById('hmPend'); if (box) box.hidden = false;
  }
  async function meus() {
    if (!document.getElementById('v-home') || !ls('bzd_cod')) return;
    inicio(J('bzd_cartoes', []));
    try { var j = await call('cartoes_meus'); ls('bzd_cartoes', JSON.stringify(j.itens || [])); inicio(j.itens || []); } catch (e) { }
  }

  function varre() {
    botaoLancar(); cfAgenda();
    var pa = document.querySelectorAll('#t-show .bzFim[data-id]');
    for (var i = 0; i < pa.length; i++) montaShow(pa[i]);
    if (document.getElementById('v-home')) inicio(J('bzd_cartoes', []));
  }
  var agendado = 0;
  new MutationObserver(function () { if (agendado) return; agendado = 1; requestAnimationFrame(function () { agendado = 0; varre(); }); }).observe(document.body, { childList: true, subtree: true });
  addEventListener('bzvoos', varre);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) meus(); });
  varre(); meus();
})();
