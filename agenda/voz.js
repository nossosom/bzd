/* Lançar por voz: segure o botão e fale. A IA transcreve e monta a ação (responsável, prazo, setor) ou leva o texto para a análise de show. */
(function () {
  var ACOES = 'https://axbpgfktzmjtlntdhape.supabase.co/functions/v1/bzd-acoes';
  var MAX = 60, rec = null, cron = 0, t0 = 0, modoToque = false, soltou = false, iniciando = false, R = null;
  var DICA = 'Ex.: “Raul tem que trocar o cabo do baixo até sexta” ou um recado de show.';
  var g = function (id) { return document.getElementById(id); };
  var e2 = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var fita = function (el, m) { try { if (window.bzFita && el) window.bzFita(el, m); } catch (x) {} };
  var msg = function (t, c) { if (typeof aviso === 'function') aviso('vozMsg', t, c); };
  var dm = function (iso) { return iso.slice(8, 10) + '/' + iso.slice(5, 7); };

  var css = document.createElement('style');
  css.textContent = [
    '.bzVoz{display:flex;align-items:center;justify-content:center;gap:10px;min-height:56px;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent}',
    '.bzVoz .vLed{flex-shrink:0;width:12px;height:12px;border-radius:50%;background:var(--sulco,#25282a);box-shadow:inset 0 1px 2px rgba(0,0,0,.6)}',
    '.bzVoz.on{background:var(--fita,#ece0bf)!important;color:var(--marca,#1c1a17)!important;border-color:var(--ledVerm,#ff6b5e)!important}',
    '.bzVoz.on .vLed{background:var(--ledVerm,#ff6b5e);box-shadow:0 0 10px var(--ledVerm,#ff6b5e)}',
    '.bzVoz .vT{font-variant-numeric:tabular-nums}',
    '#vozEst{min-height:1.2em;margin:2px 0 6px;font-variant-numeric:tabular-nums}',
    '#vozBox .vOuvi{font:15px/1.45 Arquivo,system-ui,sans-serif;color:var(--marca,#1c1a17);background:var(--fita,#ece0bf);padding:10px 12px;margin:6px 0 4px;transform:rotate(-.6deg);clip-path:var(--rasgo,none)}',
    '#vozBox .vOuvi b{font-family:Marcador,Arquivo,sans-serif;font-weight:400;display:block;font-size:13px;letter-spacing:.04em;opacity:.75}',
    '#vozBox .vLin{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:0 10px}',
    '#vozBox textarea{min-height:64px}',
    '@media (prefers-reduced-motion:no-preference){.bzVoz.on .vLed{animation:bzVozP 1s ease-in-out infinite}@keyframes bzVozP{50%{opacity:.35;transform:scale(.8)}}}'
  ].join('');
  document.head.appendChild(css);

  function monta() {
    var sec = g('t-lancar'); if (!sec || g('vozBt')) return;
    var c1 = sec.querySelector('.card'); var tt = c1 && c1.querySelector('.tt'); if (!tt) return;
    var bt = document.createElement('button');
    bt.type = 'button'; bt.id = 'vozBt'; bt.className = 'btn sec bzVoz';
    bt.setAttribute('aria-describedby', 'vozEst');
    bt.innerHTML = '<span class="vLed" aria-hidden="true"></span><span class="vL">🎙️ Segure para falar</span><span class="vT"></span>';
    var est = document.createElement('div'); est.id = 'vozEst'; est.className = 'sub'; est.setAttribute('aria-live', 'polite');
    est.textContent = DICA;
    var m = document.createElement('div'); m.id = 'vozMsg';
    tt.after(bt, est, m);
    var box = document.createElement('div'); box.id = 'vozBox'; box.className = 'card hide';
    c1.after(box);
    bt.addEventListener('pointerdown', baixa);
    bt.addEventListener('pointerup', sobe);
    bt.addEventListener('pointercancel', sobe);
    bt.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    bt.addEventListener('click', function (e) { if (e.detail === 0) { if (rec) para(); else { modoToque = true; comeca(); } } });
  }

  function rotulo(t, tempo) { var b = g('vozBt'); if (!b) return; b.querySelector('.vL').textContent = t; b.querySelector('.vT').textContent = tempo || ''; }
  function estado(t) { var s = g('vozEst'); if (s) s.textContent = t || DICA; }

  function baixa(e) {
    if (e.button && e.button !== 0) return;
    e.preventDefault();
    if (rec || iniciando) { if (modoToque) para(); return; }
    soltou = false; modoToque = false; t0 = Date.now();
    try { g('vozBt').setPointerCapture(e.pointerId); } catch (x) {}
    comeca();
  }
  function sobe() {
    if (modoToque) return;
    soltou = true;
    if (!rec && !iniciando) return;
    if (Date.now() - t0 < 450) { modoToque = true; soltou = false; estado('Gravando. Toque de novo para terminar.'); return; }
    if (rec) para();
  }

  async function comeca() {
    if (!navigator.mediaDevices || !window.MediaRecorder) { msg('Este navegador não grava áudio. Digite a mensagem no campo abaixo.', 'er'); return; }
    iniciando = true; msg('');
    var st;
    try { st = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); }
    catch (x) { iniciando = false; msg('Não consegui usar o microfone. Libere o microfone para o BZD nas permissões do navegador e tente de novo.', 'er'); return; }
    iniciando = false;
    if (soltou && !modoToque) { st.getTracks().forEach(function (t) { t.stop(); }); estado('Segure o botão enquanto fala, ou toque uma vez para começar e outra para terminar.'); return; }
    var partes = [], r;
    try { r = new MediaRecorder(st); } catch (x) { st.getTracks().forEach(function (t) { t.stop(); }); msg('Não consegui gravar neste aparelho.', 'er'); return; }
    rec = r; t0 = Date.now();
    r.ondataavailable = function (ev) { if (ev.data && ev.data.size) partes.push(ev.data); };
    r.onstop = function () { st.getTracks().forEach(function (t) { t.stop(); }); envia(new Blob(partes, { type: r.mimeType || 'audio/webm' }), (Date.now() - t0) / 1000); };
    r.start(250);
    var b = g('vozBt'); b.classList.add('on'); b.setAttribute('aria-pressed', 'true');
    try { navigator.vibrate && navigator.vibrate(20); } catch (x) {}
    rotulo(modoToque ? 'Toque para terminar' : 'Solte para terminar', '0:00');
    estado(modoToque ? 'Gravando. Toque de novo para terminar.' : 'Gravando… fale e solte o botão.');
    cron = setInterval(function () {
      var s = Math.floor((Date.now() - t0) / 1000);
      rotulo(modoToque ? 'Toque para terminar' : 'Solte para terminar', Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'));
      if (s >= MAX) para();
    }, 250);
  }

  function para() {
    clearInterval(cron);
    var b = g('vozBt'); if (b) { b.classList.remove('on'); b.removeAttribute('aria-pressed'); }
    rotulo('🎙️ Segure para falar', '');
    modoToque = false;
    if (rec && rec.state !== 'inactive') { try { rec.stop(); } catch (x) {} }
    rec = null;
  }

  // Converte para WAV 16 kHz mono: o Gemini não lê webm, e assim o tamanho fica previsível.
  async function wav16(blob) {
    var AC = window.AudioContext || window.webkitAudioContext; if (!AC || !window.OfflineAudioContext) throw 0;
    var ac = new AC(), buf;
    try { buf = await ac.decodeAudioData(await blob.arrayBuffer()); } finally { try { ac.close(); } catch (x) {} }
    var n = Math.max(1, Math.ceil(buf.duration * 16000)), oc = new OfflineAudioContext(1, n, 16000);
    var src = oc.createBufferSource(); src.buffer = buf; src.connect(oc.destination); src.start();
    var d = (await oc.startRendering()).getChannelData(0), dv = new DataView(new ArrayBuffer(44 + d.length * 2));
    var w = function (o, s) { for (var i = 0; i < s.length; i++) dv.setUint8(o + i, s.charCodeAt(i)); };
    w(0, 'RIFF'); dv.setUint32(4, 36 + d.length * 2, true); w(8, 'WAVEfmt '); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 1, true);
    dv.setUint32(24, 16000, true); dv.setUint32(28, 32000, true); dv.setUint16(32, 2, true); dv.setUint16(34, 16, true); w(36, 'data'); dv.setUint32(40, d.length * 2, true);
    for (var i = 0; i < d.length; i++) { var v = Math.max(-1, Math.min(1, d[i])); dv.setInt16(44 + i * 2, v < 0 ? v * 0x8000 : v * 0x7fff, true); }
    return new Blob([dv.buffer], { type: 'audio/wav' });
  }
  function b64(blob) { return new Promise(function (ok, er) { var f = new FileReader(); f.onload = function () { ok(String(f.result).split(',')[1] || ''); }; f.onerror = er; f.readAsDataURL(blob); }); }

  async function envia(blob, seg) {
    if (seg < 1 || blob.size < 1500) { estado('Ficou curto demais. Segure o botão e fale a frase inteira.'); return; }
    var b = g('vozBt'); b.disabled = true; rotulo('Ouvindo o que você falou…', ''); b.querySelector('.vL').insertAdjacentHTML('afterbegin', '<span class="spin"></span> ');
    estado('A IA está transcrevendo.');
    try {
      var a = blob, mime = 'audio/wav';
      try { a = await wav16(blob); } catch (x) { mime = String(blob.type || 'audio/webm').split(';')[0]; }
      var r = await api('voz', { audio: { mime: mime, b64: await b64(a) } });
      mostra(r);
    } catch (x) {
      msg(x instanceof TypeError ? 'Sem internet agora. O áudio não foi enviado; tente de novo quando tiver sinal.' : (x.message || 'Não consegui ouvir o áudio.'), 'er');
      estado('');
    } finally { b.disabled = false; rotulo('🎙️ Segure para falar', ''); }
  }

  function praMensagem(tr) {
    var t = g('txt'); if (!t) return;
    t.value = (t.value.trim() ? t.value.trim() + '\n' : '') + tr;
    fecha(false);
    if (typeof analisar === 'function') analisar();
  }

  function mostra(r) {
    R = r; estado('');
    if (r.tipo !== 'acao' || !r.acao) {
      if (r.tipo === 'show') { estado('Ouvi: “' + r.transcricao + '”. Procurando o show…'); praMensagem(r.transcricao); return; }
      var t = g('txt'); if (t) t.value = (t.value.trim() ? t.value.trim() + '\n' : '') + r.transcricao;
      msg('Não entendi se é uma ação ou um recado de show. O texto está no campo abaixo: confira e toque em Analisar.', 'q');
      return;
    }
    var a = r.acao, box = g('vozBox');
    var ouvi = '<div class="vOuvi"><b>OUVI</b>“' + e2(r.transcricao) + '”</div>';
    if (!r.cria_acao) {
      box.innerHTML = '<div class="tt">Ação por voz</div>' + ouvi +
        '<div class="sub">Só quem cuida das Ações pode criar ações. Você pode lançar o texto como mensagem de show, ou mandar para quem cuida das Ações.</div>' +
        '<button class="btn" type="button" id="vzMsgB">Lançar como mensagem</button><button class="btn sec" type="button" id="vzX">Descartar</button>';
    } else {
      var ps = (r.pessoas || []).map(function (p) { return '<option value="' + e2(p.id) + '"' + (String(p.id) === String(a.responsavel_id) ? ' selected' : '') + '>' + e2(p.nome) + '</option>'; }).join('');
      var op = function (l, v) { return l.map(function (x) { return '<option' + (x === v ? ' selected' : '') + '>' + e2(x) + '</option>'; }).join(''); };
      var aviso2 = !a.responsavel_id && a.responsavel_falado ? '<div class="sub" style="margin-top:4px">Não achei “' + e2(a.responsavel_falado) + '” na equipe. Escolha a pessoa.</div>' : '';
      box.innerHTML = '<div class="tt">Confira a ação</div>' + ouvi +
        '<label for="vzA">Ação</label><textarea id="vzA" maxlength="300">' + e2(a.texto) + '</textarea>' +
        '<label for="vzR">Responsável</label><select id="vzR"><option value="">Quem cuida do setor</option>' + ps + '</select>' + aviso2 +
        '<label for="vzP">Prazo</label><input id="vzP" type="date" value="' + e2(a.prazo_data || '') + '">' +
        (a.prazo_data ? '' : '<div class="sub" style="margin-top:4px">' + (a.prazo_texto && a.prazo_texto !== 'A definir' ? 'Você falou “' + e2(a.prazo_texto) + '”. Escolha a data, se quiser.' : 'Sem prazo falado. Fica “A definir” se não escolher uma data.') + '</div>') +
        '<div class="vLin"><div><label for="vzS">Setor</label><select id="vzS">' + op(r.setores || [], a.setor) + '</select></div><div><label for="vzT">Tema</label><select id="vzT">' + op(r.temas || [], a.tema) + '</select></div></div>' +
        '<button class="btn" type="button" id="vzOk">✅ Salvar ação</button><button class="btn sec" type="button" id="vzMsgB">Não é ação: lançar como mensagem</button><button class="btn sec" type="button" id="vzX">Descartar</button><div id="vzMsg"></div>';
      g('vzOk').onclick = salva;
    }
    g('vzMsgB').onclick = function () { praMensagem(r.transcricao); };
    g('vzX').onclick = function () { fecha(true); };
    box.classList.remove('hide');
    fita(box, 'cola');
    box.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  }

  function fecha(anima) {
    var box = g('vozBox'); if (!box || box.classList.contains('hide')) return;
    if (anima) { fita(box, 'rasga'); setTimeout(function () { box.classList.add('hide'); box.innerHTML = ''; }, 380); }
    else { box.classList.add('hide'); box.innerHTML = ''; }
  }

  async function salva() {
    var bt = g('vzOk'), tx = g('vzA').value.trim(), pd = g('vzP').value;
    if (!tx) { aviso('vzMsg', 'Escreva a ação.', 'er'); return; }
    bt.disabled = true; bt.innerHTML = '<span class="spin"></span> Salvando…';
    var dados = { acao: tx, prazo: pd ? dm(pd) : 'A definir', prazo_data: pd || null, setor: g('vzS').value, tema: g('vzT').value };
    if (g('vzR').value) dados.responsavel_id = isNaN(+g('vzR').value) ? g('vzR').value : +g('vzR').value;
    try {
      var j = await fetch(ACOES, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ acao: 'acao_salvar', codigo: COD, dados: dados }) }).then(function (r) { return r.json(); });
      if (j.erro) throw new Error(j.erro);
      var quem = g('vzR').value ? g('vzR').selectedOptions[0].textContent : 'quem cuida de ' + dados.setor;
      fecha(false);
      msg('Ação salva: ' + tx + ' · ' + quem + (pd ? ' · até ' + dm(pd) : '') + '. Ela já aparece em Ações.', 'ok');
      fita(g('vozMsg'), 'cola');
    } catch (x) {
      bt.disabled = false; bt.textContent = '✅ Salvar ação';
      aviso('vzMsg', x instanceof TypeError ? 'Sem internet agora. Nada foi salvo; tente de novo.' : x.message, 'er');
    }
  }

  window.bzVoz = { mostra: mostra };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', monta); else monta();
})();
