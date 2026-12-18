/* BZD · Texto do show: o que as telas dizem sobre horário e lugar do show, num lugar só.
   Início (próximo show, dia do show), roteiro do WhatsApp e janela do show leem daqui.
   Os horários de chegada, montagem, passagem de som e abertura ficam em shows.horarios ({ montagem: "18:30" });
   o servidor tira do texto as linhas que só repetiam esses campos (_shared/horarios.ts).
   Carregado logo depois do nucleo.js, antes de qualquer tela. */
(function () {
  var HOR = /(chegad|montag|desmont|passagem|soundcheck|sound check|\balô\b|camarim|abertura|show às|show as|in[íi]cio|t[ée]rmino|libera[çc][ãa]o|carga|descarga)/i;
  var CH = ['chegada', 'montagem', 'passagem', 'abertura'];
  var ROT = { chegada: 'Chegada', montagem: 'Montagem', passagem: 'Passagem de som', abertura: 'Abertura' };
  var DS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
  function hm(v) { var m = String(v || '').match(/(\d{1,2})(?:[:hH](\d{2}))?/); return m ? { h: +m[1], m: +(m[2] || 0) } : null; }
  function hora(v) { var t = hm(v); return t ? t.h + 'h' + (t.m ? ('0' + t.m).slice(-2) : '') : ''; }
  function min(v) { var t = hm(v); return t ? t.h * 60 + t.m : null; }
  /* "16:00–17:00" → "16h–17h" */
  function faixa(v) { return String(v || '').split('–').map(hora).filter(Boolean).join('–'); }
  /* linhas do texto do show, sem o bloco de equipamentos e sem o que veio do show anterior na casa */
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
  /* linhas do texto que falam de horário (janela do show: viram plaquinhas, e saem das notas) */
  var RE_HOR = /(hor[áa]rio|chegada|chegar|montagem|soundcheck|passagem de som|\bin[íi]cio\b|t[ée]rmino|entram?\b|\bshow (às|as|das)\b|\b\d{1,2}(:\d{2})?\s?h(\d{2})?\b)/i;
  function linhasHorario(info) {
    var v = {}, o = [];
    String(info || '').split(/\n/).forEach(function (l) {
      var x = l.replace(/^\[[^\]]*\]\s*/, '').replace(/^[-•]\s*/, '').trim();
      if (!x || x.length > 140 || /^(contato|status|cidade|local|endere[çc]o|data|show)\s*:/i.test(x) && !/hor/i.test(x)) return;
      if (/^equipamentos do contratante/i.test(x) || !RE_HOR.test(x) || /^(mesa|multicabo|corpo|ferragens|pratos|luz|painel|palco|pa|console)\b/i.test(x)) return;
      var k = x.toLowerCase(); if (v[k]) return; v[k] = 1; o.push(x);
    });
    return o.slice(0, 6);
  }
  /* chegada, montagem, passagem e abertura gravados no show, na ordem do dia */
  function campos(s) {
    var h = (s && s.horarios) || {};
    return CH.filter(function (k) { return faixa(h[k]); }).map(function (k) { return { k: k, rot: ROT[k], v: faixa(h[k]) }; });
  }
  /* montagem estimada: 2 h antes do show, só se ninguém marcou a montagem (campo ou linha do texto) */
  function montEst(s) {
    var h = (s && s.horarios) || {};
    if (h.montagem) return '';
    var inf = String(s.info || '').split(/—\s*Do último show aqui/i)[0];
    if (/montag/i.test(inf)) return '';
    var ini = min(s.inicio); if (ini == null) return '';
    var t = ((ini - 120) % 1440 + 1440) % 1440, p = h.passagem ? min(h.passagem) : null;
    if (p == null) { var pl = inf.match(/passagem[^\n\d]{0,30}(\d{1,2}(?:[:hH]\d{2})?)/i); if (pl) p = min(pl[1]); }
    if (p != null && (p <= t || (ini < 120 && p > ini))) return '';
    return hora(Math.floor(t / 60) + ':' + ('0' + t % 60).slice(-2));
  }
  /* montagem para mostrar: a marcada, ou a estimada */
  function montagem(s) {
    var h = (s && s.horarios) || {};
    if (h.montagem) return { v: faixa(h.montagem), est: false };
    var e = montEst(s); return e ? { v: e, est: true } : null;
  }
  /* linha do texto que dá outro horário de show (ex.: "Horário: 17h" com início 15h15): a tela avisa, não escolhe */
  function conflito(s) {
    var ini = min(s && s.inicio); if (ini == null) return '';
    var r = '';
    linhas(s.info).some(function (l) {
      var m = l.replace(/^[-•*]\s*/, '').match(/^(?:hor[áa]rio(?: do show)?|show)\b[^\d\n]{0,12}(\d{1,2}(?:\s*[:hH]\s*\d{2})?)/i);
      if (m && min(m[1].replace(/\s/g, '')) !== ini) { r = l; return true; }
      return false;
    });
    return r;
  }
  /* show depois da meia-noite: a data na agenda é a da noite; "madrugada de sáb 19 para dom 20" */
  function madrugada(s) {
    var t = hm(s && s.inicio); if (!t || t.h >= 6 || !/^\d{4}-\d{2}-\d{2}$/.test(s.data || '')) return '';
    var p = s.data.split('-'), a = new Date(+p[0], +p[1] - 1, +p[2]), b = new Date(+p[0], +p[1] - 1, +p[2] + 1);
    return 'madrugada de ' + DS[a.getDay()] + ' ' + a.getDate() + ' para ' + DS[b.getDay()] + ' ' + b.getDate();
  }
  /* cidade "Cidade/UF" do título ou do local (mesma regra do servidor, _shared/casa.ts) */
  function cidade(s) {
    var m = (String((s && s.titulo) || '') + ' | ' + String((s && s.local) || '')).match(/([A-Za-zÀ-ú' .]{2,40})\/\s?([A-Z]{2})\b/);
    return m ? m[1].split(/[-|,]/).pop().trim() + '/' + m[2] : '';
  }
  /* o local diz mais que a cidade? Só então tem Waze e Maps */
  function lugar(s) {
    var l = String((s && s.local) || '').trim(), c = cidade(s);
    var completo = !!l && !/indefinid|a definir|a confirmar/i.test(l) && BZD.nz(l) !== BZD.nz(cidade({ local: l }));
    return { local: completo ? l : '', cidade: c, completo: completo };
  }
  /* título sem o " – Cidade/UF" do fim (a cidade aparece à parte) */
  function nome(s) {
    var t = String((s && s.titulo) || '').trim(), p = t.split(/\s+[–-]\s+/);
    var c = p.length > 1 ? p.pop() : '';
    return { nome: p.join(' – ') || t, cidade: c };
  }
  /* horários do show em linhas curtas: show, os campos, a montagem estimada e as linhas de horário do texto (até max) */
  function horarios(s, L, max) {
    var r = [], hi = hora(s.inicio), hf = hora(s.fim), md = madrugada(s);
    if (hi || hf) r.push('Show ' + (hi || '?') + (hf ? '–' + hf : '') + (md ? ' (' + md + ')' : ''));
    campos(s).forEach(function (c) { r.push(c.rot + ' ' + c.v); });
    var me = montEst(s); if (me) r.push('Montagem ' + me + ' (estimada)');
    L.forEach(function (l) { if (HOR.test(l) && !/^(contato|observa)/i.test(l) && l.length <= 140 && r.length < max) r.push(l.replace(/^[-•*]\s*/, '')); });
    return r;
  }
  BZD.textoShow = { hm: hm, hora: hora, faixa: faixa, linhas: linhas, linhasHorario: linhasHorario, campos: campos, montEst: montEst, montagem: montagem, conflito: conflito, madrugada: madrugada, cidade: cidade, lugar: lugar, nome: nome, horarios: horarios, CH: CH, ROT: ROT };
})();
