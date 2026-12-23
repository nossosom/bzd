/* BZD — botão voltar do celular (e o gesto de voltar): sempre a tela anterior do app.
   Um lugar só para o histórico de todas as páginas (Início, Agenda, Ações, Mídia):
   - cada tela, aba e aba do show vira um passo do histórico;
   - janela ou folha aberta (busca, folhas, fotos, avisos) fecha antes de sair da tela;
   - o Início é a raiz: só sai do app quando o voltar é tocado no Início.
   Para uma janela nova voltar certo, ponha o seletor dela e como fechar em CAMADAS. */
(function () {
  if (window.__bzVoltar) return; window.__bzVoltar = 1;
  var B = window.BZD = window.BZD || {};
  var path = location.pathname;
  var PAG = /acoes\.html$/.test(path) ? 'acoes' : /midia\.html$/.test(path) ? 'midia' : /agenda\.html$/.test(path) ? 'agenda' : /(\/|index\.html)$/.test(path) ? 'inicio' : '';
  if (!PAG || !history.pushState) return;
  var INICIO = new URL('./', location.href).href;
  var DOC = Math.random().toString(36).slice(2, 9);
  var SS = window.sessionStorage;

  /* ---------- janelas e folhas: seletor e como fechar (botão a tocar ou função) ---------- */
  function botao(sel) { return function (el) { var b = el.querySelector(sel); if (b) b.click(); else esconde(el); }; }
  function esconde(el) { el.hidden = true; el.classList.remove('on'); el.style.display = 'none'; document.body.style.overflow = ''; document.documentElement.style.overflow = ''; }
  var CAMADAS = [
    ['#lbx', function (el) { if (typeof fecharLbx === 'function') fecharLbx(true); else esconde(el); }],
    ['#sheet', botao('#bCancelar')],
    ['#evo', botao('#eFechar')],
    ['.mdSh', function (el) { if (typeof fechaFolha === 'function') fechaFolha(); else esconde(el); }],
    ['.bzB', botao('.bzB-x')],
    ['.bzP', botao('[data-a="x"]')],
    ['.bzR', botao('.bzR-x')],
    ['.bzVF', function (el) { if (el.fecha) el.fecha(); else botao('[data-f="fechar"]')(el); }],
    ['#bzIA', function (el) { var b = [].slice.call(el.querySelectorAll('button')).filter(function (x) { return /^voltar$/i.test(x.textContent.trim()); })[0]; if (b) b.click(); else el.remove(); }],
    ['#iaSh', botao('#iaFecha')],
    ['#cevSh', function (el) { if (typeof ctEvFechar === 'function') ctEvFechar(); else esconde(el); }],
    ['#pendDlg', botao('#pdCancel')],
    ['#cfmDlg', botao('#cfmNo')],
    ['#nameDlg', botao('#nameCancel')],
    ['#printSheet', botao('#closePrint')]
  ];
  var SEL = CAMADAS.map(function (c) { return c[0]; }).join(',');
  function visivel(el) { if (!el.isConnected || el.hidden) return false; var cs = getComputedStyle(el); return cs.display !== 'none' && cs.visibility !== 'hidden'; }
  function abertas() {
    var L = [];
    document.querySelectorAll(SEL).forEach(function (el, i) {
      if (!visivel(el)) return;
      var c = CAMADAS.filter(function (x) { return el.matches(x[0]); })[0];
      L.push({ el: el, fecha: c[1], z: parseInt(getComputedStyle(el).zIndex, 10) || 0, i: i });
    });
    return L.sort(function (a, b) { return a.z - b.z || a.i - b.i; });
  }

  /* ---------- telas de cada página: ler a tela atual e voltar para uma tela ---------- */
  var TELA = {
    inicio: {
      ler: function () { return { v: typeof curView !== 'undefined' ? curView : 'home' }; },
      ir: function (t) { if (typeof go === 'function') go(t.v || 'home'); },
      pronto: function () { return typeof go === 'function'; },
      embrulhar: ['go']
    },
    agenda: {
      ler: function () {
        var a = typeof ABA0 !== 'undefined' ? ABA0 : 'agenda', t = { a: a }, ts = document.getElementById('t-show');
        if (a === 'show' && ts) { t.s = ts.dataset.id || ''; t.sa = (typeof SHTAB !== 'undefined' && SHTAB.p) || 'res'; }
        if (a === 'contatos' && window.bzCasaEstado) { var c = bzCasaEstado(); t.m = c.m; t.k = c.k || ''; }
        return t;
      },
      ir: function (t) {
        var a = t.a || 'agenda';
        if (a === 'show' && t.s) {
          var ts = document.getElementById('t-show');
          if (typeof ABA0 === 'undefined' || ABA0 !== 'show' || !ts || ts.dataset.id !== t.s) abrirShow(t.s);
          if (t.sa && typeof SHTAB !== 'undefined' && SHTAB.p !== t.sa) shAba(t.sa);
          return;
        }
        if (typeof ABA0 === 'undefined' || ABA0 !== a) aba(a);
        if (a === 'contatos' && window.bzCasaIr && t.m) bzCasaIr(t.m, t.k || null);
      },
      pronto: function () { return typeof aba === 'function' && typeof SHOWS !== 'undefined' && SHOWS.length > 0; },
      embrulhar: ['aba', 'abrirShow', 'shAba']
    },
    acoes: { ler: function () { return {}; }, ir: function () {}, pronto: function () { return true; }, embrulhar: [] },
    midia: {
      ler: function () { return { a: typeof ABA !== 'undefined' ? ABA : '' }; },
      ir: function (t) { if (typeof ABA === 'undefined' || !t.a || ABA === t.a) return; ABA = t.a; history.replaceState(history.state, '', '#' + ABA); render(); scrollTo(0, 0); },
      pronto: function () { return typeof render === 'function' && typeof D !== 'undefined' && !!D; },
      embrulhar: ['render']
    }
  }[PAG];

  /* ---------- pilha da sessão (vale entre páginas: cada passo sabe a página e a tela) ---------- */
  function pilha() { try { return JSON.parse(SS.getItem('bzPilha') || '[]'); } catch (e) { return []; } }
  function grava(P) { try { SS.setItem('bzPilha', JSON.stringify(P)); SS.setItem('bzCur', String(cur)); } catch (e) {} }
  function igual(a, b) { return JSON.stringify(a || {}) === JSON.stringify(b || {}); }
  var cur = 0, nC = 0, ignorar = 0, fila = [], restaurando = false, interagiu = false, ligado = false;
  function estado(n, c, t) { return { bz: 2, n: n, c: c || 0, p: PAG, t: t || TELA.ler() }; }
  function registra(st) { var P = pilha(); P[st.n] = { p: PAG, d: DOC, t: st.t, c: st.c }; P.length = st.n + 1; cur = st.n; grava(P); }
  function troca(st) { history.replaceState(st, ''); registra(st); }
  function empurra(st) { history.pushState(st, ''); registra(st); }
  function volta(k, silencioso) { if (silencioso) ignorar++; history.go(-k); }
  function depois(fn) { if (ignorar) fila.push(fn); else fn(); }
  function solta() { var f = fila; fila = []; f.forEach(function (fn) { try { fn(); } catch (e) { setTimeout(function () { throw e; }); } }); }

  /* janelas: abriu → um passo a mais; fechou pelo botão dela → desfaz o passo sem mudar a tela */
  function checar() {
    if (!ligado || restaurando) return;
    if (ignorar) { fila.push(checar); return; }
    var n = abertas().length;
    if (n > nC) { while (nC < n) { nC++; empurra(estado(cur + 1, nC)); } }
    else if (n < nC) { var k = nC - n; nC = n; volta(k, true); }
  }

  /* telas: mudou de tela ou aba → um passo a mais (antes do primeiro toque, só troca) */
  function aplica() {
    if (ignorar) { fila.push(aplica); return; }
    checar(); if (ignorar) { fila.push(aplica); return; }
    var t = TELA.ler(), st = history.state;
    if (st && st.bz === 2 && igual(st.t, t)) return;
    if (!interagiu) { troca(estado(cur, nC, t)); return; }
    var P = pilha(), ant = P[cur - 1];
    if (!nC && ant && ant.d === DOC && !ant.c && igual(ant.t, t)) { volta(1, true); return; }
    if (PAG === 'inicio' && t.v === 'home') {
      for (var k = cur - 1; k >= 0; k--) if (P[k] && P[k].p === 'inicio' && P[k].t && P[k].t.v === 'home') {
        var mesmo = true; for (var j = k; j <= cur; j++) if (!P[j] || P[j].d !== DOC) mesmo = false;
        volta(cur - k, mesmo); return;
      }
    }
    nC = 0; empurra(estado(cur + 1, 0, t));
  }
  /* a troca de aba pode vir dentro de uma transição de tela (tema.js): a tela nova só existe quando a transição
     termina de trocar. Antes disso a tela ainda é a velha, o passo não era empilhado e o voltar saía do app
     (achado no Mais > Administração, 23/12). Espera a transição, no máximo ~600 ms. */
  function mudou() {
    if (!ligado || restaurando) return;
    var n = 0, H = document.documentElement;
    (function vai() { if (H.dataset.vt && n++ < 20) return setTimeout(vai, 30); aplica(); })();
  }
  B.telaMudou = window.bzMudou = mudou;
  B._dbg = function () { return { cur: cur, nC: nC, ignorar: ignorar, interagiu: interagiu, ligado: ligado, fila: fila.length, rest: restaurando, ler: TELA.ler(), ab: abertas().map(function (x) { return x.el.id || x.el.className; }) }; };

  function restaura(t) { if (!t || igual(t, TELA.ler())) return; restaurando = true; try { TELA.ir(t); } catch (e) { setTimeout(function () { throw e; }); } finally { restaurando = false; } }

  addEventListener('popstate', function (e) {
    var st = e.state;
    if (!st || st.bz !== 2) { if (!ligado) return; troca(estado(cur + 1, nC)); return; } // passo sem estado (link com #)
    if (st.raiz) { try { SS.setItem('bzCur', '-1'); SS.removeItem('bzPilha'); } catch (x) {} location.replace(INICIO); return; }
    var de = cur; cur = st.n; try { SS.setItem('bzCur', String(cur)); } catch (x) {}
    if (ignorar) { ignorar--; nC = st.c || 0; if (!ignorar) solta(); return; }
    if (st.n < de) {
      var ab = abertas();
      if (ab.length && nC > (st.c || 0)) { nC = st.c || 0; ab[ab.length - 1].fecha(ab[ab.length - 1].el); return; }
    }
    nC = st.c || 0;
    restaura(st.t);
  });
  addEventListener('pageshow', function (e) {
    if (!e.persisted) return;
    var st = history.state; if (!st || st.bz !== 2) return;
    cur = st.n; nC = st.c || 0; try { SS.setItem('bzCur', String(cur)); } catch (x) {}
    restaura(st.t);
  });

  /* ---------- ir para outra página: o Início volta para a raiz; a página anterior volta um passo ---------- */
  function irPara(href) {
    var u = new URL(href, location.href), alvo = /acoes\.html$/.test(u.pathname) ? 'acoes' : /midia\.html$/.test(u.pathname) ? 'midia' : /agenda\.html$/.test(u.pathname) ? 'agenda' : /\/agenda\/(index\.html)?$/.test(u.pathname) ? 'inicio' : '';
    if (!alvo || u.origin !== location.origin || u.search || u.hash || !ligado) return false;
    var P = pilha();
    if (alvo === 'inicio') {
      for (var k = cur - 1; k >= 0; k--) if (P[k] && P[k].p === 'inicio' && P[k].t && P[k].t.v === 'home') { volta(cur - k); return true; }
      if (cur > 0 && P[0] && P[0].p === 'raiz') { volta(cur); return true; }
      return false;
    }
    if (alvo !== PAG && !nC && P[cur - 1] && P[cur - 1].p === alvo) { volta(1); return true; }
    return false;
  }
  addEventListener('hashchange', function () { if (ligado && !(history.state && history.state.bz === 2)) troca(estado(cur + 1, nC)); });
  /* fecha a janela e, depois que o passo dela saiu do histórico, segue (ex.: a busca abre o resultado) */
  B.depoisVoltar = function (fn) { setTimeout(function () { depois(fn); }, 0); };
  /* Se o histórico do navegador não tem mais os passos que a pilha lembra (app reaberto pelo sistema, janela nova
     do compartilhar, que copia a sessão mas não o histórico), voltar não faz nada e o botão parece morto (21/12:
     "O botão início não está funcionando"). Então: se em 700 ms a página não saiu nem trocou de passo, vai direto. */
  function irOuVoltar(href) {
    var de = location.href, n0 = cur;
    if (!irPara(href)) return false;
    var foi = false, marca = function () { foi = true; };
    addEventListener('pagehide', marca, { once: true }); addEventListener('popstate', marca, { once: true });
    setTimeout(function () { if (!foi && cur === n0 && location.href === de) { try { SS.setItem('bzCur', '-1'); SS.removeItem('bzPilha'); } catch (x) {} location.href = href; } }, 700);
    return true;
  }
  B.ir = function (href) { if (!irOuVoltar(href)) location.href = href; };
  B.irInicio = function () { B.ir(INICIO); };
  document.addEventListener('click', function (e) {
    if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target.closest && e.target.closest('a[href]');
    if (!a || (a.target && a.target !== '_self') || a.hasAttribute('download')) return;
    if (irOuVoltar(a.getAttribute('href'))) e.preventDefault();
  }, true);
  ['pointerdown', 'keydown', 'touchstart'].forEach(function (ev) { addEventListener(ev, function () { interagiu = true; }, { capture: true, passive: true }); });

  /* ---------- liga: marca este passo, põe o Início por baixo quando o app abriu fora dele ---------- */
  function ligar() {
    if (ligado) return;
    TELA.embrulhar.forEach(function (nome) {
      var f = window[nome]; if (typeof f !== 'function' || f.__bzV) return;
      var w = function () { var r = f.apply(this, arguments); mudou(); return r; }; w.__bzV = 1; window[nome] = w;
    });
    var st = history.state;
    if (st && st.bz === 2) { cur = st.n; nC = 0; registra(estado(cur, 0, st.t)); if (st.c) troca(estado(cur, 0, st.t)); }
    else {
      var prev = SS.getItem('bzCur'), n = prev == null || !pilha().length ? 0 : (+prev + 1);
      if (n < 0 || n > history.length - 1) n = 0; // a pilha lembra mais passos do que o navegador tem: começa de novo
      if (n === 0 && PAG !== 'inicio') {
        history.replaceState({ bz: 2, n: 0, raiz: 1 }, '');
        try { SS.setItem('bzPilha', JSON.stringify([{ p: 'raiz' }])); } catch (x) {}
        empurra(estado(1, 0));
      } else troca(estado(n, 0));
    }
    ligado = true;
    var alvo = st && st.bz === 2 ? st.t : null, t0 = Date.now();
    (function espera() {
      if (alvo && !igual(alvo, TELA.ler())) { if (TELA.pronto()) restaura(alvo); else if (Date.now() - t0 < 8000) return setTimeout(espera, 250); }
    })();
    new MutationObserver(function () { checar(); }).observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ['hidden', 'class', 'style'] });
    checar();
  }
  if (document.readyState === 'complete') ligar(); else addEventListener('load', ligar);
})();
