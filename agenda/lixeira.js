/* BZD – Mais: Lixeira (o que foi apagado fica 30 dias e volta com um toque) e "Ver o app como outra pessoa" (só o admin). */
(function () {
  if (window.bzLixOk) return; window.bzLixOk = 1;
  var E = BZD.esc;
  var TIPO = { show: 'Show', pasta: 'Arquivo da pasta', viagem: 'Viagem', mural: 'Mural', perfil: 'Perfil de acesso', acao: 'Ação', mensagem: 'Conversa de ação', midia_post: 'Post da mídia', midia_ideia: 'Ideia de post', midia_acervo: 'Vídeo do acervo' };
  // data do show (AAAA-MM-DD) ou momento em que foi apagado (com hora): sempre no horário de Brasília
  var dm = function (d) { d = String(d || ''); if (d.length > 10) { try { return new Date(d).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', timeZone: 'America/Sao_Paulo' }); } catch (e) {} } var p = d.slice(0, 10).split('-'); return p.length === 3 ? p[2] + '/' + p[1] : ''; };
  var plural = function (n, a, b) { return n + ' ' + (n === 1 ? a : b); };
  function chama(acao, dados) { return typeof api === 'function' ? api(acao, dados || {}) : Promise.reject(new Error('Abra pela Agenda.')); }

  /* o desenho (Mais > Administração: Lixeira e "Ver como") já vem na página; aqui só liga.
     Admin sempre vê a Lixeira; os outros só quando têm algo para recuperar. */
  function monta() {
    var lx = document.getElementById('mxLix'), cm = document.getElementById('mxComo');
    if (!lx || lx.dataset.liga) return; lx.dataset.liga = '1';
    lx.addEventListener('toggle', function () { if (lx.open) lista(); });
    if (cm) cm.addEventListener('toggle', function () { if (cm.open) pessoas(); });
    mostra();
  }
  var conferiu = false;
  async function confere() {
    var lx = document.getElementById('mxLix'); if (!lx) return;
    var adm = typeof EU !== 'undefined' && EU && EU.papel === 'admin';
    if (adm) lx.classList.remove('hide');
    else if (!conferiu && typeof api === 'function' && typeof EU !== 'undefined' && EU && EU.nome) {
      conferiu = true;
      try { var j = await chama('lixeira_listar'); lx.classList.toggle('hide', !(j.itens || []).length); } catch (e) {}
    }
    if (window.mxAdmConta) window.mxAdmConta();
  }
  function mostra() {
    var cm = document.getElementById('mxComo');
    var adm = typeof EU !== 'undefined' && EU && EU.papel === 'admin';
    var vendo = window.bzComo && window.bzComo();
    if (cm) cm.classList.toggle('hide', !adm || !!vendo);
    confere();
  }

  async function lista() {
    var out = document.getElementById('lixOut'); if (!out) return;
    out.textContent = 'Abrindo…';
    try {
      var j = await chama('lixeira_listar');
      var L = j.itens || [], vendo = window.bzComo && window.bzComo();
      if (!L.length) { out.innerHTML = 'Nada na lixeira para você recuperar.'; return; }
      var agora = Date.now(), dias = j.dias || 30;
      out.innerHTML = '<ul class="bzLx">' + L.map(function (l) {
        var resta = Math.max(1, Math.ceil(dias - (agora - Date.parse(l.apagado_em)) / 864e5));
        var onde = l.show && l.tipo !== 'show' ? (l.show.titulo || '') + (l.show.data ? ' · ' + dm(l.show.data) : '') : '';
        return '<li data-id="' + E(l.id) + '"><div class="tx"><span class="tp">' + E(TIPO[l.tipo] || 'Item') + '</span>' +
          '<span class="nm">' + E(l.rotulo || '(sem nome)') + '</span>' +
          (onde ? '<span class="sb">' + E(onde) + '</span>' : '') +
          '<span class="sb">Apagado' + (l.apagado_por ? ' por ' + E(l.apagado_por) : '') + ' em ' + dm(l.apagado_em) + ' · some em ' + plural(resta, 'dia', 'dias') + '</span></div>' +
          (vendo ? '' : '<button type="button">Recuperar</button>') + '</li>';
      }).join('') + '</ul>';
      out.querySelectorAll('.bzLx li button').forEach(function (b) { b.onclick = function () { volta(b); }; });
    } catch (e) { out.textContent = 'Não consegui abrir a lixeira. ' + (e && e.message ? e.message : 'Verifique a internet e tente de novo.'); }
  }
  async function volta(b) {
    var li = b.closest('li'); if (!li) return;
    b.disabled = true; b.textContent = 'Voltando…';
    try {
      var r = await chama('lixeira_restaurar', { id: Number(li.dataset.id) });
      b.remove();
      var ok = document.createElement('span'); ok.className = 'ok'; ok.textContent = 'voltou ✓'; li.appendChild(ok);
      if (window.bzFita) try { window.bzFita(li, 'cola'); } catch (e) {}
      if (typeof carregar === 'function' && r && (r.tipo === 'show' || r.tipo === 'viagem' || r.show_id)) try { carregar(); } catch (e) {}
    } catch (e) {
      b.disabled = false; b.textContent = 'Recuperar';
      alert((e && e.message) || 'Não consegui recuperar. Tente de novo.');
    }
  }
  async function pessoas() {
    var out = document.getElementById('comoOut'); if (!out) return;
    out.textContent = 'Abrindo…';
    try {
      var j = await chama('equipe');
      var eu = (typeof EU !== 'undefined' && EU && EU.nome) || '';
      var L = (j.equipe || []).filter(function (p) { return p.ativo !== false && p.nome !== eu && p.papel !== 'admin'; }).sort(function (a, b) { return String(a.nome).localeCompare(String(b.nome), 'pt-BR'); });
      if (!L.length) { out.textContent = 'Ninguém da equipe para mostrar.'; return; }
      out.innerHTML = L.map(function (p) { return '<button type="button" data-id="' + E(p.id) + '" data-nome="' + E(p.nome) + '"><span>' + E(p.nome) + '</span><small>' + E(p.cargo || ({ tecnica: 'Técnica', producao: 'Produção', diretor_musical: 'Direção musical', banda: 'Banda' })[p.perfil] || p.perfil || '') + '</small></button>'; }).join('');
      out.querySelectorAll('button').forEach(function (b) {
        b.onclick = async function () {
          if (!window.bzComoEntrar) return;
          b.disabled = true;
          try { await window.bzComoEntrar({ id: Number(b.dataset.id), nome: b.dataset.nome }); }
          catch (e) { b.disabled = false; alert((e && e.message) || 'Não consegui abrir o app como essa pessoa.'); }
        };
      });
    } catch (e) { out.textContent = 'Não consegui abrir a equipe. ' + ((e && e.message) || ''); }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', monta); else monta();
  // o login termina depois: mostra o "ver como" só quando já sabemos que é o admin
  document.addEventListener('bz-eu', mostra);
})();
