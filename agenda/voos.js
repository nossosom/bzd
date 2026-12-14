/* BZD: voos, cartões de embarque, alertas de conflito e histórico do show (dez/2026).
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
    var r = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({ acao: acao, codigo: ls('bzd_cod') }, d || {})) });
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

  var css = document.createElement('style');
  css.textContent = [
    '.bzVo{margin-top:18px}',
    '.bzVo h3,.bzHi summary{margin:0 0 8px;font:800 18px/1.2 "Barlow Condensed",Inter,sans-serif;letter-spacing:.04em;text-transform:uppercase;color:var(--gaffer,#fdbe00)}',
    '.bzVo-v{padding:10px 0;border-bottom:1px solid var(--line,#2a2a2a)}',
    '.bzVo-v:last-of-type{border-bottom:0}',
    '.bzVo-t{display:flex;align-items:baseline;gap:8px;font-size:15px;line-height:1.35}',
    '.bzVo-t b{font-variant-numeric:tabular-nums;white-space:nowrap}',
    '.bzVo-t span{flex:1;min-width:0;overflow-wrap:anywhere}',
    '.bzVo-s{font-size:13px;color:var(--mut,#aaa);line-height:1.45;margin-top:2px;font-variant-numeric:tabular-nums}',
    '.bzVo-p{font-size:13px;line-height:1.45;margin-top:4px;overflow-wrap:anywhere}',
    '.bzVo-a{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}',
    '.bzVo-b{min-height:44px;padding:0 14px;border-radius:10px;border:1px solid var(--line,#333);background:transparent;color:inherit;font:600 14px Inter,sans-serif;cursor:pointer;touch-action:manipulation}',
    '.bzVo-b.pr{background:var(--gaffer,#fdbe00);border-color:var(--gaffer,#fdbe00);color:#111}',
    '.bzVo-x{flex-shrink:0;min-width:44px;min-height:36px;border:0;background:transparent;color:var(--mut,#aaa);font-size:13px;cursor:pointer}',
    '.bzVo-c{display:flex;align-items:center;gap:10px;padding:8px 0;border-top:1px solid var(--line,#2a2a2a)}',
    '.bzVo-c .nm{flex:1;min-width:0;font-size:14px;line-height:1.35;overflow-wrap:anywhere}',
    '.bzVo-c a{flex-shrink:0;color:var(--gaffer,#fdbe00);font-weight:700;font-size:14px;text-decoration:none;min-height:36px;display:inline-flex;align-items:center}',
    '.bzCf{border:1px solid #ff9f43;background:rgba(255,159,67,.1);border-radius:12px;padding:10px 12px;margin:0 0 12px;font-size:14px;line-height:1.45}',
    '.bzCf b{color:#ffb36b}',
    '.bzCf div+div{margin-top:6px}',
    '.bzCf a{color:inherit}',
    '.bzHi{margin-top:18px}',
    '.bzHi summary{cursor:pointer;list-style:none;display:flex;align-items:center;gap:6px;min-height:44px}',
    '.bzHi summary::-webkit-details-marker{display:none}',
    '.bzHi summary::after{content:"▾";font-size:14px;color:var(--mut,#aaa)}',
    '.bzHi[open] summary::after{content:"▴"}',
    '.bzHi-l{padding:8px 0;border-bottom:1px solid var(--line,#2a2a2a);font-size:14px;line-height:1.45;overflow-wrap:anywhere}',
    '.bzHi-l small{display:block;color:var(--mut,#aaa);font-size:12px;font-variant-numeric:tabular-nums}',
    '.bzHi-l .q{white-space:pre-line;color:var(--mut,#bbb)}',
    /* folha do Lançar */
    '.bzVF{position:fixed;inset:0;z-index:2147480000;background:var(--bg,#0d0d0f);overflow:auto;overscroll-behavior:contain;padding:max(14px,env(safe-area-inset-top)) 16px calc(24px + env(safe-area-inset-bottom))}',
    '.bzVF h2{margin:4px 0 6px;font:800 24px/1.15 "Barlow Condensed",Inter,sans-serif;letter-spacing:.02em}',
    '.bzVF p.sub{font-size:14px;color:var(--mut,#aaa);line-height:1.5;margin:0 0 12px}',
    '.bzVF textarea,.bzVF select{width:100%;box-sizing:border-box;font-size:16px;border-radius:10px;border:1px solid var(--line,#333);background:var(--card,#1b1a18);color:inherit;padding:10px}',
    '.bzVF textarea{min-height:110px}',
    '.bzVF select{min-height:44px}',
    '.bzVF .lb{display:block;font-size:13px;color:var(--mut,#aaa);margin:14px 0 6px}',
    '.bzVF .bk{min-height:44px;border:0;background:transparent;color:var(--gaffer,#fdbe00);font:600 15px Inter,sans-serif;padding:0;cursor:pointer}',
    '.bzVF .arq{display:flex;align-items:center;gap:8px;font-size:14px;padding:6px 0;border-bottom:1px solid var(--line,#2a2a2a)}',
    '.bzVF .arq span{flex:1;min-width:0;overflow-wrap:anywhere}',
    '.bzVF .bx{border:1px solid var(--line,#333);border-radius:12px;padding:10px 12px;margin-top:10px}',
    '.bzVF .ps{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:8px;align-items:center;margin-top:8px;font-size:14px}',
    '.bzVF .ps span{overflow-wrap:anywhere}',
    '.bzVF .msg{margin-top:10px;font-size:14px;line-height:1.45}',
    '.bzVF .msg.er{color:#ff7b7b}',
    '.bzVF .rodape{position:sticky;bottom:0;padding-top:12px;background:linear-gradient(transparent,var(--bg,#0d0d0f) 30%)}',
    '.bzVF .rodape .bzVo-b{width:100%}',
    /* Início */
    '#bzCe{text-align:left}',
    '#bzCe .hmSec{margin-bottom:6px}',
    '.bzCe-r{display:flex;align-items:center;gap:12px;padding:12px 14px;border-radius:14px;background:var(--card,#1b1a18);border:1px solid var(--gaffer,#fdbe00);color:inherit;text-decoration:none;margin-bottom:8px}',
    '.bzCe-r .ic{flex-shrink:0;font-size:24px}',
    '.bzCe-r .tx{flex:1;min-width:0}',
    '.bzCe-r .t{display:block;font-weight:700;font-size:16px;line-height:1.3;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}',
    '.bzCe-r .s{display:block;font-size:13px;color:var(--mut,#aaa);line-height:1.4;font-variant-numeric:tabular-nums}',
    '.bzCe-r .ab{flex-shrink:0;font-weight:800;color:var(--gaffer,#fdbe00);font-size:14px}',
    '@media (hover:hover) and (pointer:fine){.bzVo-b:hover{border-color:var(--gaffer,#fdbe00)}}'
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
    var V = voos().filter(function (v) { return v.data >= h && v.data <= ate; }), S = {};
    shows().forEach(function (s) { S[s.id] = s; });
    /* mesma pessoa em dois voos do mesmo dia para shows diferentes */
    var pv = {};
    V.forEach(function (v) { (v.pessoas || []).forEach(function (p) { var k = p.id + '|' + v.data; (pv[k] = pv[k] || []).push(v); }); });
    Object.keys(pv).forEach(function (k) {
      var l = pv[k].filter(function (v) { return v.show_id; }), ids = {};
      l.forEach(function (v) { ids[v.show_id] = 1; });
      var sids = Object.keys(ids);
      if (sids.length > 1) {
        var p = (l[0].pessoas || []).filter(function (x) { return x.id === +k.split('|')[0]; })[0] || {};
        out.push({ ids: sids, dia: l[0].data, txt: dTx(l[0].data) + ': ' + E(p.nome || 'alguém') + ' está em voos para ' + sids.map(function (id) { return S[id] ? link(S[id]) : 'outro show'; }).join(' e ') + '.' });
      }
    });
    /* pessoa voando para o show A no dia do show B, em outra cidade */
    V.forEach(function (v) {
      var A = S[v.show_id]; if (!A) return;
      (porDia[v.data] || []).forEach(function (B) {
        if (B.id === A.id || A.data === B.data) return; var ca = cidade(A), cb = cidade(B); if (!ca || !cb || ca === cb) return;
        var n = (v.pessoas || []).map(function (p) { return p.nome; });
        if (!n.length) return;
        out.push({ ids: [A.id, B.id], dia: v.data, txt: dTx(v.data) + ': ' + E(n.slice(0, 3).join(', ') + (n.length > 3 ? ' e mais ' + (n.length - 3) : '')) + ' ' + (n.length === 1 ? 'voa' : 'voam') + ' para ' + link(A) + ' no dia de ' + link(B) + '. Confira o horário do voo.' });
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

  /* ---------- show: voos, conflitos e histórico ---------- */
  function vooLinha(v, editar) {
    var ps = (v.pessoas || []).map(function (p) { return p.nome; });
    return '<div class="bzVo-v"><div class="bzVo-t"><b>✈️ ' + E(v.numero) + '</b><span>' + E(rota(v.origem, v.destino)) + '</span>' + (editar ? '<button type="button" class="bzVo-x" data-vx="' + v.id + '" aria-label="Apagar o voo ' + E(v.numero) + '">Apagar</button>' : '') + '</div>' +
      '<div class="bzVo-s">' + E([dTx(v.data), [hTx(v.partida), hTx(v.chegada)].filter(Boolean).join('–'), v.cia, v.localizador ? 'localizador ' + v.localizador : ''].filter(Boolean).join(' · ')) + '</div>' +
      '<div class="bzVo-p">' + (ps.length ? E(ps.join(', ')) : '<span class="bzVo-s">Ninguém da equipe ligado a este voo ainda.</span>') + '</div></div>';
  }
  function montaShow(pa) {
    var id = pa.dataset.id, res = pa.closest('.shPane'); if (!res) return;
    var s = shows().filter(function (x) { return x.id === id; })[0];
    /* conflitos no topo do Resumo */
    var cf = conflitos().filter(function (c) { return c.ids.indexOf(id) >= 0; }), cb = res.querySelector('.bzCf');
    if (cf.length) { var hc = '<div><b>⚠️ Possível conflito</b></div>' + cf.map(function (c) { return '<div>' + c.txt + '</div>'; }).join(''); if (!cb) { cb = document.createElement('div'); cb.className = 'bzCf'; cb.setAttribute('role', 'status'); res.insertBefore(cb, res.firstChild); } if (cb.dataset.h !== hc) { cb.dataset.h = hc; cb.innerHTML = hc; } } else if (cb) cb.remove();
    /* voos */
    var ed = pode('agenda', 2), L = voos().filter(function (v) { return v.show_id === id; });
    var vb = res.querySelector('.bzVo');
    if (!L.length && !ed) { if (vb) vb.remove(); } else {
      var hv = '<h3>Voos</h3>' + (L.length ? L.map(function (v) { return vooLinha(v, ed); }).join('') : '<p class="bzVo-s">Nenhum voo lançado para este show.</p>') +
        '<div class="bzVo-a">' + (ed ? '<button type="button" class="bzVo-b" data-vlan="' + E(id) + '">✈️ Lançar passagem ou cartões</button>' : '') + (admin() && L.length ? '<button type="button" class="bzVo-b" data-vtodos="' + E(id) + '">Ver todos os cartões</button>' : '') + '</div><div class="bzVo-ct"></div>';
      if (!vb) { vb = document.createElement('div'); vb.className = 'bzVo'; pa.parentNode.insertBefore(vb, pa); }
      if (vb.dataset.h !== hv) { vb.dataset.h = hv; vb.innerHTML = hv; }
    }
    /* histórico, depois da pasta */
    if (!res.querySelector('.bzHi') && s) {
      var d = document.createElement('details'); d.className = 'bzHi'; d.dataset.id = id;
      d.innerHTML = '<summary>Histórico de mudanças</summary><div class="bzHi-b"><p class="bzVo-s">Carregando…</p></div>';
      d.addEventListener('toggle', function () { if (d.open) hist(d); });
      pa.parentNode.insertBefore(d, pa.nextSibling);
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
      case 'pasta': return q + 'pôs na pasta: ' + E(r.para) + '.';
      case 'voo': return q + 'lançou o voo ' + E(r.para) + '.';
      case 'cartoes': return q + 'lançou ' + plural(+r.para || 0, 'cartão de embarque', 'cartões de embarque') + '.';
      case 'voo_excluido': return q + 'apagou o voo ' + E(r.de) + '.';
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
    var box = bt.closest('.bzVo').querySelector('.bzVo-ct'); bt.disabled = true; bt.textContent = 'Carregando…';
    try {
      var j = await call('cartoes_todos', { show_id: bt.dataset.vtodos }), it = j.itens || [];
      box.innerHTML = it.length ? it.map(function (c) { return '<div class="bzVo-c"><span class="nm">' + E(c.pessoa_nome) + ' · ' + E(c.numero) + (c.assento ? ' · ' + E(c.assento) : '') + '</span>' + (c.url ? '<a href="' + E(c.url) + '" target="_blank" rel="noopener">Abrir</a>' : '') + '<button type="button" class="bzVo-x" data-cx="' + c.id + '" aria-label="Apagar o cartão de ' + E(c.pessoa_nome) + '">Apagar</button></div>'; }).join('') : '<p class="bzVo-s">Nenhum cartão de embarque lançado para este show.</p>';
      bt.textContent = 'Esconder os cartões'; bt.dataset.aberto = '1';
    } catch (e) { box.innerHTML = '<p class="bzVo-s">' + E(erroTx(e)) + '</p>'; bt.textContent = 'Ver todos os cartões'; }
    bt.disabled = false;
  }
  async function recarregar() { if (typeof window.carregar === 'function') { try { await window.carregar(); } catch (e) { } } varre(); }

  document.addEventListener('click', async function (e) {
    var t = e.target.closest && e.target.closest('[data-vlan],[data-vtodos],[data-vx],[data-cx],#bzVoLan');
    if (!t) return;
    if (t.id === 'bzVoLan') return folha('');
    if (t.dataset.vlan != null) return folha(t.dataset.vlan);
    if (t.dataset.vtodos != null) { if (t.dataset.aberto) { t.closest('.bzVo').querySelector('.bzVo-ct').innerHTML = ''; delete t.dataset.aberto; t.textContent = 'Ver todos os cartões'; return; } return verTodos(t); }
    if (t.dataset.vx) {
      if (!confirm('Apagar este voo e os cartões de embarque dele? O voo some do show para toda a equipe.')) return;
      t.disabled = true; try { await call('voo_excluir', { id: +t.dataset.vx }); await recarregar(); } catch (er) { alert(erroTx(er)); t.disabled = false; }
      return;
    }
    if (t.dataset.cx) {
      if (!confirm('Apagar este cartão de embarque?')) return;
      t.disabled = true; try { await call('cartao_excluir', { id: +t.dataset.cx }); t.closest('.bzVo-c').remove(); } catch (er) { alert(erroTx(er)); t.disabled = false; }
    }
  });

  /* ---------- folha: lançar passagem ou cartões ---------- */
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
    F = { show: showId || '', arqs: [], res: null, el: document.createElement('div') };
    F.el.className = 'bzVF'; F.el.setAttribute('role', 'dialog'); F.el.setAttribute('aria-modal', 'true'); F.el.setAttribute('aria-label', 'Lançar passagem ou cartões de embarque');
    document.body.appendChild(F.el); document.body.style.overflow = 'hidden';
    passo1();
  }
  function passo1() {
    F.el.innerHTML = '<button type="button" class="bk" data-f="fechar">‹ Voltar</button><h2>Passagem ou cartões de embarque</h2>' +
      '<p class="sub">Mande o PDF ou o print da passagem, ou os cartões de embarque de todo mundo de uma vez. Também dá para colar o texto do e-mail da companhia. A IA lê o voo, o horário e quem vai, e você confere antes de salvar. Cada pessoa vê só o próprio cartão no Início dela.</p>' +
      '<input type="file" id="bzVFa" accept="application/pdf,image/*" multiple hidden>' +
      '<button type="button" class="bzVo-b" data-f="arq" style="width:100%">📎 Escolher PDFs ou fotos</button><div id="bzVFl"></div>' +
      '<label class="lb" for="bzVFt">Ou cole aqui o texto do e-mail da passagem</label><textarea id="bzVFt" placeholder="Ex.: Confirmação da reserva G3… Passageiros…"></textarea>' +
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
    if (!F.arqs.length && !tx.trim()) return msg('Escolha um arquivo ou cole o texto da passagem.', 1);
    F.texto = tx; bt.disabled = true; bt.textContent = 'Lendo… pode levar uns segundos'; msg('');
    try { F.res = await call('voos_ler', { texto: tx, arquivos: F.arqs }); if (!F.show && F.res.show_id) F.show = F.res.show_id; passo2(); }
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
    if (!V.length && !C.length) h += '<p class="sub">Não achei voo nem cartão de embarque nesses arquivos. Confira se é a passagem certa ou mande um print mais nítido.</p>';
    else {
      h += '<label class="lb" for="bzVFs">Para qual show é essa viagem?</label><select id="bzVFs"><option value="">Nenhum show (só o voo)</option>' + sh + '</select>';
      if (V.length) h += '<div class="lb">' + plural(V.length, 'voo', 'voos') + '</div>' + V.map(function (v, i) {
        return '<div class="bx"><div class="bzVo-t"><b>✈️ ' + E(v.numero) + '</b><span>' + E(rota(v.origem, v.destino)) + '</span></div><div class="bzVo-s">' + E([dTx(v.data), [hTx(v.partida), hTx(v.chegada)].filter(Boolean).join('–'), v.cia, v.localizador ? 'localizador ' + v.localizador : ''].filter(Boolean).join(' · ')) + '</div>' +
          ((v.passageiros || []).length ? (v.passageiros || []).map(function (p, k) { return '<div class="ps"><span>' + E(p.nome) + '</span>' + selPessoa('data-vp="' + i + '-' + k + '"', p.pessoa_id) + '</div>'; }).join('') : '<p class="bzVo-s">A passagem não mostra os nomes. Os cartões de embarque ligam as pessoas ao voo.</p>') + '</div>';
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
    var V = (r.voos || []).map(function (v, i) { return Object.assign({}, v, { passageiros: (v.passageiros || []).map(function (p, k) { var s = el.querySelector('[data-vp="' + i + '-' + k + '"]'); return { nome: p.nome, pessoa_id: s && s.value ? +s.value : null }; }) }); });
    var C = (r.cartoes || []).map(function (c, i) { var s = el.querySelector('[data-cp="' + i + '"]'); return Object.assign({}, c, { pessoa_id: s && s.value ? +s.value : null }); });
    var sem = C.filter(function (c) { return !c.pessoa_id; }).length;
    if (sem && !confirm(plural(sem, 'cartão está', 'cartões estão') + ' como "Não é da equipe" e não ' + (sem === 1 ? 'vai' : 'vão') + ' para ninguém. Salvar mesmo assim?')) return;
    var sid = (el.querySelector('#bzVFs') || {}).value || '';
    bt.disabled = true; bt.textContent = 'Salvando…'; msg('');
    try {
      var j = await call('voos_salvar', { show_id: sid || null, voos: V, cartoes: C.filter(function (c) { return c.pessoa_id; }) });
      el.innerHTML = '<h2>Pronto</h2><p class="sub">Salvei ' + plural(j.voos || 0, 'voo', 'voos') + (j.cartoes ? ' e ' + plural(j.cartoes, 'cartão de embarque', 'cartões de embarque') + '. Cada pessoa já vê o seu no Início' : '') + '. Os cartões somem do Início depois do voo e são apagados 7 dias depois.</p><div class="rodape"><button type="button" class="bzVo-b pr" data-f="fechar">Fechar</button></div>';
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
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && F) fecha(); });

  /* botão no Lançar */
  function botaoLancar() {
    var l = document.querySelector('#t-lancar .card'); if (!l || document.getElementById('bzVoLan') || !pode('agenda', 2)) return;
    var b = document.createElement('button'); b.type = 'button'; b.id = 'bzVoLan'; b.className = 'btn sec'; b.textContent = '✈️ Passagem ou cartões de embarque';
    var ref = l.querySelector('#fRider'); ref = ref && ref.nextElementSibling;
    if (ref && ref.nextSibling) l.insertBefore(b, ref.nextSibling); else l.appendChild(b);
  }

  /* ---------- Início: o cartão de embarque da própria pessoa ---------- */
  function vale(c) { var t = c.partida ? Date.parse(c.data + 'T' + c.partida + ':00-03:00') + 3 * 36e5 : Date.parse(c.data + 'T23:59:00-03:00'); return !isNaN(t) && Date.now() < t; }
  function inicio(it) {
    var t = document.querySelector('#v-home .tiles'); if (!t) return;
    var l = (it || []).filter(vale), box = document.getElementById('bzCe');
    if (!l.length) { if (box) box.remove(); return; }
    var h = '<div class="hmSec">' + (l.length === 1 ? 'Seu cartão de embarque' : 'Seus cartões de embarque') + '</div>' + l.map(function (c) {
      var s = [dTx(c.data), hTx(c.partida), c.assento ? 'assento ' + c.assento : ''].filter(Boolean).join(' · ');
      return '<a class="bzCe-r" ' + (c.url ? 'href="' + E(c.url) + '" target="_blank" rel="noopener"' : 'href="#" onclick="return false"') + '><span class="ic" aria-hidden="true">✈️</span><span class="tx"><span class="t">' + E(c.numero + (c.origem || c.destino ? ' · ' + rota(c.origem, c.destino) : '')) + '</span><span class="s">' + E(s) + '</span></span><span class="ab">' + (c.url ? 'Abrir' : 'Sem sinal') + '</span></a>';
    }).join('');
    if (!box) { box = document.createElement('div'); box.id = 'bzCe'; }
    if (box.dataset.h !== h) { box.dataset.h = h; box.innerHTML = h; }
    var px = document.getElementById('proxShow');
    if (px && px.parentNode === t) { if (px.nextElementSibling !== box) t.insertBefore(box, px.nextSibling); } else if (box.parentNode !== t) t.insertBefore(box, t.firstChild);
  }
  async function meus() {
    if (!document.getElementById('v-home') || !ls('bzd_cod')) return;
    inicio(J('bzd_cartoes', []));
    try { var j = await call('cartoes_meus'); ls('bzd_cartoes', JSON.stringify(j.itens || [])); inicio(j.itens || []); } catch (e) { }
  }

  function varre() {
    botaoLancar(); cfAgenda();
    var pa = document.querySelectorAll('#t-show .bzPa[data-id]');
    for (var i = 0; i < pa.length; i++) montaShow(pa[i]);
    if (document.getElementById('v-home')) inicio(J('bzd_cartoes', []));
  }
  var agendado = 0;
  new MutationObserver(function () { if (agendado) return; agendado = 1; requestAnimationFrame(function () { agendado = 0; varre(); }); }).observe(document.body, { childList: true, subtree: true });
  addEventListener('bzvoos', varre);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) meus(); });
  varre(); meus();
})();
