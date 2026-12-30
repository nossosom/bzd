// Agenda: compromissos da agenda pessoal de quem está usando (Google, Outlook ou iCloud), no meio dos shows (29/12/2026).
// Parte da tela agenda.html (etapa 6: telas em módulos). Script comum: usa api, ls, esc, EU, COD e render das partes de antes.
// Cada pessoa liga a sua colando uma vez o endereço secreto iCal; o servidor guarda só esse endereço, cifrado, e busca
// os compromissos na hora. Só a própria pessoa vê, só neste aparelho (cópia em bzd_pes, apagada ao sair). No modo
// "ver como" nada aparece. Atualiza ao abrir, ao voltar para a tela e a cada 10 minutos. Com a agenda ligada, a página
// ganha a classe com-pes e a linha do tempo, um segundo trilho (pontilhado) só para os compromissos (30/12).
(function () {
  const K = 'bzd_pes', GCAL = 'https://calendar.google.com/calendar/r/settings';
  let P = null, ult = 0, indo = false, aberto = false, rasc = '';
  try { P = JSON.parse(ls(K) || 'null'); } catch (e) { P = null; }
  const como = () => !!ls('bzd_como');
  const meu = () => P && EU && P.dono === EU.id && !como() ? P : null;
  const T = () => BZD.textoShow;
  async function buscar(forca) {
    if (indo || !COD || !EU || como()) return;
    if (!forca && Date.now() - ult < 10 * 60e3) return;
    indo = true; ult = Date.now();
    try { const r = await api('minha_agenda'); if (r.como) return; const novo = Object.assign({ dono: EU.id }, r); delete novo.quando; const igual = JSON.stringify(novo) === JSON.stringify(Object.assign({}, P, { quando: undefined })); P = Object.assign(novo, { quando: r.quando }); ls(K, JSON.stringify(P)); if (!igual || aberto) desenha(); /* nada mudou: não redesenha a Agenda a cada 10 min */ }
    catch (e) { /* sem sinal: fica a cópia do aparelho */ }
    finally { indo = false; }
  }
  /* só redesenha a Agenda com ela na tela: com o show aberto, redesenhar a lista por trás travava a página (teste do
     voltar com show aberto por link, 29/12). Chegou com a Agenda escondida: desenha quando ela voltar; no meio da troca de tela, espera ela acabar. */
  let sujo = false;
  function desenha() { if (document.documentElement.dataset.vt) { setTimeout(desenha, 150); return; } const t = $('t-agenda'); if (t && !t.classList.contains('hide')) { sujo = false; render(); } else sujo = true; }
  new MutationObserver(() => { const t = $('t-agenda'); if (sujo && t && !t.classList.contains('hide')) desenha(); }).observe($('t-agenda'), { attributes: true, attributeFilter: ['class'] });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) buscar(false); });
  setInterval(() => { if (!document.hidden) buscar(false); }, 10 * 60e3);

  /* para a linha do tempo: um item por compromisso, no dia em que começa (o que já começou fica em hoje) */
  window.pesDias = function (hoje) {
    setTimeout(() => buscar(false), 0);
    const m = meu(), lig = !!(m && m.conectada && Array.isArray(m.eventos));
    document.documentElement.classList.toggle('com-pes', lig);
    if (!lig) return [];
    return m.eventos.filter(e => (e.a || e.d) >= hoje && !vooRepetido(e)).map(e => ({ s: { data: e.d < hoje ? hoje : e.d, _p: e }, ate: e.d }));
  };
  /* voo da agenda pessoal que já está em Voos do app (30/12, "Esconde"): some daqui, porque a viagem já mostra.
     Vale para título de voo ("Flight to Fortaleza (LA 3024)", "Voo para Salvador (G3 1995)") com o mesmo número de voo
     de um voo de avião cadastrado no app, com até 1 dia de diferença (fuso). Sem o voo no app, continua aparecendo. */
  const codVoo = t => { const x = String(t || '').toUpperCase().replace(/\s+/g, '').match(/^([A-Z0-9]{2})0*(\d{1,4})$/); return x ? x[1] + x[2] : ''; };
  const noTitulo = t => { if (!/\b(flight|voo|vôo)\b/i.test(t)) return ''; const x = String(t).match(/\b([A-Z][A-Z0-9]|[0-9][A-Z])\s?(\d{1,4})\b/); return x ? codVoo(x[1] + x[2]) : ''; };
  function vooRepetido(e) {
    const c = noTitulo(e.t); if (!c) return false;
    let V = []; try { V = JSON.parse(ls('bzd_voos') || '[]') || []; } catch (x) { V = []; }
    return V.some(v => v && v.meio !== 'onibus' && v.meio !== 'van' && codVoo(v.numero) === c && v.data && Math.abs(Date.parse(v.data + 'T12:00:00Z') - Date.parse(e.d + 'T12:00:00Z')) <= 864e5);
  }
  window.cardPes = function (e) {
    const t = T(), hora = e.h ? (e.f ? t.hora(e.h) + '–' + t.hora(e.f) : t.hora(e.h)) : (e.a ? 'até ' + rDt(e.a) : 'dia todo');
    return `<p class="tlPes"><span class="tlPh">${esc(hora)}</span> <span class="tlPt">${esc(e.t)}</span>${e.l ? `<span class="tlPl"> · ${esc(e.l)}</span>` : ''}</p>`;
  };

  /* linha no fim da Agenda: ligar, ver o estado ou desligar */
  window.pesRodape = function () {
    if (!EU || como() || (meu() && meu().indisponivel)) return '';
    const m = meu(), lig = m && m.conectada, n = lig && Array.isArray(m.eventos) ? m.eventos.filter(e => !vooRepetido(e)).length : 0; /* voo escondido não conta */
    const sub = !lig ? 'Seus compromissos aparecem no meio dos shows. Só você vê.'
      : m.aviso ? m.aviso : (n === 1 ? '1 compromisso' : n + ' compromissos') + ' nos próximos 4 meses · só você vê';
    return `<div class="pesR"><button type="button" class="pesL${lig && m.aviso ? ' at' : ''}" aria-expanded="${aberto}" aria-controls="pesBox" onclick="pesAbrir()"><b>${lig ? 'Sua agenda pessoal' : 'Conectar minha agenda do Google'}</b><span>${esc(sub)}</span></button><div id="pesBox"${aberto ? '' : ' hidden'}>${aberto ? caixa() : ''}</div></div>`;
  };
  function caixa() {
    const m = meu();
    if (m && m.conectada) {
      const q = m.quando ? new Date(m.quando).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '';
      return `<p class="sub">${q ? 'Atualizada às ' + esc(q) + '. ' : ''}Atualiza sozinha quando você abre a Agenda. O endereço da sua agenda fica guardado cifrado e ninguém da equipe vê seus compromissos, nem o admin.</p>`
        + `<div class="pesBt"><button type="button" class="btn sec" onclick="pesAtualizar(this)">Atualizar agora</button><button type="button" class="btn sec" onclick="pesDesligar(this)">Desligar minha agenda</button></div><div id="pesMsg" role="status"></div>`;
    }
    return `<ol class="pesPassos"><li>Abra a <a href="${GCAL}" target="_blank" rel="noopener">configuração do Google Agenda</a>. No celular, se abrir o aplicativo, abra no Chrome e marque <b>Versão para computador</b> no menu ⋮. No computador é mais rápido.</li>`
      + `<li>À esquerda, em <b>Configurações das minhas agendas</b>, toque no seu nome. Desça até <b>Integrar agenda</b> e copie o <b>Endereço secreto no formato iCal</b>.</li>`
      + `<li>Cole aqui e toque em Conectar. É uma vez só.</li></ol>`
      + `<label for="pesUrl">Endereço secreto iCal</label><input id="pesUrl" type="url" inputmode="url" autocomplete="off" spellcheck="false" placeholder="https://calendar.google.com/calendar/ical/…/basic.ics" value="${esc(rasc)}" oninput="pesDig(this.value)">`
      + `<div class="pesBt"><button type="button" class="btn sec" onclick="pesColar()">📋 Colar</button><button type="button" class="btn" onclick="pesLigar(this)">Conectar</button></div><div id="pesMsg" role="status"></div>`
      + `<p class="sub">Esse endereço deixa ler sua agenda: não mande para ninguém. Aqui ele fica guardado cifrado e só serve para você. Outlook e iCloud também funcionam com o endereço .ics deles.</p>`;
  }
  const msg = (t, c) => { const e = $('pesMsg'); if (e) e.innerHTML = t ? `<div class="msg ${c || ''}">${esc(t)}</div>` : ''; };
  const guarda = r => { P = Object.assign({ dono: EU.id }, r); ls(K, JSON.stringify(P)); };
  window.pesAbrir = function () { aberto = !aberto; render(); if (aberto) setTimeout(() => { const b = $('pesBox'); if (b) b.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, 30); };
  window.pesDig = v => { rasc = v; };
  window.pesColar = async function () { try { $('pesUrl').value = rasc = (await navigator.clipboard.readText()).trim(); } catch (e) { $('pesUrl').focus(); msg('Toque no campo e cole.'); } };
  window.pesLigar = async function (bt) {
    const u = $('pesUrl').value.trim(); if (!u) { msg('Cole o endereço secreto iCal primeiro.', 'er'); return; }
    bt.disabled = true; msg('Lendo sua agenda…');
    try { const r = await api('minha_agenda_conectar', { url: u }); if (r.aviso) { msg(r.aviso, 'er'); return; } guarda(r); aberto = false; rasc = ''; render(); }
    catch (e) { msg(e instanceof TypeError ? 'Sem internet agora.' : e.message, 'er'); }
    finally { bt.disabled = false; }
  };
  window.pesAtualizar = async function (bt) { bt.disabled = true; msg('Atualizando…'); ult = 0; await buscar(true); bt.disabled = false; };
  window.pesDesligar = async function (bt) {
    bt.disabled = true;
    try { const r = await api('minha_agenda_desconectar'); guarda(r); aberto = false; render(); }
    catch (e) { msg(e instanceof TypeError ? 'Sem internet agora.' : e.message, 'er'); bt.disabled = false; }
  };
})();
