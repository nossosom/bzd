/* Leitura da IA em segundo plano (23/12/2026, pedido do Artur: "Eu possa sair da tela de IA, ir para outras telas,
   e quando eu voltar, ele está lá ainda lendo e processando").
   A leitura roda no servidor (ação ia_ler); aqui fica só o número do trabalho, guardado no celular, para:
   - mostrar no menu de baixo um ponto no botão IA: piscando enquanto lê, verde quando ficou pronta e não foi vista;
   - perguntar ao servidor como anda (ia_trabalho) a cada 2,5 s enquanto a tela está aberta, em qualquer página;
   - avisar a tela de IA (agenda-ia.js) quando termina, para mostrar a conferência.
   Carregado no Início e na Agenda. */
(function () {
  var K = 'bzd_ia_trab', B = window.BZD = window.BZD || {}, tm = 0, ouvintes = [];
  function ler() { try { return JSON.parse(localStorage.getItem(K) || 'null'); } catch (e) { return null; } }
  function guarda(t) { try { if (t) localStorage.setItem(K, JSON.stringify(t)); else localStorage.removeItem(K); } catch (e) {} }
  function sinal() {
    var t = ler(), st = t ? t.estado : '', novo = st && st !== 'lendo' && !t.visto;
    document.querySelectorAll('nav button[data-t="lancar"], #appNav a[data-k="lancar"]').forEach(function (b) {
      b.classList.toggle('iaLendo', st === 'lendo'); b.classList.toggle('iaPronto', !!novo);
      if (st === 'lendo') b.setAttribute('aria-label', 'IA, lendo'); else if (novo) b.setAttribute('aria-label', st === 'erro' ? 'IA, a leitura parou' : 'IA, leitura pronta'); else b.removeAttribute('aria-label');
    });
  }
  function proxima() { if (tm || document.hidden) return; var t = ler(); if (t && t.estado === 'lendo') tm = setTimeout(olha, 2500); }
  function olha() {
    tm = 0; var t = ler(); if (!t || t.estado !== 'lendo' || !B.chamar) return;
    B.chamar('bzd', 'ia_trabalho', { id: t.id }, { limite: 15000 }).then(function (r) {
      var t2 = ler(); if (!t2 || t2.id !== t.id) return;
      if (r.estado === 'lendo') return proxima();
      t2.estado = r.estado; t2.erro = r.erro || ''; guarda(t2); sinal();
      ouvintes.forEach(function (f) { try { f(t2, r); } catch (e) { setTimeout(function () { throw e; }); } });
    }, function (e) {
      if (e && /não encontrada/i.test(e.message || '')) { guarda(null); sinal(); return; }
      proxima(); /* sem sinal: tenta de novo */
    });
  }
  document.addEventListener('visibilitychange', function () { if (!document.hidden) { sinal(); if (!tm) olha(); } });
  addEventListener('pageshow', function (e) { if (e.persisted) { sinal(); clearTimeout(tm); tm = 0; olha(); } }); /* voltou pelo voltar (página guardada) */
  B.iaTrab = {
    ler: ler,
    comeca: function (t) { t.estado = 'lendo'; guarda(t); sinal(); clearTimeout(tm); tm = 0; proxima(); },
    visto: function () { var t = ler(); if (t && t.estado !== 'lendo' && !t.visto) { t.visto = 1; guarda(t); } sinal(); },
    limpar: function () { guarda(null); sinal(); },
    ouvir: function (f) { ouvintes.push(f); },
    olhar: function () { clearTimeout(tm); tm = 0; olha(); }
  };
  function liga() { sinal(); olha(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', liga); else liga();
})();
