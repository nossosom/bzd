/* BZD – Mais: Lixeira (o que foi apagado fica 30 dias e volta com um toque) e "Ver o app como outra pessoa" (só o admin). */
(function () {
  if (window.bzLixOk) return; window.bzLixOk = 1;
  var E = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var TIPO = { show: 'Show', pasta: 'Arquivo da pasta', viagem: 'Viagem', mural: 'Mural', perfil: 'Perfil de acesso', acao: 'Ação', mensagem: 'Conversa de ação', midia_post: 'Post da mídia', midia_ideia: 'Ideia de post', midia_acervo: 'Vídeo do acervo' };
  // data do show (AAAA-MM-DD) ou momento em que foi apagado (com hora): sempre no horário de Brasília
  var dm = function (d) { d = String(d || ''); if (d.length > 10) { try { return new Date(d).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', timeZone: 'America/Sao_Paulo' }); } catch (e) {} } var p = d.slice(0, 10).split('-'); return p.length === 3 ? p[2] + '/' + p[1] : ''; };
  var plural = function (n, a, b) { return n + ' ' + (n === 1 ? a : b); };
  function chama(acao, dados) { return typeof api === 'function' ? api(acao, dados || {}) : Promise.reject(new Error('Abra pela Agenda.')); }

  var st = document.createElement('style');
  st.textContent =
    '.bzLx{list-style:none;margin:10px 0 0;padding:0;display:flex;flex-direction:column;gap:10px}' +
    '.bzLx li{display:flex;align-items:center;gap:10px;padding:10px 0;border-bottom:1px solid var(--rebite)}' +
    '.bzLx li:last-child{border-bottom:0}' +
    '.bzLx .tx{flex:1;min-width:0}' +
    '.bzLx .tp{display:inline-block;margin-bottom:3px;padding:1px 7px 2px;background:var(--fita);color:var(--marca);font:700 12px/1.3 Arquivo,system-ui,sans-serif;clip-path:polygon(2% 0,98% 6%,100% 52%,97% 100%,3% 94%,0 50%);transform:rotate(-1deg)}' +
    '.bzLx .nm{display:block;font:700 15px/1.3 Arquivo,system-ui,sans-serif;color:var(--giz);overflow-wrap:anywhere}' +
    '.bzLx .sb{display:block;font:500 13px/1.35 Arquivo,system-ui,sans-serif;color:var(--mut);font-variant-numeric:tabular-nums}' +
    '.bzLx button{flex:none;min-height:44px;padding:0 14px;border:2px solid var(--fita);border-radius:8px;background:transparent;color:var(--fita);font:800 14px Arquivo,system-ui,sans-serif;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent}' +
    '.bzLx button:active{transform:scale(.97)}.bzLx button:disabled{opacity:.5}' +
    '.bzLx .ok{flex:none;font:400 18px Marcador,Arquivo,sans-serif;color:var(--fita)}' +
    '.bzCm{display:flex;flex-direction:column;gap:8px;margin-top:10px}' +
    '.bzCm button{display:flex;align-items:center;justify-content:space-between;gap:10px;width:100%;min-height:48px;padding:8px 12px;border:1px solid var(--rebite);border-radius:10px;background:var(--case2);color:var(--giz);font:700 15px Arquivo,system-ui,sans-serif;text-align:left;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent}' +
    '.bzCm button span{min-width:0;overflow-wrap:anywhere}.bzCm button small{flex:none;font:500 13px Arquivo,system-ui,sans-serif;color:var(--mut)}' +
    '.bzCm button:active{transform:scale(.99)}' +
    '@media (hover:hover) and (pointer:fine){.bzLx button:hover{background:var(--fita);color:var(--marca)}.bzCm button:hover{border-color:var(--fita)}}';
  document.head.appendChild(st);

  function monta() {
    var adm = document.getElementById('mxAdm');
    if (!adm || document.getElementById('mxLix')) return;
    var lx = document.createElement('details'); lx.className = 'card mxd'; lx.id = 'mxLix';
    lx.innerHTML = '<summary>Lixeira</summary><div class="sub">O que foi apagado fica aqui por 30 dias e volta com um toque. Depois disso some sozinho. Cartões de embarque não voltam: continuam com a regra dos 7 dias.</div><div id="lixOut" class="sub">Abrindo…</div>';
    adm.parentNode.insertBefore(lx, adm.nextSibling);
    lx.addEventListener('toggle', function () { if (lx.open) lista(); });

    var cm = document.createElement('details'); cm.className = 'card mxd hide'; cm.id = 'mxComo';
    cm.innerHTML = '<summary>Ver o app como outra pessoa</summary><div class="sub">Abre o app como a pessoa vê, com o perfil dela. É só para olhar: nada é salvo enquanto o modo estiver ligado. Uma faixa embaixo mostra que o modo está ligado e tem o botão para sair.</div><div id="comoOut" class="bzCm"></div>';
    lx.parentNode.insertBefore(cm, lx);
    cm.addEventListener('toggle', function () { if (cm.open) pessoas(); });
    mostra();
  }
  function mostra() {
    var cm = document.getElementById('mxComo');
    var adm = typeof EU !== 'undefined' && EU && EU.papel === 'admin';
    var vendo = window.bzComo && window.bzComo();
    if (cm) cm.classList.toggle('hide', !adm || !!vendo);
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
  var t = 0, iv = setInterval(function () { mostra(); if (++t > 40) clearInterval(iv); }, 500);
})();
