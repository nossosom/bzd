/* BZD · Núcleo comum das telas (etapa 4 da auditoria, dez/2026).
   Uma cópia só de: endereço do servidor, escape de texto para HTML, quem entrou e o que pode,
   e a chamada ao servidor. Carregado antes de qualquer outro script em todas as páginas.
   Mudou algo aqui? Vale para Início, Agenda, Ações, Mídia e Confirmar de uma vez. */
(function () {
  /* versão desta cópia do app: a publicação (ferramentas/versoes.mjs) troca 'dev' pela data e hora da publicação.
     Vai em toda chamada; o servidor recusa gravar no show vindo de cópia antiga demais (bzd_config app_min) e pede para recarregar. */
  var VER = 'dev';
  var FN = 'https://axbpgfktzmjtlntdhape.supabase.co/functions/v1/';
  /* Telas na hora (20/12/2026): a função roda no Oregon, ao lado do banco. Sem isso ela rodava em São Paulo e cada
     consulta ao banco atravessava o continente (4 a 8 idas e voltas por chamada): metade das chamadas passava de 2 s.
     Assim a volta longa é uma só, e o aquecimento do servidor (ping do banco, que sai do Oregon) vale para as telas. */
  var REG = '?forceFunctionRegion=us-west-2';
  function url(fn) { return FN + fn + REG; }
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
    var corpo = { acao: acao, ver: VER };
    if (!op.semCodigo) corpo.codigo = 'codigo' in op ? op.codigo : cod();
    Object.assign(corpo, dados || {});
    var ac = op.limite ? new AbortController() : null, tm = ac ? setTimeout(function () { ac.abort(); }, op.limite) : 0;
    var ini = { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify(corpo) };
    if (ac) ini.signal = ac.signal;
    return fetch(url(fn), ini)
      .catch(function (e) { if (tm) clearTimeout(tm); if (e && e.name === 'AbortError') throw new TypeError('Sinal fraco'); throw e; })
      .then(function (r) { if (tm) clearTimeout(tm); return r.json().catch(function () { return { erro: 'Sem resposta do servidor' }; }); })
      .then(function (j) {
        /* servidor recusou porque esta cópia do app é antiga: recarrega para a versão nova (o que foi digitado não chegou a gravar) */
        if (j && j.recarregar && !op.semRecarregar) { try { sessionStorage.setItem('bzdRec', 0); } catch (e) {} setTimeout(atualizar, 2500); }
        if (j && j.erro) { var er = new Error(j.erro); er.codigoInvalido = /Código inválido/.test(j.erro); er.dados = j; throw er; }
        return j;
      });
  }

  /* Cores do Painel de embarque (modo noite) para o que não lê CSS: desenhos em imagem (canvas) e cores escolhidas no código.
     São as mesmas do :root de tema.css; o teste estático confere que as duas listas batem. */
  var COR = { fundo: '#0b0b0c', sup: '#161618', sup2: '#232327', linha: '#2d2d32', tx1: '#f3f3ef', tx2: '#a8a8a3', dest: '#ffd60a', destTx: '#111111', flap: '#202024', okc: '#3fdc86', atc: '#ffb020', erc: '#ff6b62', azul: '#8fb6ff' };

  /* Casa de show: campo próprio do show (s.casa), separado do nome do evento (s.titulo).
     Show guardado antes do campo existir (sem s.casa): a casa era o que vinha antes de " – " no título. */
  function nz(t) { return String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim(); }
  function casaNome(s) { s = s || {}; return String(s.casa != null ? s.casa : String(s.titulo || '').replace(/\[[^\]]*\]/g, '').split(/\s[–—-]\s/)[0]).trim(); }
  function casaKey(s) { return nz(casaNome(s)); }
  /* a casa vale ser mostrada junto do evento quando o nome do evento não a contém */
  function casaDifere(s) { var k = casaKey(s); return k.length > 1 && nz(s && s.titulo).indexOf(k) < 0; }

  /* abre a página de novo direto da internet (o aplicativo guardado não serve a cópia antiga) */
  try { var uA = new URL(location.href); if (uA.searchParams.has('atualizar')) { uA.searchParams.delete('atualizar'); history.replaceState(history.state, '', uA.pathname + uA.search + uA.hash); } } catch (e) {}
  function atualizar() { var u = new URL(location.href); u.searchParams.set('atualizar', Date.now()); location.replace(u.href); }
  /* Data por extenso para o leitor de tela: "sexta, 18 de dezembro". As plaquinhas de data ficam escondidas
     do leitor (aria-hidden) e esta frase vai junto, porque letra por letra ("1, 8, s, e, x") não diz nada. */
  var DIAS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
  var MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  function dataLer(iso, ano) {
    var m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/); if (!m) return '';
    var d = new Date(+m[1], +m[2] - 1, +m[3]);
    return DIAS[d.getDay()] + ', ' + d.getDate() + ' de ' + MESES[d.getMonth()] + (ano ? ' de ' + m[1] : '');
  }
  /* Tudo que é tocável e não é botão nem link de verdade leva role="button" e tabindex="0";
     aqui o Enter e o Espaço fazem o mesmo que o toque (teclado, leitor de tela, controle). */
  document.addEventListener('keydown', function (e) {
    var b = e.target; if (e.defaultPrevented || !b || !b.matches || !b.matches('[role="button"]:not(button):not(a)')) return;
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); b.click(); }
  });

  window.BZD = {
    VER: VER, atualizar: atualizar, FN: FN, url: url, API: url('bzd'), ACOES: url('bzd-acoes'), PDEF: PDEF, COR: COR,
    esc: esc, J: J, cod: cod, eu: eu, pode: pode, chamar: chamar,
    nz: nz, casaNome: casaNome, casaKey: casaKey, casaDifere: casaDifere, dataLer: dataLer
  };
})();
