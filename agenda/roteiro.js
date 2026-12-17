/* BZD: roteiro do show para mandar no WhatsApp (dez/2026).
   Monta um texto com data, horários, endereço, equipamentos e informações da casa, hotel, transporte e contatos do show.
   Quem envia é a pessoa: o app só abre o WhatsApp com o texto pronto, copia ou compartilha. */
(function () {
  var MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  var DS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
  function E(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function hm(v) { var m = String(v || '').match(/(\d{1,2})(?:[:hH](\d{2}))?/); return m ? { h: +m[1], m: +(m[2] || 0) } : null; }
  function hora(v) { var t = hm(v); return t ? t.h + 'h' + (t.m ? ('0' + t.m).slice(-2) : '') : ''; }
  function dig(t) { return String(t || '').replace(/\D/g, ''); }
  function foneBR(t) { var d = dig(t); if (d.length === 13 && d.indexOf('55') === 0) d = d.slice(2); if (d.length === 11) return '(' + d.slice(0, 2) + ') ' + d.slice(2, 7) + '-' + d.slice(7); if (d.length === 10) return '(' + d.slice(0, 2) + ') ' + d.slice(2, 6) + '-' + d.slice(6); return String(t || '').trim(); }
  function linhas(info) {
    var out = [], dentro = false;
    String(info || '').split('\n').some(function (l) {
      l = l.trim();
      if (/^—\s*Do último show aqui/i.test(l)) return true;
      if (/^Equipamentos do contratante:?$/i.test(l) || /^—\s*O que a casa tem/i.test(l)) { dentro = true; return false; }
      if (dentro) { if (!l || /^—/.test(l) || /^observa/i.test(l)) dentro = false; else return false; }
      if (l) out.push(l); return false;
    });
    return out;
  }
  var HOR = /(chegad|montag|desmont|passagem|soundcheck|sound check|\balô\b|camarim|abertura|show às|show as|in[íi]cio|t[ée]rmino|libera[çc][ãa]o|carga|descarga)/i;
  /* montagem estimada: 2 h antes do show, só se ninguém escreveu a montagem */
  function montEst(s){var inf=String(s.info||'').split(/—\s*Do último show aqui/i)[0];if(/montag/i.test(inf))return '';var m=String(s.inicio||'').match(/(\d{1,2})(?:[:hH](\d{2}))?/);if(!m)return '';var ini=+m[1]*60+(+(m[2]||0)),t=((ini-120)%1440+1440)%1440,p=inf.match(/passagem[^\n\d]{0,30}(\d{1,2})(?:[:hH](\d{2}))?/i);if(p){var pm=+p[1]*60+(+(p[2]||0));if(pm<=t||(ini<120&&pm>ini))return '';}var h=Math.floor(t/60),mi=t%60;return h+'h'+(mi?('0'+mi).slice(-2):'');}
  function horarios(s, L) {
    var r = [], hi = hora(s.inicio), hf = hora(s.fim);
    if (hi || hf) r.push('Show ' + (hi || '?') + (hf ? '–' + hf : ''));
    var me = montEst(s); if (me) r.push('Montagem ' + me + ' (estimada)');
    L.forEach(function (l) { if (HOR.test(l) && !/^(contato|observa)/i.test(l) && l.length <= 140 && r.length < 8) r.push(l.replace(/^[-•*]\s*/, '')); });
    return r;
  }
  var PAP = { produtor: 'Produção da casa', tecnico: 'Técnica da casa', prod_camarim: 'Camarim', locadora: 'Locadora', mot_banda: 'Motorista da banda', mot_artistas: 'Motorista de artistas', mot_tecnica: 'Motorista da técnica', mot_equip: 'Motorista do equipamento' };
  function contatos(s, L) {
    var r = [], vistos = {}, det = s.contatos_evento_det || {};
    Object.keys(PAP).forEach(function (k) { var v = det[k]; (Array.isArray(v) ? v : v ? [v] : []).forEach(function (c) { var d = dig(c.telefone), ch = d || c.nome; if (!ch || vistos[ch]) return; vistos[ch] = 1; r.push({ nome: c.nome || '', papel: PAP[k], tel: c.telefone || '' }); }); });
    L.forEach(function (l) {
      var m = l.match(/^contatos?(\s+t[ée]cnico da casa)?\s*:\s*(.+)$/i); if (!m) return;
      var tc = !!m[1];
      if (tc) { var pp = m[2].split(/\s*·\s*/), dt = dig(pp[1]); if (dt && vistos[dt]) return; if (dt) vistos[dt] = 1; if (pp[0] || dt) r.push({ nome: pp[0] || '', papel: 'Técnica da casa', tel: pp[1] || '' }); return; }
      m = [m[0], m[2]];
      var p = m[1].match(/(\+?\d[\d\s().-]{7,}\d)/), tel = p ? p[1] : '', d = dig(tel);
      if (d && vistos[d]) return;
      var nome = m[1].replace(tel, '').replace(/\s*[–—-]\s*$/, '').trim();
      var f = nome.match(/\(([^)]+)\)\s*$/), papel = f ? f[1] : ''; if (f) nome = nome.replace(f[0], '').trim();
      if (!nome && !d) return; if (d) vistos[d] = 1;
      r.push({ nome: nome, papel: papel, tel: tel });
    });
    return r.slice(0, 10);
  }
  /* Equipamentos e informações da casa: só o que veio deste show (lista do contratante, formulário e anotações)
     e a ficha técnica salva desta mesma casa. Energia, gerador e pratos ficam de fora (pedido do Artur). */
  var PRATO = /^pratos?( d[ae] bateria)?( sim| nao)?$/;
  var ENERG = /(gerador|energia|voltagem|kva|quadro de for|\b(110|127|220)\s?v\b)/i;
  var TEC = /(\bpalco|\bp\.a\.|\bpa\b|\bmesa|console|multicabo|split|monitor|side ?fill|in.?ear|\bspots?\b|bateria|ferragens|percuss|pratic[áa]ve|\bluz\b|ilumina|\bled\b|tel[ãa]o|\bhouse\b|\bfoh\b|camarim|backline|microfone|\bmics?\b|pedesta|amplificador|\bcubos?\b|\bx32\b|\bm32\b|\bcl5\b|\bql\d|\bdm\d\b|sq-?\d|\bwing\b|digico|behringer|yamaha|midas|allen)/i;
  var EQN = BZD_CAT.nomes(); /* catálogo único: agenda/catalogo.js */
  function nrm(x) { return String(x || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim(); }
  function casaKey(s) { return nrm(String(s.titulo || '').replace(/\[[^\]]*\]/g, '').split(/\s[–—-]\s/)[0]); }
  function fichaDe(s) {
    var k = casaKey(s); if (!k || k.length < 2) return null;
    try { return (JSON.parse(localStorage.getItem('bzd_fichas') || '[]') || []).find(function (f) { return f && f.chave === k; }) || null; } catch (e) { return null; }
  }
  function casa(s) {
    var eq = [], tem = [], nao = [], notas = [], vis = {}, modo = '';
    function add(a, x) { x = String(x || '').replace(/\s+/g, ' ').trim(); var k = nrm(x); if (!k || vis[k]) return; vis[k] = 1; a.push(x); }
    function item(t) { var n = nrm(t); return EQN.some(function (e) { var ne = nrm(e); return n === ne + ' sim' || n === ne + ' nao' || n.indexOf(ne + ' sim') === 0 && vis[ne]; }); }
    /* equipamentos do contratante: campo próprio do show (shows.equip), lido pelo catálogo único */
    var eqo = (window.BZD_CAT && BZD_CAT.porNome(s.equip)) || {};
    Object.keys(eqo).forEach(function (n) { var v = eqo[n]; if (v === 'SIM') add(tem, n); else if (v === 'NÃO') add(nao, n); else add(eq, n + ': ' + v); vis[nrm(n)] = 1; });
    String(s.info || '').split(/—\s*Do último show aqui/i)[0].split('\n').forEach(function (l) {
      var t = l.trim().replace(/^[-•*]\s*/, '');
      if (!t) { modo = ''; return; }
      if (/^Equipamentos do contratante:?$/i.test(t)) { modo = 'eq'; return; }
      if (/^—\s*O que a casa tem/i.test(t)) { modo = 'casa'; return; }
      if (/^—/.test(t)) { modo = ''; return; }
      if (ENERG.test(t)) return;
      var tk = nrm(t.replace(/\s*:\s*(sim|n[ãa]o)\s*$/i, '').replace(/\s*\(sim\)\s*$/i, '').replace(/^sem\s+/i, ''));
      if (PRATO.test(tk)) return;
      if (modo === 'eq') {
        var m = t.match(/^(.+?)\s*:\s*(.+)$/); if (!m) return;
        if (/^sim$/i.test(m[2])) { add(tem, m[1]); vis[nrm(m[1])] = 1; } else if (/^n[ãa]o$/i.test(m[2])) { add(nao, m[1]); vis[nrm(m[1])] = 1; } else add(eq, m[1] + ': ' + m[2]);
        return;
      }
      if (modo === 'casa') {
        if (/^observa/i.test(t)) modo = '';
        else { var a = t.match(/^(.+?)\s*\(sim\)$/i), b = t.match(/^sem\s+(.+)$/i); if (a) add(/:/.test(a[1]) ? eq : tem, a[1]); else if (b) add(nao, b[1]); else add(eq, t); return; }
      }
      if (/^observa[çc][õo]es\s*:/i.test(t)) { add(notas, t.replace(/^observa[çc][õo]es\s*:\s*/i, 'Obs.: ')); return; }
      if (/^(status|cidade|local|hor[áa]rio|endere[çc]o|contatos?\b|show\b|do mural|📋|in[íi]cio|t[ée]rmino)/i.test(t)) return;
      if (TEC.test(t) && t.length <= 160 && !item(t)) add(notas, t.replace(/\s+sim$/i, ''));
    });
    var f = fichaDe(s), fl = [];
    if (f) [['pa', 'PA'], ['mesa', 'Mesa de som'], ['monitores', 'Monitores'], ['outros', 'Outros']].forEach(function (c) {
      var v = String(f[c[0]] || '').trim(); if (!v) return;
      var ja = eq.concat(tem, nao).some(function (x) { return nrm(x).indexOf(nrm(c[1])) === 0; });
      if (!ja || c[0] === 'outros') fl.push(c[1] + ': ' + v.replace(/\n+/g, ' · '));
    });
    var low = function (x) { return /^[A-Z]{2,}/.test(x) ? x : x.charAt(0).toLowerCase() + x.slice(1); };
    var L = eq.slice();
    if (tem.length) L.push('Tem: ' + tem.map(low).join(', '));
    if (nao.length) L.push('Não tem: ' + nao.map(low).join(', '));
    L = L.concat(notas, fl.map(function (x) { return x + ' (ficha da casa)'; }));
    return L.slice(0, 14);
  }
  window.bzCasaRoteiro = casa;
  function texto(s, op) {
    op = op || {};
    var L = linhas(s.info), H = horarios(s, L), C = contatos(s, L), loc = String(s.local || '').trim();
    var p = String(s.data).split('-'), d = new Date(+p[0], +p[1] - 1, +p[2]);
    var t = ['*' + String(s.titulo || 'Show').trim() + '*', '📅 ' + DS[d.getDay()] + ', ' + (+p[2]) + ' de ' + MES[+p[1] - 1]];
    if (H.length) { t.push('', '🕘 *Horários*'); H.forEach(function (x) { t.push('• ' + x); }); }
    if (loc && !/indefinid/i.test(loc)) t.push('', '📍 *Endereço:* ' + loc, 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(loc));
    var CA = op.casa !== false ? casa(s) : [];
    if (CA.length) { t.push('', '🎛️ *Equipamentos e informações da casa*'); CA.forEach(function (x) { t.push('• ' + x); }); }
    if (op.hotel !== false) {
      var ht = String(s.hotel || '').trim(), tr = String(s.transporte || '').trim();
      if (ht) t.push('', '🏨 *Hotel:* ' + ht.replace(/\n+/g, ' · '));
      if (tr) { if (!ht) t.push(''); t.push('🚐 *Transporte:* ' + tr.replace(/\n+/g, ' · ')); }
    }
    if (op.contatos !== false && C.length) {
      t.push('', '📞 *Contatos*');
      C.forEach(function (c) { t.push('• ' + [c.nome || c.papel, c.nome && c.papel ? '(' + c.papel + ')' : ''].filter(Boolean).join(' ') + (c.tel ? ': ' + foneBR(c.tel) : '')); });
    }
    return t.join('\n').replace(/\n{3,}/g, '\n\n');
  }

  var css = document.createElement('style');
  css.textContent = [
    '.bzR{position:fixed;inset:0;z-index:100000;background:rgba(0,0,0,.55);display:flex;align-items:flex-end;justify-content:center;overscroll-behavior:contain}',
    '.bzR[hidden]{display:none}',
    '.bzR-c{width:100%;max-width:560px;max-height:92dvh;display:flex;flex-direction:column;background:var(--painel,#1b1b1e);color:var(--tx,#f3f3ef);border-radius:6px 6px 0 0;padding:16px max(16px,env(safe-area-inset-right)) calc(16px + env(safe-area-inset-bottom)) max(16px,env(safe-area-inset-left));box-shadow:0 -8px 30px rgba(0,0,0,.4)}',
    '.bzR-h{display:flex;align-items:center;gap:10px;margin-bottom:10px}.bzR-h b{flex:1;min-width:0;font:22px/1.2 Marcador,Arquivo,sans-serif;color:var(--destL,#ffd60a)}',
    '.bzR-x{flex-shrink:0;min-width:44px;height:40px;border:0;background:transparent;color:var(--tx,#f3f3ef);font-size:15px;cursor:pointer}',
    '.bzR-op[hidden],.bzR-op label[hidden]{display:none}.bzR-op{display:flex;gap:16px;flex-wrap:wrap;margin:0 0 10px;font-size:14px;color:var(--mut,#a8a8a3)}.bzR-op label{display:flex;align-items:center;gap:6px;min-height:36px}.bzR-op input{width:20px;height:20px;accent-color:var(--destL,#ffd60a)}',
    '.bzR-t{flex:1;min-height:120px;overflow:auto;white-space:pre-wrap;overflow-wrap:anywhere;font:400 14px/1.5 Arquivo,system-ui,sans-serif;background:var(--sulco,#161618);border:1px solid color-mix(in srgb,var(--tx1) 14%,transparent);border-radius:4px;padding:12px;font-variant-numeric:tabular-nums}',
    '.bzR-b{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px}.bzR-b button{flex:1 1 30%;min-height:46px;border-radius:4px;border:1px solid var(--line,#1b1b1e);background:transparent;color:var(--tx,#f3f3ef);font:600 15px Arquivo,system-ui,sans-serif;cursor:pointer;touch-action:manipulation}',
    '.bzR-b .pri{background:var(--fita,#ffd60a);border-color:transparent;color:var(--marca,#111111);border-radius:0;clip-path:var(--rasgoL)}',
    '.bzR-m{min-height:20px;margin-top:8px;font-size:13px;color:var(--ok,#3fdc86)}',
    '.rtBt{width:100%;margin:0 0 12px}'
  ].join('\n');
  document.head.appendChild(css);

  var box = null, S = null;
  function monta() {
    box = document.createElement('div'); box.className = 'bzR'; box.hidden = true;
    box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', 'Roteiro do show');
    box.innerHTML = '<div class="bzR-c"><div class="bzR-h"><b>Roteiro para o WhatsApp</b><button type="button" class="bzR-x">Fechar</button></div>' +
      '<div class="bzR-op"><label><input type="checkbox" data-o="casa" checked> Equipamentos da casa</label><label><input type="checkbox" data-o="contatos" checked> Contatos</label><label><input type="checkbox" data-o="hotel" checked> Hotel e transporte</label></div>' +
      '<div class="bzR-t" aria-live="polite"></div>' +
      '<div class="bzR-b"><button type="button" class="pri" data-a="wa">Abrir no WhatsApp</button><button type="button" data-a="cp">Copiar</button><button type="button" data-a="sh" hidden>Compartilhar</button></div><div class="bzR-m" role="status"></div></div>';
    document.body.appendChild(box);
    if (navigator.share) box.querySelector('[data-a=sh]').hidden = false;
    box.addEventListener('click', function (e) {
      if (e.target === box || e.target.closest('.bzR-x')) return fecha();
      var b = e.target.closest('[data-a]'); if (!b) return;
      var t = atual(), m = box.querySelector('.bzR-m');
      if (b.dataset.a === 'wa') window.open('https://wa.me/?text=' + encodeURIComponent(t), '_blank', 'noopener');
      else if (b.dataset.a === 'sh') navigator.share({ text: t }).catch(function () {});
      else (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { m.textContent = 'Roteiro copiado. É só colar no grupo.'; }, function () { m.textContent = 'Não consegui copiar. Segure o texto e copie.'; });
    });
    box.addEventListener('change', desenha);
    box.addEventListener('keydown', function (e) { if (e.key === 'Escape') fecha(); });
  }
  function op() { var o = {}; box.querySelectorAll('[data-o]').forEach(function (i) { o[i.dataset.o] = i.checked; }); return o; }
  function atual() { return texto(S, op()); }
  function desenha() { box.querySelector('.bzR-t').textContent = atual(); box.querySelector('.bzR-m').textContent = ''; }
  function fecha() { box.hidden = true; document.documentElement.style.overflow = ''; }
  window.bzRoteiroTexto = texto;
  window.bzRoteiro = function (s) {
    if (typeof s === 'string' && typeof SHOWS !== 'undefined') s = SHOWS.find(function (x) { return x.id === s; });
    if (!s) return;
    if (!box) monta();
    S = s;
    var temC = contatos(s, linhas(s.info)).length > 0, temH = !!(String(s.hotel || '').trim() || String(s.transporte || '').trim());
    box.querySelector('[data-o=contatos]').closest('label').hidden = !temC;
    box.querySelector('[data-o=hotel]').closest('label').hidden = !temH;
    var temCa = casa(s).length > 0;
    box.querySelector('[data-o=casa]').closest('label').hidden = !temCa;
    box.querySelector('.bzR-op').hidden = !temC && !temH && !temCa;
    desenha(); box.hidden = false; document.documentElement.style.overflow = 'hidden';
    setTimeout(function () { box.querySelector('[data-a=wa]').focus(); }, 30);
  };
  /* Início: guarda a ficha das casas que vem junto da lista de shows (a Agenda já faz isso) */
  if (window.BZ_SHOWS_P) window.BZ_SHOWS_P.then(function (j) { try { if (j && Array.isArray(j.fichas)) localStorage.setItem('bzd_fichas', JSON.stringify(j.fichas)); } catch (e) {} }).catch(function () {});
})();
