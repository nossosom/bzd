/* BZD · Texto do show: o que o Início (dia-show.js) e o roteiro do WhatsApp (roteiro.js) leem do texto do show.
   Uma cópia só: separar as linhas sem equipamentos e sem o que veio do show anterior, achar os horários
   e estimar a montagem (2 h antes do show, só se ninguém escreveu a montagem). Carregado antes dos dois. */
(function () {
  var HOR = /(chegad|montag|desmont|passagem|soundcheck|sound check|\balô\b|camarim|abertura|show às|show as|in[íi]cio|t[ée]rmino|libera[çc][ãa]o|carga|descarga)/i;
  function hm(v) { var m = String(v || '').match(/(\d{1,2})(?:[:hH](\d{2}))?/); return m ? { h: +m[1], m: +(m[2] || 0) } : null; }
  function hora(v) { var t = hm(v); return t ? t.h + 'h' + (t.m ? ('0' + t.m).slice(-2) : '') : ''; }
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
  function montEst(s) {
    var inf = String(s.info || '').split(/—\s*Do último show aqui/i)[0];
    if (/montag/i.test(inf)) return '';
    var m = String(s.inicio || '').match(/(\d{1,2})(?:[:hH](\d{2}))?/); if (!m) return '';
    var ini = +m[1] * 60 + (+(m[2] || 0)), t = ((ini - 120) % 1440 + 1440) % 1440, p = inf.match(/passagem[^\n\d]{0,30}(\d{1,2})(?:[:hH](\d{2}))?/i);
    if (p) { var pm = +p[1] * 60 + (+(p[2] || 0)); if (pm <= t || (ini < 120 && pm > ini)) return ''; }
    var h = Math.floor(t / 60), mi = t % 60;
    return h + 'h' + (mi ? ('0' + mi).slice(-2) : '');
  }
  /* horários do show: início e fim, montagem estimada e as linhas do texto que falam de horário (até max) */
  function horarios(s, L, max) {
    var r = [], hi = hora(s.inicio), hf = hora(s.fim);
    if (hi || hf) r.push('Show ' + (hi || '?') + (hf ? '–' + hf : ''));
    var me = montEst(s); if (me) r.push('Montagem ' + me + ' (estimada)');
    L.forEach(function (l) { if (HOR.test(l) && !/^(contato|observa)/i.test(l) && l.length <= 140 && r.length < max) r.push(l.replace(/^[-•*]\s*/, '')); });
    return r;
  }
  BZD.textoShow = { hm: hm, hora: hora, linhas: linhas, montEst: montEst, horarios: horarios };
})();
