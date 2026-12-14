/* BZD: Pasta do show (dez/2026). Fotos, PDFs e documentos do show num lugar só, mais links do Google Drive
   para vídeo e arquivo grande. Arquivos ficam no Storage privado; o app só abre por link assinado da função bzd.
   "Só produção" esconde o arquivo de quem não edita shows (contrato, nota, recibo). */
(function () {
  var MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  function E(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function tamTx(n) { n = +n || 0; if (n < 1024 * 1024) return Math.max(1, Math.round(n / 1024)) + ' KB'; if (n < 1024 * 1024 * 1024) return (n / 1048576).toLocaleString('pt-BR', { maximumFractionDigits: n < 1e7 ? 1 : 0 }) + ' MB'; return (n / 1073741824).toLocaleString('pt-BR', { maximumFractionDigits: 2 }) + ' GB'; }
  function quando(t) { var d = new Date(t); return d.getDate() + ' ' + MES[d.getMonth()]; }
  function icone(x) { var t = String(x.tipo || ''); if (x.link) return '🔗'; if (/^image\//.test(t)) return ''; if (/pdf/.test(t)) return '📄'; if (/sheet|excel|csv/.test(t)) return '📊'; if (/presentation|powerpoint/.test(t)) return '📽️'; if (/^audio\//.test(t)) return '🎵'; return '📝'; }
  var ACEITA = 'image/*,application/pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.odt,.ods,.odp,.txt,.csv,.rtf,audio/*';

  var css = document.createElement('style');
  css.textContent = [
    '.bzPa{margin-top:18px}',
    '.bzPa h3{margin:0 0 8px;font:800 18px/1.2 "Barlow Condensed",Inter,sans-serif;letter-spacing:.04em;text-transform:uppercase;color:var(--gaffer,#fdbe00)}',
    '.bzPa-sub{font-size:13px;color:var(--mut,#aaa);line-height:1.45;margin:0 0 10px}',
    '.bzPa-g{display:grid;grid-template-columns:repeat(auto-fill,minmax(96px,1fr));gap:8px;margin-bottom:10px}',
    '.bzPa-f{position:relative;aspect-ratio:1;border-radius:12px;overflow:hidden;background:var(--card,#1b1a18);border:1px solid var(--line,#333)}',
    '.bzPa-f img{width:100%;height:100%;object-fit:cover;display:block}',
    '.bzPa-l{display:flex;align-items:center;gap:10px;min-height:52px;padding:6px 0;border-bottom:1px solid var(--line,#2a2a2a)}',
    '.bzPa-l .ic{flex-shrink:0;width:36px;text-align:center;font-size:22px}',
    '.bzPa-l a.ab{flex:1;min-width:0;color:inherit;text-decoration:none}',
    '.bzPa-l .nm{display:block;font-size:15px;line-height:1.3;overflow-wrap:anywhere}',
    '.bzPa-l .mt{display:block;font-size:12px;color:var(--mut,#aaa);font-variant-numeric:tabular-nums;margin-top:2px}',
    '.bzPa .rs{color:var(--laranja,#ff9f43)}',
    '.bzPa-x{flex-shrink:0;min-width:40px;height:40px;border:0;background:transparent;color:var(--mut,#aaa);font-size:18px;cursor:pointer}',
    '.bzPa-f .bzPa-x{position:absolute;top:2px;right:2px;min-width:32px;height:32px;border-radius:50%;background:rgba(0,0,0,.55);color:#fff;font-size:15px}',
    '.bzPa-f .rsF{position:absolute;left:4px;bottom:4px;font-size:11px;background:rgba(0,0,0,.65);color:#fff;border-radius:6px;padding:2px 6px}',
    '.bzPa-a{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}.bzPa-a .btn{flex:1 1 45%}',
    '.bzPa-op{display:flex;align-items:center;gap:8px;min-height:40px;font-size:14px;color:var(--mut,#aaa);margin-top:6px}.bzPa-op input{width:20px;height:20px;accent-color:var(--gaffer,#fdbe00)}',
    '.bzPa-lk{display:none;gap:8px;flex-direction:column;margin-top:10px}.bzPa-lk.on{display:flex}',
    '.bzPa-lk input[type=url],.bzPa-lk input[type=text]{min-height:44px;font-size:16px}',
    '.bzPa-uso{margin-top:12px;font-size:12px;color:var(--mut,#aaa);font-variant-numeric:tabular-nums}.bzPa-uso i{display:block;height:6px;border-radius:3px;background:rgba(255,255,255,.08);margin-top:5px;overflow:hidden}.bzPa-uso i b{display:block;height:100%;background:var(--gaffer,#fdbe00)}',
    '.bzPa-m{min-height:18px;margin-top:8px;font-size:13px}'
  ].join('\n');
  document.head.appendChild(css);

  var CACHE = {};
  function render(el, j) {
    var id = el.dataset.id, it = j.itens || [], fotos = it.filter(function (x) { return !x.link && /^image\//.test(x.tipo || ''); }), outros = it.filter(function (x) { return fotos.indexOf(x) < 0; });
    var h = '<h3>Pasta do show</h3>';
    if (!it.length) h += '<p class="bzPa-sub">' + (j.edita ? 'Contrato, rider enviado, fotos e documentos deste show ficam aqui. Vídeo ou arquivo grande: cole o link do Google Drive.' : 'Nenhum arquivo neste show ainda.') + '</p>';
    if (fotos.length) h += '<div class="bzPa-g">' + fotos.map(function (x) {
      return '<div class="bzPa-f">' + (x.url ? '<a href="' + E(x.url) + '" target="_blank" rel="noopener" aria-label="Abrir ' + E(x.nome) + '"><img src="' + E(x.url) + '" alt="' + E(x.nome) + '" loading="lazy"></a>' : '') + (x.restrito ? '<span class="rsF">Só produção</span>' : '') + (x.apaga ? '<button type="button" class="bzPa-x" data-del="' + x.id + '" aria-label="Apagar ' + E(x.nome) + '">×</button>' : '') + '</div>';
    }).join('') + '</div>';
    h += outros.map(function (x) {
      var href = x.link || x.url || '#';
      var mt = [x.link ? 'link' : tamTx(x.tamanho), x.autor, quando(x.criado_em)].filter(Boolean).join(' · ');
      return '<div class="bzPa-l"><span class="ic" aria-hidden="true">' + icone(x) + '</span><a class="ab" href="' + E(href) + '" target="_blank" rel="noopener"><span class="nm">' + E(x.nome) + '</span><span class="mt">' + E(mt) + (x.restrito ? ' · <span class="rs">só produção</span>' : '') + '</span></a>' + (x.apaga ? '<button type="button" class="bzPa-x" data-del="' + x.id + '" aria-label="Apagar ' + E(x.nome) + '">×</button>' : '') + '</div>';
    }).join('');
    if (j.edita) {
      h += '<label class="bzPa-op"><input type="checkbox" class="rsChk"> Só produção (some para quem não edita shows)</label>' +
        '<div class="bzPa-a"><button type="button" class="btn" data-a="up">📎 Adicionar arquivo</button><button type="button" class="btn sec" data-a="lk">🔗 Link do Drive</button></div>' +
        '<input type="file" class="upIn" multiple accept="' + ACEITA + '" hidden>' +
        '<div class="bzPa-lk"><input type="url" class="lkU" placeholder="https://drive.google.com/…" inputmode="url" autocomplete="off" aria-label="Link do Google Drive"><input type="text" class="lkN" placeholder="Nome (ex.: Vídeo da passagem de som)" aria-label="Nome do link"><button type="button" class="btn" data-a="lks">Salvar link</button></div>';
    }
    h += '<div class="bzPa-m" role="status"></div>';
    if (j.uso) { var pc = Math.min(100, j.uso.bytes / j.uso.limite * 100); h += '<div class="bzPa-uso">Espaço usado em todas as pastas: ' + tamTx(j.uso.bytes) + ' de ' + tamTx(j.uso.limite) + ' (' + pc.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + '%)<i><b style="width:' + Math.max(1, pc) + '%"></b></i></div>'; }
    el.innerHTML = h; el.dataset.ok = id;
  }
  function msg(el, t, c) { var m = el.querySelector('.bzPa-m'); if (m) { m.textContent = t || ''; m.style.color = c === 'er' ? 'var(--bad,#ff6161)' : 'var(--ok,#63d297)'; } }
  async function carrega(el) {
    var id = el.dataset.id; if (!id || typeof api !== 'function') return;
    if (CACHE[id]) render(el, CACHE[id]); else el.innerHTML = '<h3>Pasta do show</h3><p class="bzPa-sub">Carregando…</p>';
    try { var j = await api('pasta_listar', { show_id: id }); CACHE[id] = j; if (el.isConnected && el.dataset.id === id) render(el, j); }
    catch (e) { if (!CACHE[id]) el.innerHTML = '<h3>Pasta do show</h3><p class="bzPa-sub">' + E(e instanceof TypeError ? 'Sem sinal: a pasta abre quando a internet voltar.' : (e.message || 'Não consegui abrir a pasta.')) + '</p>'; }
  }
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
  async function sobe(el, files) {
    var id = el.dataset.id, rs = !!(el.querySelector('.rsChk') || {}).checked, ok = 0, er = '';
    for (var i = 0; i < files.length; i++) {
      msg(el, 'Enviando ' + (i + 1) + ' de ' + files.length + '…');
      try {
        var f = await comprime(files[i]);
        var tipo = f.type || 'application/octet-stream';
        var u = await api('pasta_upload_url', { show_id: id, nome: f.name, tipo: tipo, tamanho: f.size });
        var r = await fetch(u.signedUrl, { method: 'PUT', headers: { 'Content-Type': tipo }, body: f });
        if (!r.ok) throw new Error('Falha ao enviar ' + f.name);
        await api('pasta_salvar', { show_id: id, caminho: u.path, nome: f.name, tipo: tipo, restrito: rs });
        ok++;
      } catch (e) { er = (files[i].name + ': ' + (e instanceof TypeError ? 'sem sinal' : (e.message || 'erro'))); }
    }
    delete CACHE[id]; await carrega(el);
    msg(el, er ? (ok ? ok + ' enviado(s). ' : '') + er : (ok === 1 ? 'Arquivo guardado na pasta.' : ok + ' arquivos guardados na pasta.'), er ? 'er' : 'ok');
  }
  document.addEventListener('click', async function (e) {
    var el = e.target.closest('.bzPa'); if (!el) return;
    var b = e.target.closest('[data-a],[data-del]'); if (!b) return;
    if (b.dataset.a === 'up') return el.querySelector('.upIn').click();
    if (b.dataset.a === 'lk') { var bx = el.querySelector('.bzPa-lk'); bx.classList.toggle('on'); if (bx.classList.contains('on')) bx.querySelector('.lkU').focus(); return; }
    if (b.dataset.a === 'lks') {
      var url = el.querySelector('.lkU').value.trim(), nm = el.querySelector('.lkN').value.trim();
      if (!/^https:\/\//i.test(url)) return msg(el, 'Cole um link que comece com https://', 'er');
      b.disabled = true;
      try { await api('pasta_link', { show_id: el.dataset.id, url: url, nome: nm, restrito: !!el.querySelector('.rsChk').checked }); delete CACHE[el.dataset.id]; await carrega(el); msg(el, 'Link guardado na pasta.'); }
      catch (x) { msg(el, x.message || 'Não consegui salvar o link.', 'er'); b.disabled = false; }
      return;
    }
    if (b.dataset.del) {
      if (!confirm('Apagar este arquivo da pasta do show? Não dá para desfazer.')) return;
      try { await api('pasta_excluir', { id: +b.dataset.del }); delete CACHE[el.dataset.id]; await carrega(el); msg(el, 'Arquivo apagado.'); }
      catch (x) { msg(el, x.message || 'Não consegui apagar.', 'er'); }
    }
  });
  document.addEventListener('change', function (e) {
    var inp = e.target.closest('.bzPa .upIn'); if (!inp || !inp.files.length) return;
    var fs = Array.prototype.slice.call(inp.files, 0, 10); inp.value = '';
    sobe(inp.closest('.bzPa'), fs);
  });
  /* a página do show é redesenhada a cada abertura: preenche a pasta quando ela aparece */
  function varre() { document.querySelectorAll('.bzPa').forEach(function (el) { if (el.dataset.ok !== el.dataset.id && !el.dataset.ld) { el.dataset.ld = 1; carrega(el).finally(function () { delete el.dataset.ld; }); } }); }
  new MutationObserver(varre).observe(document.body, { childList: true, subtree: true });
  varre();
})();
