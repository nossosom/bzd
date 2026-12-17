// Início: agenda vinda do Google Agenda
// Parte da tela index.html (etapa 6: telas em módulos), carregada no mesmo lugar onde o código ficava.
(function () {
  var AG = null;
  var base = renderAgenda;
  function stCls(s) { return /CONFIRM|^ON/.test(s) ? 'ag-ok' : (/PARTIC/.test(s) ? 'ag-part' : 'ag-res'); }
  window.renderAgenda = function () {
    if (!AG || !AG.length) return base();
    var html = '', lastM = null;
    AG.forEach(function (a) {
      var p = dParts(a.date);
      if (p.m !== lastM) { html += '<div class="month">' + (MESF[p.m - 1] || '') + ' ' + p.y + '</div>'; lastM = p.m; }
      var s = a.showId ? SHOWS.find(function (x) { return x.id === a.showId; }) : null;
      var cls = ['card']; if (s) cls.push('show'); if (a.date < TODAY) cls.push('past'); if (a.date === TODAY) cls.push('today'); if (s && s.id === curShow) cls.push('sel');
      var hora = a.ini ? (a.fim ? a.ini + '–' + a.fim : a.ini) : '';
      var prog = s ? progressFor(s.id, 'ida-origem') : { done: 0, total: 0 };
      var it = s ? ITIN[s.id] : null;
      var sel = s && s.id === curShow;
      html += '<div class="' + cls.join(' ') + '"' + (s ? ' data-id="' + esc(s.id) + '"' : '') + '><div class="date"><b>' + pad(p.dd) + '</b><i>' + p.dow + '</i></div><div style="flex:1;min-width:0">'
        + '<div class="t">' + esc(a.title) + '</div>'
        + '<div class="muted small" style="margin-top:3px"><span class="ag-st ' + stCls(a.status) + '">' + esc(a.status) + '</span>' + esc(hora) + (a.date === TODAY ? ' · <b style="color:var(--destL)">HOJE</b>' : '') + '</div>'
        + (a.local ? '<div class="muted small">📍 ' + esc(a.local) + '</div>' : '')
        + (prog.done ? '<div class="small" style="margin-top:4px;color:' + (prog.done === prog.total ? 'var(--okc)' : 'var(--tx2)') + '">Saída (ida/origem): ' + prog.done + '/' + prog.total + '</div>' : '')
        + (a.det ? '<details class="ag-det"' + (sel ? ' open' : '') + '><summary>Informações</summary><div>' + esc(a.det) + '</div></details>' : '')
        + (it && sel ? '<div class="itin"><div class="small muted">🏨 ' + esc(it.local) + '</div>' + it.dias.map(function (d) { return '<div class="d">' + esc(d[0]) + '</div>' + d[1].map(function (r) { return '<div class="r"><b>' + esc(r[0]) + '</b><span>' + esc(r[1]) + '</span></div>'; }).join(''); }).join('') + '</div>' : '')
        + '</div></div>';
    });
    html += '<p class="muted small" style="margin-top:14px">Informações da Agenda do app.</p>';
    $('#agendaList').innerHTML = html;
  };
  gs('getAgenda').then(function (a) {
    AG = (a || []).sort(function (x, y) { return x.date < y.date ? -1 : x.date > y.date ? 1 : 0; });
    renderAgenda();
  }).catch(function () {});
})();
