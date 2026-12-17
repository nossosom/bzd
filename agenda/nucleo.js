/* BZD · Núcleo comum das telas (etapa 4 da auditoria, dez/2026).
   Uma cópia só de: endereço do servidor, escape de texto para HTML, quem entrou e o que pode,
   e a chamada ao servidor. Carregado antes de qualquer outro script em todas as páginas.
   Mudou algo aqui? Vale para Início, Agenda, Ações, Mídia e Confirmar de uma vez. */
(function () {
  var FN = 'https://axbpgfktzmjtlntdhape.supabase.co/functions/v1/';
  /* níveis padrão de cada área quando o perfil não diz nada */
  var PDEF = { agenda: 2, lancar: 1, mural: 2, contatos: 1, checklist: 2, rider: 1, acoes: 1, mais: 0, equipe: 0, midia: 0 };
  var TROCA = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return TROCA[c]; }); }
  function J(k, d) { try { var v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }
  function cod() { try { return localStorage.getItem('bzd_cod'); } catch (e) { return null; } }
  function eu() { return J('bzd_eu', null); }
  /* quem: {papel, perm}. Sem quem, lê o que o login guardou neste aparelho ("ver como" troca esses dados) */
  function quemAgora() { var e = eu(); if (!e) return null; return { papel: e.papel, perm: e.perm || J('bzd_perm', null) }; }
  function pode(k, n, quem) {
    if (n == null) n = 1;
    if (quem === undefined) quem = quemAgora();
    if (!quem) return false;
    if (quem.papel === 'admin') return true;
    var p = quem.perm || PDEF, v = p[k] != null ? p[k] : PDEF[k];
    return (v || 0) >= n;
  }
  /* chamada ao servidor. fn: 'bzd' ou 'bzd-acoes'. op.codigo: código a mandar (padrão: o deste aparelho);
     op.semCodigo: página pública (Confirmar); op.limite: ms de espera para leituras (gravações nunca têm limite).
     Erro do servidor vira Error com .codigoInvalido quando o código não vale mais; sinal fraco vira TypeError. */
  function chamar(fn, acao, dados, op) {
    op = op || {};
    var corpo = { acao: acao };
    if (!op.semCodigo) corpo.codigo = 'codigo' in op ? op.codigo : cod();
    Object.assign(corpo, dados || {});
    var ac = op.limite ? new AbortController() : null, tm = ac ? setTimeout(function () { ac.abort(); }, op.limite) : 0;
    var ini = { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify(corpo) };
    if (ac) ini.signal = ac.signal;
    return fetch(FN + fn, ini)
      .catch(function (e) { if (tm) clearTimeout(tm); if (e && e.name === 'AbortError') throw new TypeError('Sinal fraco'); throw e; })
      .then(function (r) { if (tm) clearTimeout(tm); return r.json().catch(function () { return { erro: 'Sem resposta do servidor' }; }); })
      .then(function (j) {
        if (j && j.erro) { var er = new Error(j.erro); er.codigoInvalido = /Código inválido/.test(j.erro); throw er; }
        return j;
      });
  }

  window.BZD = {
    FN: FN, API: FN + 'bzd', ACOES: FN + 'bzd-acoes', PDEF: PDEF,
    esc: esc, J: J, cod: cod, eu: eu, pode: pode, chamar: chamar
  };
})();
