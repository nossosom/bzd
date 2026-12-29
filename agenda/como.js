/* BZD – "Ver como outra pessoa": o admin vê o app como alguém da equipe vê, só para olhar.
   Carrega cedo (antes dos outros scripts) porque troca o fetch: cada pedido ao servidor leva "como",
   e o servidor recusa qualquer gravação nesse modo. Nada fica salvo no nome da outra pessoa. */
(function () {
  if (window.bzComoOk) return; window.bzComoOk = 1;
  var API = BZD.FN;
  // cópias guardadas no aparelho que dependem de quem está vendo: saem na entrada e voltam na saída
  var CH = ['bzd_eu', 'bzd_perm', 'bzd_cache', 'bzd_cache_em', 'bzd_cont', 'bzd_ini_acoes', 'bzd_ini_shows', 'bzd_fichas', 'bzd_acoes', 'bzd_acoes_em', 'bzd_voos', 'bzd_rider', 'bzd_ck', 'bzd_cartoes', 'bzd_eqn', 'bzd_rot', 'bzd_midia', 'bzd_midia_em', 'bzd_ini_midia', 'bzd_pes'];
  function g(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function s(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} }
  function estado() { try { return JSON.parse(g('bzd_como') || 'null'); } catch (e) { return null; } }
  function volta() {
    var bak = {}; try { bak = JSON.parse(g('bzd_como_bak') || '{}') || {}; } catch (e) {}
    CH.forEach(function (k) { s(k, null); });
    Object.keys(bak).forEach(function (k) { s(k, bak[k]); });
    s('bzd_como_bak', null); s('bzd_como', null);
  }
  var c = estado();
  // saiu do app (ou outra pessoa entrou neste aparelho): o modo acaba
  if (c && (!c.cod || g('bzd_cod') !== c.cod)) { volta(); c = null; }

  var f0 = window.fetch.bind(window);
  window.fetch = function (u, o) {
    try {
      var x = estado(), url = typeof u === 'string' ? u : (u && u.url) || '';
      if (x && x.id && url.indexOf(API + 'bzd') === 0 && o && typeof o.body === 'string') {
        var b = JSON.parse(o.body);
        if (b && b.codigo && String(b.codigo) === x.cod) { b.como = x.id; o = Object.assign({}, o, { body: JSON.stringify(b) }); }
      }
    } catch (e) {}
    return f0(u, o);
  };

  window.bzComo = function () { return estado(); };
  window.bzComoEntrar = async function (p) {
    var cod = g('bzd_cod');
    if (!cod || !p || !p.id) throw new Error('Entre no app de novo e tente outra vez.');
    var r = await f0(BZD.url('bzd'), { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify({ acao: 'login', codigo: cod, como: p.id }) });
    var j = {}; try { j = await r.json(); } catch (e) {}
    if (!r.ok || j.erro) throw new Error(j.erro || 'Não consegui abrir o app como essa pessoa.');
    var bak = {}; CH.forEach(function (k) { var v = g(k); if (v != null) bak[k] = v; s(k, null); });
    s('bzd_como_bak', JSON.stringify(bak));
    s('bzd_como', JSON.stringify({ id: p.id, nome: j.nome || p.nome || '', cod: cod }));
    s('bzd_eu', JSON.stringify(j)); if (j.perm) s('bzd_perm', JSON.stringify(j.perm));
    location.href = './';
  };
  window.bzComoSair = function () { volta(); location.reload(); };

  if (!c) return;
  document.documentElement.classList.add('bzComo');
  var st = document.createElement('style');
  st.textContent =
    'html.bzComo::after{content:"";position:fixed;inset:0;border:4px solid var(--destL);pointer-events:none;z-index:2147482990}' +
    '#bzComo{position:fixed;left:50%;bottom:calc(84px + env(safe-area-inset-bottom));z-index:2147482995;width:min(92vw,440px);box-sizing:border-box;transform:translateX(-50%);display:flex;align-items:center;gap:10px;padding:8px 8px 8px 14px;background:var(--dest);color:var(--destTx);clip-path:polygon(1% 0,99% 6%,100% 50%,98% 100%,2% 94%,0 50%);box-shadow:0 6px 14px rgba(0,0,0,.35)}' +
    '#bzComo span{flex:1;min-width:0;font:700 14px/1.3 Arquivo,system-ui,sans-serif}' +
    '#bzComo span b{font:400 19px/1.1 Marcador,Arquivo,sans-serif;color:var(--destTx);overflow-wrap:anywhere}' +
    '#bzComo span small{display:block;font:600 13px/1.3 Arquivo,system-ui,sans-serif;opacity:.8}' +
    '#bzComo button{flex:none;min-height:44px;padding:0 14px;border:2px solid var(--destTx);border-radius:8px;background:transparent;color:var(--destTx);font:800 14px Arquivo,system-ui,sans-serif;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent}' +
    '#bzComo button:active{transform:scale(.97)}' +
    'html.bzComo #bzNota{bottom:calc(150px + env(safe-area-inset-bottom))!important}' +
    /* espaço no fim da página do tamanho da faixa: o último item rola para cima dela em vez de ficar coberto */
    'html.bzComo body::after{content:"";display:block;height:calc(80px + env(safe-area-inset-bottom))}';
  (document.head || document.documentElement).appendChild(st);
  function poe() {
    if (document.getElementById('bzComo')) return;
    var n = document.createElement('div'); n.id = 'bzComo'; n.setAttribute('role', 'status');
    var sp = document.createElement('span'); sp.appendChild(document.createTextNode('Vendo o app como '));
    var b = document.createElement('b'); b.textContent = c.nome || 'outra pessoa'; sp.appendChild(b);
    var sm = document.createElement('small'); sm.textContent = 'Só para olhar: nada é salvo neste modo.'; sp.appendChild(sm);
    var bt = document.createElement('button'); bt.type = 'button'; bt.textContent = 'Sair do modo'; bt.onclick = function () { window.bzComoSair(); };
    n.appendChild(sp); n.appendChild(bt); document.body.appendChild(n);
    if (window.bzFita) try { window.bzFita(n, 'cola'); } catch (e) {}
  }
  if (document.body) poe(); else document.addEventListener('DOMContentLoaded', poe);
})();
