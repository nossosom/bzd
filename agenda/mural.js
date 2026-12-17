/* BZD: Mural do show (dez/2026). Mensagens, fotos, vídeos, documentos e links do show numa linha do tempo só,
   como conversa: o que já foi em cima (mais antigo primeiro) e, embaixo, um campo para escrever e um 📎 para anexar. O texto passa pela IA antes de ir (bzIA) e pode atualizar o show.
   Onde cada coisa fica no servidor:
   - texto, vídeo e foto com a equipe toda: tabela mural (área de acesso "mural")
   - documento, link do Drive e qualquer arquivo "Só produção": tabela show_arquivos (área "agenda"; só quem edita shows vê o restrito)
   Substitui as antigas abas Mural e Pasta (pasta.js). */
(function () {
  var MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  var ACEITA_DOC = 'application/pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.odt,.ods,.odp,.txt,.csv,.rtf,audio/*';
  var SEMSINAL = 'Sem internet agora. Tente de novo quando o sinal voltar.';
  var ARQ = [], DADOS = {}, FILTRO = 'tudo';

  function E(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function tamTx(n) { n = +n || 0; if (n < 1048576) return Math.max(1, Math.round(n / 1024)) + ' KB'; if (n < 1073741824) return (n / 1048576).toLocaleString('pt-BR', { maximumFractionDigits: n < 1e7 ? 1 : 0 }) + ' MB'; return (n / 1073741824).toLocaleString('pt-BR', { maximumFractionDigits: 2 }) + ' GB'; }
  function quando(t) { var d = new Date(t), h = new Date(); var dia = d.toDateString() === h.toDateString() ? 'hoje' : d.getDate() + ' ' + MES[d.getMonth()]; return dia + ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); }
  function icone(x) { var t = String(x.tipo || ''); if (x.link) return '🔗'; if (/pdf/.test(t)) return '📄'; if (/sheet|excel|csv/.test(t)) return '📊'; if (/presentation|powerpoint/.test(t)) return '📽️'; if (/^audio\//.test(t)) return '🎵'; return '📝'; }
  function eFoto(f) { return /^image\//.test(f.type || ''); }
  function eVideo(f) { return /^video\//.test(f.type || ''); }
  function podeMsg() { return typeof pode === 'function' && pode('mural', 2); }
  function podeArq() { return typeof pode === 'function' && pode('agenda', 2); }
  function sinal(e) { return e instanceof TypeError ? SEMSINAL : (e && e.message) || 'Algo deu errado.'; }

  var css = document.createElement('style');
  css.textContent = [
    '#shMural textarea{min-height:64px}',
    '.muAc{display:flex;gap:8px;align-items:center;margin-top:8px}.muAc .btn{margin:0}.muAc .muAn{flex:0 0 48px;min-width:48px;padding:0;font-size:20px}.muAc #muBt{flex:1}',
    '.muSo{display:flex;align-items:center;gap:8px;min-height:40px;font-size:14px;color:var(--mut,#a8a8a3);margin-top:6px}.muSo input{width:20px;height:20px;accent-color:var(--destL,#ffd60a)}',
    '.muLk{display:flex;flex-direction:column;gap:8px;margin-top:8px}.muLk input{min-height:44px;font-size:16px}',
    '.muSo[hidden],.muLk[hidden]{display:none}',
    '.muM{min-height:0;font-size:13px;margin-top:6px}',
    '.muIA{display:block;margin-top:10px;font-size:13px;color:var(--mut,#a8a8a3)}.muIA a{color:var(--tx1,#f3f3ef);font-weight:600}',
    '.muF{display:flex;gap:6px;margin:0 0 4px}.muF button{flex:1;min-height:40px;border:1px solid var(--linha,#2d2d32);border-radius:4px;background:none;color:var(--tx1,#f3f3ef);font:600 13px Arquivo,system-ui,sans-serif}.muF button.on{background:var(--dest,#ffd60a);color:var(--destTx,#111);border-color:transparent}',
    '.muI{border-top:1px solid var(--line,#232327);padding:10px 0}.muI:first-child{border-top:0}',
    '.muH{display:flex;align-items:center;gap:6px;font-size:12px;color:var(--mut,#a8a8a3);font-variant-numeric:tabular-nums}.muH b{color:var(--tx1,#f3f3ef);font-weight:600}.muH .muX{margin-left:auto}',
    '.muX{flex-shrink:0;min-width:40px;height:36px;border:0;background:none;color:var(--mut,#a8a8a3);font-size:18px;cursor:pointer}',
    '.muI img,.muI video{display:block;width:100%;max-height:340px;object-fit:cover;border-radius:8px;margin-top:6px;background:var(--sup2,#1d1d20)}',
    '.muD{display:flex;align-items:center;gap:10px;margin-top:6px;padding:8px 10px;border:1px solid var(--linha,#2d2d32);border-radius:8px;color:inherit;text-decoration:none}',
    '.muD .ic{font-size:22px;width:28px;text-align:center;flex-shrink:0}.muD .nm{display:block;font-size:15px;line-height:1.3;overflow-wrap:anywhere}.muD .mt{display:block;font-size:12px;color:var(--mut,#a8a8a3);margin-top:2px}',
    '.muRs{color:var(--laranja,#ffb020)}',
    '#muLista+#shMural:not(:empty){margin-top:10px;border-top:1px solid var(--linha,#2d2d32);padding-top:12px}',
    '.muUso{margin-top:10px;font-size:12px;color:var(--mut,#a8a8a3)}'
  ].join('\n');
  document.head.appendChild(css);

  /* ---------- o campo de cima ---------- */
  window.muCampo = function (id) {
    var m = podeMsg(), a = podeArq(), aceita = [m ? 'image/*,video/*' : '', a ? (m ? '' : 'image/*,') + ACEITA_DOC : ''].filter(Boolean).join(',');
    if (!m && !a) return '';
    var dica = m ? (a ? 'Escreva para a equipe, ou anexe foto, vídeo ou documento…' : 'Escreva para a equipe…') : '';
    return (m ? '<textarea id="muTx" placeholder="' + dica + '" aria-label="Mensagem para a equipe"></textarea>' : '') +
      '<input type="file" id="muArq" accept="' + aceita + '" multiple hidden onchange="muSel(this.files);this.value=\'\'">' +
      '<div id="muPrev"></div>' +
      (a ? '<label class="muSo" id="muSoL" hidden><input type="checkbox" id="muSo"> Só produção (some para quem não edita shows)</label>' : '') +
      (a ? '<div class="muLk" id="muLk" hidden><input type="url" id="muLkU" placeholder="https://drive.google.com/…" inputmode="url" autocomplete="off" aria-label="Link do Google Drive"><input type="text" id="muLkN" placeholder="Nome (ex.: vídeo da passagem de som)" aria-label="Nome do link"></div>' : '') +
      '<div class="muAc"><button type="button" class="btn sec muAn" onclick="$(\'muArq\').click()" aria-label="Anexar foto, vídeo ou documento">📎</button>' +
      (a ? '<button type="button" class="btn sec muAn" onclick="muLink()" aria-label="Colar link do Google Drive">🔗</button>' : '') +
      '<button type="button" class="btn" id="muBt" onclick="muPostar(\'' + E(id) + '\')">Enviar</button></div>' +
      '<div class="muM" id="muM" role="status"></div>' +
      (typeof pode === 'function' && (pode('lancar') || pode('agenda', 2)) ? '<span class="muIA">' +
        (pode('lancar') ? 'Conversa exportada ou print? <a href="#" onclick="lcDoShow(\'' + E(id) + '\');return false">Lançar com a IA</a>' : '') +
        (pode('lancar') && pode('agenda', 2) ? ' · ' : '') +
        (pode('agenda', 2) ? '<a href="#" onclick="muReler(\'' + E(id) + '\',this);return false">Reler o mural e atualizar o show</a>' : '') + '</span>' : '');
  };
  function aviso(t, c) { var m = $('muM'); if (m) { m.textContent = t || ''; m.style.color = c === 'er' ? 'var(--bad,#ff6b62)' : 'var(--ok,#3fdc86)'; } }
  window.muLink = function () { var b = $('muLk'); if (!b) return; b.hidden = !b.hidden; muSoVer(); if (!b.hidden) $('muLkU').focus(); };
  function muSoVer() { var l = $('muSoL'); if (l) l.hidden = !(ARQ.length || ($('muLk') && !$('muLk').hidden)); }
  window.muSel = function (fs) {
    for (var i = 0; i < fs.length && ARQ.length < 10; i++) {
      var f = fs[i];
      if (f.size > 50 * 1024 * 1024) { alert('"' + f.name + '" passa de 50 MB. Suba no Google Drive e cole o link no 🔗.'); continue; }
      if (!eFoto(f) && !eVideo(f) && !podeArq()) continue;
      ARQ.push(f);
    }
    muPrevR();
  };
  function muPrevR() {
    var d = $('muPrev'); if (d) d.innerHTML = ARQ.map(function (f, i) { return '<span class="chip" style="margin:6px 6px 0 0;cursor:pointer" onclick="muTira(' + i + ')">' + (eVideo(f) ? '🎬 ' : eFoto(f) ? '🖼️ ' : '📄 ') + E(f.name.slice(0, 24)) + ' ✕</span>'; }).join('');
    muSoVer();
  }
  window.muTira = function (i) { ARQ.splice(i, 1); muPrevR(); };
  window.muLimpaArq = function () { ARQ = []; FILTRO = 'tudo'; };

  async function comprime(f) {
    if (!/^image\/(jpeg|png|webp|heic|heif)$/i.test(f.type) || f.size < 400 * 1024) return f;
    try {
      var im = await createImageBitmap(f), k = Math.min(1, 2000 / Math.max(im.width, im.height));
      var cv = document.createElement('canvas'); cv.width = Math.round(im.width * k); cv.height = Math.round(im.height * k);
      cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height);
      var b = await new Promise(function (ok) { cv.toBlob(ok, 'image/jpeg', 0.82); });
      if (!b || b.size >= f.size) return f;
      return new File([b], f.name.replace(/\.[^.]+$/, '') + '.jpg', { type: 'image/jpeg' });
    } catch (e) { return f; }
  }
  async function sobeMural(id, f, texto) {
    var tipo = eVideo(f) ? 'video' : 'imagem', ext = eVideo(f) ? (f.name.split('.').pop() || 'mp4').toLowerCase().slice(0, 5) : 'jpg';
    if (tipo === 'imagem') { f = await comprime(f); ext = /jpe?g$/i.test(f.type) ? 'jpg' : (f.name.split('.').pop() || 'jpg').toLowerCase().slice(0, 5); }
    var u = await api('mural_upload_url', { show_id: id, ext: ext });
    var r = await fetch(u.signedUrl, { method: 'PUT', headers: { 'Content-Type': f.type || 'application/octet-stream' }, body: f });
    if (!r.ok) throw new Error('Falha ao enviar ' + f.name + ' (' + r.status + ')');
    await api('mural_postar', { show_id: id, texto: texto || '', arquivo: u.path, tipo: tipo });
  }
  async function sobePasta(id, f, rs) {
    f = await comprime(f); var tipo = f.type || 'application/octet-stream';
    var u = await api('pasta_upload_url', { show_id: id, nome: f.name, tipo: tipo, tamanho: f.size });
    var r = await fetch(u.signedUrl, { method: 'PUT', headers: { 'Content-Type': tipo }, body: f });
    if (!r.ok) throw new Error('Falha ao enviar ' + f.name);
    await api('pasta_salvar', { show_id: id, caminho: u.path, nome: f.name, tipo: tipo, restrito: rs });
  }

  /* Enviar: texto (pela IA), anexos e link num toque só */
  window.muPostar = async function (id) {
    var txEl = $('muTx'), tx = txEl ? txEl.value.trim() : '', lk = $('muLk'), url = lk && !lk.hidden ? $('muLkU').value.trim() : '';
    var rs = !!($('muSo') || {}).checked, b = $('muBt');
    if (!tx && !ARQ.length && !url) return;
    if (url && !/^https:\/\//i.test(url)) return aviso('Cole um link que comece com https://', 'er');
    if (rs && ARQ.some(eVideo)) return aviso('Vídeo não fica só para a produção. Suba no Google Drive e cole o link no 🔗.', 'er');
    b.disabled = true; aviso('');
    var IA = null;
    if (tx && typeof bzIA === 'function') {
      b.innerHTML = '<span class="spin"></span> Conferindo…';
      IA = await bzIA({ tipo: 'mural', campos: { texto: tx }, rotulos: { texto: 'Mensagem do mural' }, show_id: id });
      if (!IA) { b.disabled = false; b.textContent = 'Enviar'; return; }
      tx = String(IA.campos.texto || tx).trim();
    }
    /* foto e vídeo para todos vão com a mensagem; documento e "só produção" ficam guardados com o show */
    var comMsg = ARQ.filter(function (f) { return eVideo(f) || (eFoto(f) && !rs); }), guarda = ARQ.filter(function (f) { return comMsg.indexOf(f) < 0; });
    var tot = ARQ.length, feito = 0, er = '', txFoi = false;
    function passo() { b.innerHTML = '<span class="spin"></span> ' + (tot > 1 ? 'Enviando ' + Math.min(tot, feito + 1) + ' de ' + tot + '…' : 'Enviando…'); }
    try {
      for (var i = 0; i < comMsg.length; i++) { passo(); await sobeMural(id, comMsg[i], txFoi ? '' : tx); txFoi = true; feito++; }
      if (tx && !txFoi) { passo(); await api('mural_postar', { show_id: id, texto: tx, tipo: 'texto' }); txFoi = true; }
      for (var j = 0; j < guarda.length; j++) { passo(); try { await sobePasta(id, guarda[j], rs); } catch (e) { er = guarda[j].name + ': ' + sinal(e); } feito++; }
      if (url) { passo(); await api('pasta_link', { show_id: id, url: url, nome: $('muLkN').value.trim(), restrito: rs }); }
    } catch (e) { er = sinal(e); }
    b.disabled = false; b.textContent = 'Enviar';
    if (txFoi && txEl) txEl.value = '';
    if (!er) { ARQ = []; muPrevR(); if (lk) { lk.hidden = true; $('muLkU').value = ''; $('muLkN').value = ''; } if ($('muSo')) $('muSo').checked = false; muSoVer(); }
    else aviso(er, 'er');
    if (txFoi && IA && IA.ia) { if ((IA.show && pode('agenda', 2)) || IA.acao) return muAplicarIA(id, pode('agenda', 2) ? IA.show : null, IA.acao); }
    else if (txFoi && tx && typeof muEq === 'function') { b.innerHTML = '<span class="spin"></span> Lendo…'; b.disabled = true; var lido = await muEq(id, tx); b.disabled = false; b.textContent = 'Enviar'; if (lido) return; }
    muCarregar(id);
  };

  /* ---------- a linha do tempo ---------- */
  window.muCarregar = async function (id) {
    var el = $('muLista'); if (!el) return;
    if (DADOS.id === id) desenha(); else { DADOS = { id: id }; el.innerHTML = '<span class="sub">Carregando…</span>'; }
    var pm = typeof pode === 'function' && pode('mural') ? api('mural_listar', { show_id: id }).catch(function (e) { return { erro: e }; }) : Promise.resolve({ itens: [] });
    var pp = typeof pode === 'function' && pode('agenda') ? api('pasta_listar', { show_id: id }).catch(function (e) { return { erro: e }; }) : Promise.resolve({ itens: [] });
    var r = await Promise.all([pm, pp]);
    if (DADOS.id !== id) return;
    var novo = !DADOS.mu; DADOS = { id: id, mu: r[0].itens || [], pa: r[1].itens || [], uso: r[1].uso, er: r[0].erro || r[1].erro };
    desenha(); if (novo) muFim();
  };
  /* abre como conversa: rola até o campo, com as últimas mensagens logo acima */
  window.muFim = function () { var c = $('shMural'), t = $('t-show'); if (!c || !t || t.dataset.aba !== 'mur' || !DADOS.mu || !(DADOS.mu.length + DADOS.pa.length)) return; requestAnimationFrame(function () { var r = c.getBoundingClientRect(); if (r.bottom > innerHeight - 70) scrollTo(0, scrollY + r.bottom - innerHeight + 80); }); };
  window.muFiltro = function (f) { FILTRO = f; desenha(); };
  function desenha() {
    var el = $('muLista'); if (!el || !DADOS.mu) return; var id = DADOS.id;
    var adm3 = pode('agenda', 3), eu = (typeof EU === 'object' && EU) ? EU.nome : '';
    var it = DADOS.mu.map(function (m) { return { k: 'm', t: m.criado_em, x: m }; }).concat(DADOS.pa.map(function (a) { return { k: 'a', t: a.criado_em, x: a }; }));
    it.sort(function (a, b) { return new Date(a.t) - new Date(b.t); }); /* como conversa: o mais antigo em cima, o mais novo junto do campo */
    var arq = function (i) { return i.k === 'a' || !!i.x.arquivo; }, msg = function (i) { return i.k === 'm' && !!i.x.texto; };
    var temA = it.some(arq), temM = it.some(msg), h = '';
    if (temA && temM) h += '<div class="muF" role="tablist">' + [['tudo', 'Tudo'], ['msg', 'Mensagens'], ['arq', 'Arquivos']].map(function (o) { return '<button type="button" role="tab" aria-selected="' + (FILTRO === o[0]) + '"' + (FILTRO === o[0] ? ' class="on"' : '') + ' onclick="muFiltro(\'' + o[0] + '\')">' + o[1] + '</button>'; }).join('') + '</div>';
    var vis = it.filter(function (i) { return !temA || !temM || FILTRO === 'tudo' || (FILTRO === 'arq' ? arq(i) : msg(i)); });
    h += vis.map(function (i) {
      var x = i.x;
      if (i.k === 'm') {
        var apaga = adm3 || eu === x.autor;
        return '<div class="muI"><div class="muH"><b>' + E(x.autor) + '</b> · ' + E(quando(x.criado_em)) + (apaga ? '<button type="button" class="muX" onclick="muApagar(' + Number(x.id) + ',\'' + E(id) + '\')" aria-label="Apagar">×</button>' : '') + '</div>' +
          (x.texto ? '<div class="txi" style="margin-top:4px">' + E(x.texto) + '</div>' : '') +
          (x.url ? (x.tipo === 'video' ? '<video src="' + E(x.url) + '" controls playsinline preload="metadata"></video>' : '<a href="' + E(x.url) + '" target="_blank" rel="noopener"><img src="' + E(x.url) + '" alt="Foto de ' + E(x.autor) + '" loading="lazy"></a>') : '') + '</div>';
      }
      var foto = !x.link && /^image\//.test(x.tipo || ''), href = x.link || x.url || '#', mt = x.link ? 'link' : tamTx(x.tamanho);
      return '<div class="muI"><div class="muH"><b>' + E(x.autor) + '</b> · ' + E(quando(x.criado_em)) + (x.restrito ? ' · <span class="muRs">só produção</span>' : '') + (x.apaga ? '<button type="button" class="muX" onclick="muApagarArq(' + Number(x.id) + ',\'' + E(id) + '\')" aria-label="Apagar ' + E(x.nome) + '">×</button>' : '') + '</div>' +
        (foto ? (x.url ? '<a href="' + E(x.url) + '" target="_blank" rel="noopener"><img src="' + E(x.url) + '" alt="' + E(x.nome) + '" loading="lazy"></a>' : '')
          : '<a class="muD" href="' + E(href) + '" target="_blank" rel="noopener"><span class="ic" aria-hidden="true">' + icone(x) + '</span><span><span class="nm">' + E(x.nome) + '</span><span class="mt">' + E(mt) + '</span></span></a>') + '</div>';
    }).join('');
    if (!it.length) h = '<span class="sub">' + (DADOS.er ? E(sinal(DADOS.er)) : 'Nada aqui ainda. Mensagens, fotos e documentos do show aparecem juntos.') + '</span>';
    if (DADOS.uso && DADOS.uso.bytes / DADOS.uso.limite > 0.5) h += '<div class="muUso">Espaço dos arquivos: ' + tamTx(DADOS.uso.bytes) + ' de ' + tamTx(DADOS.uso.limite) + '</div>';
    el.innerHTML = h;
  }
  window.muApagar = async function (mid, id) { if (!confirm('Apagar esta mensagem do mural?')) return; try { await api('mural_apagar', { id: mid }); muCarregar(id); } catch (e) { alert(sinal(e)); } };
  window.muApagarArq = async function (aid, id) { if (!confirm('Apagar este arquivo do show?')) return; try { await api('pasta_excluir', { id: aid }); muCarregar(id); } catch (e) { alert(sinal(e)); } };
})();
