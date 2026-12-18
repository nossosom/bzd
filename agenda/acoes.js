const API = BZD.ACOES;
const COD = (() => { try { return localStorage.getItem('bzd_cod') } catch (e) { return null } })();
if (!COD) location.replace('agenda.html');
const TEMA = { 'Comunicação': BZD.COR.okc, 'Horários': BZD.COR.atc, 'Técnica': '#7fb2ff', 'Show': BZD.COR.dest };
const SETOR = {
  'Produção': { c: BZD.COR.dest, p: 'M9 3h6v3H9zM6 5h2v2h8V5h2v16H6z' },
  'Capas': { c: BZD.COR.erc, p: 'M12 2a3 3 0 0 1 3 3v6a3 3 0 0 1-6 0V5a3 3 0 0 1 3-3zm-7 9h2a5 5 0 0 0 10 0h2a7 7 0 0 1-6 6.9V21h-2v-3.1A7 7 0 0 1 5 11z' },
  'Técnica': { c: '#7fb2ff', p: 'M5 3h2v6h2v2H7v10H5V11H3V9h2zm6 0h2v10h2v2h-2v6h-2v-6H9v-2h2zm6 0h2v4h2v2h-2v12h-2V9h-2V7h2z' },
  'Direção musical': { c: BZD.COR.okc, p: 'M9 3l11-2v14.5a3.5 3.5 0 1 1-2-3.2V5.4l-7 1.3v10.8A3.5 3.5 0 1 1 9 14.3z' },
  'Banda': { c: '#c9a7ff', p: 'M4 18a3 3 0 1 0 6 0V8l10-3v9.5a3 3 0 1 0 2 2.8V2L8 6v9.2A3 3 0 0 0 4 18z' }
};
const ST = { 'A fazer': BZD.COR.erc, 'Em andamento': BZD.COR.atc, 'Concluído': BZD.COR.okc };
const ORD_ST = ['A fazer', 'Em andamento', 'Concluído'];
const PERFIL = { tecnica: 'Equipe técnica', producao: 'Produção', artistas: 'Artistas', banda: 'Banda' };
const ABERTO = {};
let MSGS = [], MEN = []; let EU = null, ACOES = [], EVO = [], PESSOAS = [], RESP = {}, F = ({ '#atrasadas': '@late', '#comvoce': '@eu' })[location.hash] || '', EDIT = null, EVA = null, FURL = {};
let FOT_ED = [], FOT_EV = []; const LOCAL = {};
const $ = (id) => document.getElementById(id);
// Prazo: data de verdade (prazo_data) quando houver; senão o combinado em texto
const hojeISO = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const diasAte = (iso) => Math.round((new Date(iso + 'T12:00') - new Date(hojeISO() + 'T12:00')) / 864e5);
const dm = (iso) => iso.slice(8, 10) + '/' + iso.slice(5, 7);
const DSEM = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const temPz = (a) => a.prazo && a.prazo !== 'A definir';
const atrasada = (a) => !!a.prazo_data && a.status !== 'Concluído' && diasAte(a.prazo_data) < 0;
function pzInfo(a) {
  if (a.prazo_data) {
    const n = diasAte(a.prazo_data), d = dm(a.prazo_data);
    if (a.status === 'Concluído') return { t: d, c: '' };
    if (n < 0) return { t: 'Atrasada · ' + d, c: 'late', l: `Atrasada: o prazo era ${d}` };
    if (n === 0) return { t: 'Hoje', c: 'soon', l: 'Prazo hoje' };
    if (n === 1) return { t: 'Amanhã', c: 'soon', l: 'Prazo amanhã' };
    if (n <= 6) return { t: DSEM[new Date(a.prazo_data + 'T12:00').getDay()] + ' ' + d, c: '' };
    return { t: d, c: '' };
  }
  return temPz(a) ? { t: a.prazo, c: '' } : null;
}
const pzTxt = (a) => (pzInfo(a) || { t: 'A definir' }).t;
const REL = { 'Semana que vem': 1, 'Próximo ensaio': 2 };
const pzOrd = (a) => a.prazo_data ? diasAte(a.prazo_data) : temPz(a) ? 1000 + (REL[a.prazo] || 5) : 9999;
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };

async function api(acao, dados = {}) {
  /* a lista tem limite de 10 s: com sinal fraco abre a cópia guardada (gravações nunca têm limite) */
  try { return await BZD.chamar('bzd-acoes', acao, dados, { codigo: COD, limite: acao === 'acoes_listar' ? 10000 : 0 }); }
  catch (e) { if (e.codigoInvalido) location.replace('agenda.html'); throw e; }
}
function semSinal(on) {
  let b = document.getElementById('semSinal');
  if (!on) { if (b) b.remove(); return; }
  const t = +localStorage.getItem('bzd_acoes_em') || 0, d = t ? new Date(t) : null;
  const q = d ? (d.toDateString() === new Date().toDateString() ? '' : d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) + ' ') + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0') : '';
  if (!b) { b = document.createElement('div'); b.id = 'semSinal'; b.setAttribute('role', 'status'); b.style.cssText = 'position:fixed;top:calc(6px + env(safe-area-inset-top));right:8px;z-index:9999;background:var(--dest);color:var(--destTx);font:700 11px Arquivo,system-ui,sans-serif;padding:3px 9px;border-radius:99px'; document.body.appendChild(b); }
  b.textContent = (navigator.onLine ? 'SINAL FRACO' : 'OFFLINE') + (q ? ' · cópia de ' + q : '');
}
addEventListener('online', () => { if (document.getElementById('semSinal')) carregar(); });
async function carregar() {
  /* abre na hora com a cópia guardada; a lista nova chega por trás */
  if (!EU) { try { const c = JSON.parse(localStorage.getItem('bzd_acoes') || 'null'); if (c && c.eu) { EU = c.eu; ACOES = c.acoes || []; EVO = c.evolucoes || []; MSGS = c.mensagens || []; PESSOAS = c.pessoas || []; RESP = c.respSetor || {}; FURL = c.fotosUrl || {}; render(); } } catch (x) {} }
  try {
    const j = await api('acoes_listar'); EU = j.eu; ACOES = j.acoes || []; EVO = j.evolucoes || []; MSGS = j.mensagens || []; PESSOAS = j.pessoas || []; RESP = j.respSetor || {}; FURL = j.fotosUrl || {};
    try { localStorage.setItem('bzd_acoes', JSON.stringify(j)); localStorage.setItem('bzd_acoes_em', String(Date.now())) } catch (e) {}
    semSinal(false);
  } catch (e) {
    if (e instanceof TypeError) semSinal(true);
    try { const c = JSON.parse(localStorage.getItem('bzd_acoes') || 'null'); if (c) { EU = c.eu; ACOES = c.acoes; EVO = c.evolucoes || []; MSGS = c.mensagens || []; PESSOAS = c.pessoas || []; RESP = c.respSetor || {} } } catch (x) {}
    if (!EU) { $('carr').textContent = 'Não foi possível carregar: ' + e.message; return; }
  }
  render();
  if (EVA && !$('evo').hidden) { const a = ACOES.find((x) => x.id === EVA.id); if (a) { EVA = a; conversa(a); } }
}
const setores = () => Object.keys(SETOR).filter((s) => ACOES.some((a) => a.setor === s)).concat([...new Set(ACOES.map((a) => a.setor))].filter((s) => s && !SETOR[s]));
const temas = () => Object.keys(TEMA).filter((t) => ACOES.some((a) => a.tema === t)).concat([...new Set(ACOES.map((a) => a.tema))].filter((t) => t && !TEMA[t]));

function render() {
  { /* menu igual nas três telas: cada item segue o acesso da pessoa */
    let pm = {}; try { pm = JSON.parse(localStorage.getItem('bzd_perm') || 'null') || EU.perm || {} } catch (e) {}
    const D = { agenda: 2, lancar: 1, contatos: 1, checklist: 2, rider: 1, acoes: 1, mais: 0, equipe: 0, midia: 0 };
    const ok = (k) => EU.papel === 'admin' || ((pm[k] ?? D[k]) || 0) >= 1;
    document.querySelectorAll('#appNav a[data-k]').forEach((a) => { const k = a.dataset.k; if (k === 'inicio') return; a.style.display = (k === 'mais' ? ['mais', 'equipe', 'checklist', 'rider', 'acoes', 'midia'].some(ok) : ok(k)) ? '' : 'none'; });
  }
  const q = $('quem'); q.replaceChildren(el('b', null, EU.nome), document.createTextNode(EU.papel === 'admin' ? 'Admin' : (PERFIL[EU.perfil] || 'Equipe')));
  const m = $('main'); m.replaceChildren();
  const total = ACOES.length, n = (s) => ACOES.filter((a) => a.status === s).length, feitas = n('Concluído'), pct = total ? Math.round(100 * feitas / total) : 0;

  // Topo enxuto: números numa linha, barra e ferramentas discretas
  const top = el('section', 'acTop');
  const ab0 = total - feitas, ln = el('div', 'acTopL'); const b1 = el('b', null, String(ab0)); ln.append(b1, document.createTextNode(total ? ` ${ab0 === 1 ? 'aberta' : 'abertas'}` : ' ações'));
  const nLate = ACOES.filter(atrasada).length; if (F === '@late' && !nLate) F = '';
  if (nLate) { const x = el('span', 'acTopS acTopLate'); const d = el('i'); d.style.background = ST['A fazer']; x.append(d, document.createTextNode(`${nLate} ${nLate === 1 ? 'atrasada' : 'atrasadas'}`)); ln.appendChild(x); }
  if (n('Em andamento')) { const x = el('span', 'acTopS'); const d = el('i'); d.style.background = ST['Em andamento']; x.append(d, document.createTextNode(`${n('Em andamento')} em andamento`)); ln.appendChild(x); }
  const bar0 = el('div', 'acBar'); bar0.setAttribute('role', 'img'); bar0.setAttribute('aria-label', `${feitas} de ${total} concluídas`); bar0.title = `${feitas} de ${total} concluídas`; const bi = el('i'); bi.style.width = pct + '%'; bar0.appendChild(bi);
  const tb = el('div', 'acTb'); const xb = el('button', 'acTbB', '📤 Compartilhar'); xb.type = 'button'; xb.setAttribute('aria-label', 'Compartilhar resumo das ações'); xb.onclick = exportar; tb.appendChild(xb);
  if (PUSH_OK && PUSH && ACOES.some((a) => a.responsavel_id && a.responsavel_id === EU.id)) {
    const pb = el('button', 'acTbB acPush ' + PUSH, PUSH === 'on' ? '🔔 Aviso 9h ✓' : PUSH === 'bloq' ? '🔕 Aviso 9h' : '🔔 Aviso 9h'); pb.type = 'button';
    pb.setAttribute('aria-label', PUSH === 'on' ? 'Aviso das 9h está ligado. Tocar para desligar' : PUSH === 'bloq' ? 'Notificações bloqueadas neste celular' : 'Ligar aviso das suas ações atrasadas ou que vencem no dia, todo dia às 9h');
    pb.onclick = () => PUSH === 'on' ? pushDesligar() : PUSH === 'bloq' ? aviso('As notificações deste site estão bloqueadas no celular. Libere em Configurações do site, Notificações, e toque de novo.') : pushLigar();
    tb.appendChild(pb);
  }
  if (EU.editaTudo) { const nb = el('button', 'acTbB acNova', '+ Nova ação'); nb.type = 'button'; nb.onclick = () => abrir(null); tb.appendChild(nb); }
  top.append(ln, bar0, tb); m.appendChild(top);
  if (!total) { m.appendChild(el('div', 'vazio', EU.editaTudo ? 'Nenhuma ação ainda. Toque em + Nova ação para criar a primeira.' : 'Nenhuma ação para o seu perfil ainda.')); }

  // Filtro: todas, comigo e por assunto (quebra em mais linhas, nada cortado na direita)
  const minhas = ACOES.filter((a) => a.responsavel_id && a.responsavel_id === EU.id && a.status !== 'Concluído');
  const chips = el('div', 'chips acCh'); const ch = (lb, k, cor, q) => { const b = el('button', 'chip' + (F === k ? ' on' : '')); b.type = 'button'; b.setAttribute('aria-pressed', F === k); if (cor) { const i = el('i'); i.style.background = cor; b.appendChild(i); } b.append(document.createTextNode(lb), el('small', null, String(q))); b.onclick = () => filtra(k); return b; };
  if (total) { chips.appendChild(ch('Todas', '', null, total)); if (minhas.length) chips.appendChild(ch('Comigo', '@eu', null, minhas.length)); if (nLate) chips.appendChild(ch('Atrasadas', '@late', ST['A fazer'], nLate)); temas().forEach((t) => chips.appendChild(ch(t, t, TEMA[t], ACOES.filter((a) => a.tema === t).length))); m.appendChild(chips); }
  const passa = (a) => !F || (F === '@eu' ? (a.responsavel_id === EU.id && a.status !== 'Concluído') : F === '@late' ? atrasada(a) : a.tema === F);

  // Cartão de ação: título e uma linha de detalhes
  const cartao = (a) => {
    const c = el('div', 'card ed acC'); c.tabIndex = 0; c.setAttribute('role', 'button'); const d = el('div', 'sdot'); d.style.background = ST[a.status] || BZD.COR.tx2;
    c.onclick = () => abrirEvo(a); c.onkeydown = (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); abrirEvo(a); } };
    const body = el('div', 'acB'); { const ct = el('div', 'ct'); ct.appendChild(document.createTextNode(a.acao)); body.appendChild(ct); }
    const quem = el('div', 'acQ'); const cm = el('div', 'acM'); const pode = podeEvoluir(a);
    const stt = el(pode ? 'button' : 'span', 'acSt' + (pode ? ' acStB' : ''), a.status || 'A fazer'); stt.style.color = ({ 'A fazer': 'var(--erc)', 'Em andamento': 'var(--atc)', 'Concluído': 'var(--okc)' })[a.status] || 'var(--tx2)'; cm.appendChild(stt);
    if (pode) { stt.type = 'button'; stt.setAttribute('aria-expanded', 'false'); stt.setAttribute('aria-label', `Status: ${a.status}. Tocar para mudar`);
      stt.onclick = (ev) => { ev.stopPropagation(); const ja = body.querySelector('.acSeg:not(.acPzSeg)'); fechaSegs(); if (ja) return;
        const sg = el('div', 'acSeg'); sg.setAttribute('role', 'group'); sg.setAttribute('aria-label', 'Mudar status');
        ORD_ST.forEach((s) => { const b = el('button', 'acSegB' + (s === a.status ? ' on' : ''), s); b.type = 'button'; b.setAttribute('aria-pressed', s === a.status); b.style.setProperty('--c', ST[s]); b.onclick = (e2) => { e2.stopPropagation(); mudaStatus(a, s); }; sg.appendChild(b); });
        sg.onclick = (e2) => e2.stopPropagation(); cm.after(sg); stt.setAttribute('aria-expanded', 'true'); }; }
    quem.appendChild(el('span', 'acRs', a.responsavel || 'A definir'));
    const pz = pzInfo(a);
    if (podeEvoluir(a) && a.status !== 'Concluído') {
      const z = el('button', 'acPz acPzB' + (pz && pz.c ? ' ' + pz.c : '') + (pz ? '' : ' vazio'), pz ? (pz.c === 'late' ? '⚠ ' : '') + pz.t : '+ Prazo'); z.type = 'button';
      z.setAttribute('aria-expanded', 'false'); z.setAttribute('aria-label', (pz ? (pz.l || 'Prazo: ' + pz.t) : 'Sem prazo') + '. Tocar para mudar o prazo');
      z.onclick = (ev) => { ev.stopPropagation(); const ja = body.querySelector('.acPzSeg'); fechaSegs(); if (ja) return; const sg = segPrazo(a); cm.after(sg); z.setAttribute('aria-expanded', 'true'); };
      quem.appendChild(z);
    } else if (pz) { const z = el('span', 'acPz' + (pz.c ? ' ' + pz.c : ''), (pz.c === 'late' ? '⚠ ' : '') + pz.t); if (pz.l) z.setAttribute('aria-label', pz.l); quem.appendChild(z); }
    if (a.tema && a.tema !== a.setor) { const t = el('span', 'acTm'); const i = el('i'); i.style.background = TEMA[a.tema] || BZD.COR.tx2; t.append(i, document.createTextNode(a.tema)); cm.appendChild(t); }
    const evs = EVO.filter((e) => e.acao_id === a.id && !ehPz(e)); if (evs.length) cm.appendChild(el('span', null, evs.length + (evs.length === 1 ? ' registro' : ' registros')));
    { const nm = MSGS.filter((m) => m.acao_id === a.id).length; if (nm) { const s = el('span', 'acCv', '💬 ' + nm); s.setAttribute('aria-label', nm + (nm === 1 ? ' mensagem' : ' mensagens') + ' na conversa'); cm.appendChild(s); } }
    body.append(quem, cm);
    if (evs.length && a.status !== 'Concluído') body.appendChild(el('div', 'ultimo', evs[0].texto));
    c.append(d, body);
    const fts = a.fotos || [];
    if (fts.length) { const fb = el('button', 'cfoto'); fb.type = 'button'; fb.setAttribute('aria-label', fts.length === 1 ? 'Ver foto da ação' : `Ver ${fts.length} fotos da ação`);
      const im = el('img'); im.alt = ''; im.loading = 'lazy'; im.decoding = 'async'; im.src = urlF(fts[0]); fb.appendChild(im);
      const bg = el('b'); bg.innerHTML = CAM; bg.appendChild(document.createTextNode(fts.length === 1 ? 'Ver foto' : fts.length + ' fotos')); fb.appendChild(bg);
      fb.onclick = (ev) => { ev.stopPropagation(); verFotos(fts, 0, a.acao); }; body.insertBefore(fb, body.children[1] || null); }
    return c;
  };

  // Por setor: abertas primeiro, concluídas recolhidas no fim de cada setor
  const lanes = el('div', 'lanes acLanes'); const ordS = { 'Em andamento': 0, 'A fazer': 1, 'Concluído': 2 };
  setores().forEach((s) => {
    const cfg = SETOR[s] || { c: BZD.COR.tx2, p: 'M4 4h16v16H4z' }; const all = ACOES.filter((a) => a.setor === s);
    const rows = all.filter(passa).sort((a, b) => pzOrd(a) - pzOrd(b) || (ordS[a.status] ?? 9) - (ordS[b.status] ?? 9) || (a.ordem || 0) - (b.ordem || 0));
    if (F && !rows.length) return;
    const fe = all.filter((a) => a.status === 'Concluído').length;
    const lane = el('div', 'lane acL');
    const lh = el('div', 'lh'); const ic = el('div', 'ic'); ic.style.background = cfg.c + '22'; ic.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${cfg.p}" fill="${cfg.c}"/></svg>`;
    const nm = el('div', 'ln', s); const ct = el('span', 'acLc' + (fe === all.length && all.length ? ' ok' : ''), `${fe}/${all.length}${fe === all.length && all.length ? ' ✓' : ''}`); ct.setAttribute('aria-label', `${fe} de ${all.length} concluídas`);
    lh.append(ic, nm, ct);
    const mb = el('div', 'mini'); const sp = el('span'); sp.style.width = (all.length ? 100 * fe / all.length : 0) + '%'; mb.appendChild(sp); lane.append(lh, mb);
    const ab = rows.filter((a) => a.status !== 'Concluído'), dn = rows.filter((a) => a.status === 'Concluído');
    ab.forEach((a) => lane.appendChild(cartao(a)));
    if (!ab.length && !dn.length) lane.appendChild(el('div', 'vazio', 'Nenhuma ação aqui.'));
    if (dn.length) { const dt0 = el('details', 'acDn'); const k = 'dn:' + s; dt0.open = !!ABERTO[k]; dt0.ontoggle = () => { ABERTO[k] = dt0.open; };
      const su = el('summary'); su.append(el('span', null, `✓ ${dn.length} ${dn.length === 1 ? 'concluída' : 'concluídas'}`), el('span', 'acV', '›')); dt0.appendChild(su); dn.forEach((a) => dt0.appendChild(cartao(a))); lane.appendChild(dt0); }
    lanes.appendChild(lane);
  });
  if (F && !lanes.children.length) lanes.appendChild(el('div', 'vazio', 'Nenhuma ação com este filtro.'));
  m.appendChild(lanes);

  // Próximos marcos e mapa: recolhidos no fim
  const com = ACOES.filter((a) => (a.prazo_data || temPz(a)) && a.status !== 'Concluído').sort((a, b) => pzOrd(a) - pzOrd(b));
  const steps = com.map((a) => ({ d: pzTxt(a), t: a.acao, late: atrasada(a) })); steps.push({ d: '11 a 18/01', t: 'Recesso da equipe', rec: true });
  const ms = el('details', 'acX'); ms.open = !!ABERTO.marcos; ms.ontoggle = () => { ABERTO.marcos = ms.open; };
  const msu = el('summary'); msu.append(el('span', 'acXt', 'Próximos marcos'), el('span', 'acXn', String(steps.length)), el('span', 'acV', '›')); ms.appendChild(msu);
  const tl = el('div', 'time'); steps.forEach((s) => { const w = el('div', 'step' + (s.rec ? ' rec' : '') + (s.late ? ' late' : '')); w.append(el('i'), el('div', 'sd', s.d), el('div', 'st', s.t)); tl.appendChild(w); }); ms.appendChild(tl); m.appendChild(ms);
  if ((EU.editaTudo || EU.veTudo) && total) {
    const sec = el('details', 'acX'); sec.open = !!ABERTO.mapa; sec.ontoggle = () => { ABERTO.mapa = sec.open; };
    const su = el('summary'); su.append(el('span', 'acXt', 'Mapa: setor × assunto'), el('span', 'acV', '›')); sec.appendChild(su);
    const w = el('div', 'mapw'), g = el('div', 'map'); const S = setores(), T = temas();
    g.style.gridTemplateColumns = `minmax(0,1.5fr) repeat(${T.length},minmax(0,1fr))`; g.appendChild(el('div'));
    T.forEach((t) => { const h = el('div', 'mh' + (F === t ? ' on' : ''), t); h.style.borderBottom = '3px solid ' + (TEMA[t] || BZD.COR.tx2); h.onclick = () => filtra(t); g.appendChild(h); });
    const max = Math.max(1, ...S.flatMap((s) => T.map((t) => ACOES.filter((a) => a.setor === s && a.tema === t).length)));
    S.forEach((s) => { const r = el('div', 'mr'); const d = el('i'); d.style.cssText = `width:10px;height:10px;border-radius:50%;flex-shrink:0;background:${(SETOR[s] || {}).c || BZD.COR.tx2}`; r.append(d, document.createTextNode(s)); g.appendChild(r);
      T.forEach((t) => { const k = ACOES.filter((a) => a.setor === s && a.tema === t).length; const c = el('div', 'mc'); if (k) { const b = el('div', 'bub', String(k)); const z = (innerWidth < 520 ? 18 + 14 * k / max : 24 + 22 * k / max); b.style.width = b.style.height = z + 'px'; b.style.background = TEMA[t] || BZD.COR.tx2; b.style.opacity = !F || F === t ? 1 : .25; c.appendChild(b); } g.appendChild(c); }); });
    w.appendChild(g); sec.appendChild(w); m.appendChild(sec);
  }
  m.appendChild(el('p', 'foot', 'Ações combinadas na reunião geral de 08/12/2026'));
}
function anel(pct, f, t) {
  const C = 2 * Math.PI * 50;
  return `<svg viewBox="0 0 120 120" role="img" aria-label="${pct}% concluído"><circle cx="60" cy="60" r="50" fill="none" stroke="#2d2d32" stroke-width="12"/>` +
    (pct ? `<circle cx="60" cy="60" r="50" fill="none" stroke="${BZD.COR.dest}" stroke-width="12" stroke-linecap="round" transform="rotate(-90 60 60)" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - pct / 100)}"/>` : '') +
    `<text x="60" y="62" text-anchor="middle" fill="${BZD.COR.tx1}" font-size="30" font-weight="800" font-family="Arquivo,Arquivo">${pct}%</text><text x="60" y="82" text-anchor="middle" fill="${BZD.COR.tx2}" font-size="10">${f} de ${t} feitas</text></svg>`;
}
const dt = (x) => new Date(x).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
const podeEvoluir = (a) => EU.editaTudo || (a.responsavel_id && a.responsavel_id === EU.id);
function filtra(t) { F = F === t ? '' : t; render(); }
function fechaSegs() { document.querySelectorAll('.acSeg').forEach((x) => x.remove()); document.querySelectorAll('.acStB[aria-expanded="true"],.acPzB[aria-expanded="true"]').forEach((x) => x.setAttribute('aria-expanded', 'false')); }
const isoMais = (n) => { const d = new Date(hojeISO() + 'T12:00'); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
// texto que acompanha a data: mantém um combinado escrito à mão; senão vira dd/mm
const notaPz = (a) => temPz(a) && !/^\d{1,2}\/\d{1,2}$/.test(a.prazo) && !(a.prazo_data && a.prazo === dm(a.prazo_data)) ? a.prazo : '';
function segPrazo(a) {
  const sg = el('div', 'acSeg acPzSeg'); sg.setAttribute('role', 'group'); sg.setAttribute('aria-label', 'Mudar prazo'); sg.onclick = (e) => e.stopPropagation();
  const dw = new Date(hojeISO() + 'T12:00').getDay(); let nf = (5 - dw + 7) % 7; if (nf <= 1) nf += 7;
  const op = [['Hoje', isoMais(0)], ['Amanhã', isoMais(1)], ['sex ' + dm(isoMais(nf)), isoMais(nf)]];
  op.forEach(([lb, iso]) => { const b = el('button', 'acSegB' + (a.prazo_data === iso ? ' on' : ''), lb); b.type = 'button'; b.style.setProperty('--c', 'var(--destL)'); b.setAttribute('aria-pressed', a.prazo_data === iso); b.onclick = () => mudaPrazo(a, iso); sg.appendChild(b); });
  const ob = el('label', 'acSegB acOut'); ob.append(document.createTextNode('Outra data')); const inp = el('input'); inp.type = 'date'; inp.setAttribute('aria-label', 'Escolher outra data'); if (a.prazo_data) inp.value = a.prazo_data;
  inp.onchange = () => { if (inp.value) mudaPrazo(a, inp.value); }; inp.onclick = (e) => { e.stopPropagation(); try { inp.showPicker(); } catch (x) {} }; ob.appendChild(inp); sg.appendChild(ob);
  if (a.prazo_data) { const sb = el('button', 'acSegB acSem', 'Sem data'); sb.type = 'button'; sb.onclick = () => mudaPrazo(a, null); sg.appendChild(sb); }
  return sg;
}
async function mudaPrazo(a, iso, volta) {
  const ant = { prazo: a.prazo, prazo_data: a.prazo_data || null };
  const nt = volta ? volta.prazo : (notaPz(a) || (iso ? dm(iso) : 'A definir')), nd = volta ? volta.prazo_data : iso;
  if ((ant.prazo_data || null) === (nd || null) && ant.prazo === nt) { render(); return; }
  a.prazo = nt; a.prazo_data = nd; render();
  const nm = a.acao.length > 38 ? a.acao.slice(0, 36) + '…' : a.acao;
  aviso(volta ? `${nm}: prazo voltou ao anterior.` : `${nm}: prazo ${nd ? pzTxt(a).toLowerCase() : 'sem data'}.`, volta ? null : () => mudaPrazo(a, null, ant));
  try { await api('acao_prazo', { id: a.id, prazo: nt, prazo_data: nd, desfazer: !!volta }); await carregar(); }
  catch (e) { a.prazo = ant.prazo; a.prazo_data = ant.prazo_data; render(); aviso('Não foi salvo: ' + e.message); }
}
let TOT = null;
function aviso(txt, desfazer) {
  let t = $('acToast'); if (!t) { t = el('div', 'acToast'); t.id = 'acToast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
  t.replaceChildren(el('span', null, txt)); if (desfazer) { const b = el('button', 'acToastB', 'Desfazer'); b.type = 'button'; b.onclick = () => { t.hidden = true; desfazer(); }; t.appendChild(b); }
  t.hidden = false; clearTimeout(TOT); TOT = setTimeout(() => { t.hidden = true; }, desfazer ? 10000 : 5000);
}
async function mudaStatus(a, novo, desf) {
  const ant = a.status; if (ant === novo) { render(); return; }
  a.status = novo; render();
  const nm = a.acao.length > 38 ? a.acao.slice(0, 36) + '…' : a.acao;
  aviso(desf ? `${nm}: voltou para ${novo.toLowerCase()}.` : novo === 'Concluído' ? `Concluída: ${nm}` : `${nm}: ${novo.toLowerCase()}.`, desf ? null : () => mudaStatus(a, ant, true));
  try { await api('acao_status', { id: a.id, status: novo, desfazer: !!desf }); await carregar(); }
  catch (e) { a.status = ant; render(); aviso('Não foi salvo: ' + e.message); }
}
function opcoesResp(setor, atual) {
  const sel = $('fResp'); const fixo = RESP[setor];
  /* o setor sugere um responsável (Técnica, Produção, Direção musical), mas dá para trocar por qualquer pessoa */
  $('lResp').hidden = false; $('rFixo').innerHTML = '';
  const perf = setor === 'Capas' ? 'artistas' : setor === 'Banda' ? 'banda' : null;
  const lista = PESSOAS.filter((p) => !perf || p.perfil === perf);
  const GR = [['tecnica', 'Técnica'], ['producao', 'Produção'], ['diretor_musical', 'Direção musical'], ['artistas', 'Artistas'], ['banda', 'Banda']];
  const grupos = GR.map(([k, n]) => { const ps = lista.filter((p) => p.perfil === k); if (!ps.length) return null; const g = document.createElement('optgroup'); g.label = n; ps.forEach((p) => g.appendChild(new Option(p.nome, p.id))); return g; }).filter(Boolean);
  const resto = lista.filter((p) => !GR.some(([k]) => k === p.perfil));
  if (resto.length) { const g = document.createElement('optgroup'); g.label = 'Outros'; resto.forEach((p) => g.appendChild(new Option(p.nome, p.id))); grupos.push(g); }
  sel.replaceChildren(new Option('A definir', ''), ...grupos);
  const pad = fixo ? PESSOAS.find((p) => p.nome === fixo) : null;
  sel.value = atual ? String(atual) : (pad ? String(pad.id) : '');
  if (atual && sel.value !== String(atual)) { const a0 = ACOES.find((x) => String(x.responsavel_id) === String(atual)); sel.appendChild(new Option(a0 ? a0.responsavel : 'Atual', atual)); sel.value = String(atual); }
}
function abrir(a) {
  EDIT = a ? a.id : null; $('shMsg').className = 'msg'; $('shMsg').textContent = ''; $('shTit').textContent = a ? 'Editar ação' : 'Nova ação';
  $('fAcao').value = a ? a.acao : ''; $('fTema').value = a ? a.tema : (F || 'Técnica');
  $('fSetor').value = a ? a.setor : 'Produção'; $('fPrazoD').value = (a && a.prazo_data) || ''; $('fPrazo').value = a && temPz(a) && !(a.prazo_data && a.prazo === dm(a.prazo_data)) ? a.prazo : '';
  opcoesResp($('fSetor').value, a ? a.responsavel_id : null);
  FOT_ED = a ? [...(a.fotos || [])] : []; grade('fFotos', FOT_ED, true, () => EDIT);
  $('bExcluir').hidden = !a; $('bExcluirOk').hidden = true; $('sheet').hidden = false;
}
$('fSetor').onchange = () => opcoesResp($('fSetor').value, null);
/* trocou o responsável: a ação vai para o setor dele (dá para voltar o setor na mão) */
const SETOR_DO_PERFIL = { tecnica: 'Técnica', producao: 'Produção', diretor_musical: 'Direção musical', banda: 'Banda' };
$('fResp').addEventListener('change', () => {
  const p = PESSOAS.find((x) => String(x.id) === $('fResp').value), s = p && SETOR_DO_PERFIL[p.perfil];
  if (!s || s === $('fSetor').value || $('fSetor').value === 'Capas') return;
  const de = $('fSetor').value; $('fSetor').value = s; opcoesResp(s, p.id);
  $('shMsg').className = 'msg info'; $('shMsg').textContent = 'Foi de ' + de + ' para ' + s + ', o setor de ' + p.nome + '.';
});
function abrirEvo(a) {
  EVA = a; $('eMsg').textContent = ''; $('eTit').textContent = (a.codigo ? a.codigo + ' · ' : '') + a.acao;
  $('eInfo').replaceChildren(document.createTextNode('Responsável: '), el('b', null, a.responsavel || 'A definir'), document.createTextNode(' · Status: '), el('b', null, a.status));
  { const pz = pzInfo(a); if (pz) { $('eInfo').append(document.createTextNode(' · Prazo: '), el('b', null, pz.t)); if (a.prazo_data && temPz(a) && a.prazo !== dm(a.prazo_data)) $('eInfo').append(document.createTextNode(' (' + a.prazo + ')')); } }
  const pode = podeEvoluir(a); $('eForm').hidden = !pode; $('eSalvar').hidden = !pode; $('eEditar').hidden = true;
  /* tocar no título ou nas informações edita a ação (sem botão "Editar ação") */
  ['eTit', 'eInfo'].forEach((k) => { const x = $(k); x.classList.toggle('tap', !!EU.editaTudo); if (EU.editaTudo) { x.setAttribute('role', 'button'); x.tabIndex = 0; x.setAttribute('aria-label', 'Editar ação: ' + a.acao); x.onclick = () => $('eEditar').onclick(); } else { x.removeAttribute('role'); x.removeAttribute('tabindex'); x.removeAttribute('aria-label'); x.onclick = null; } });
  $('eStatus').value = a.status === 'A fazer' ? 'Em andamento' : a.status; $('eTexto').value = '';
  grade('eFotosAcao', a.fotos || [], false, null, a.acao); FOT_EV = []; if (pode) grade('eFotos', FOT_EV, true, () => EVA && EVA.id);
  const evs = EVO.filter((e) => e.acao_id === a.id);
  $('eHist').replaceChildren(...(evs.length ? evs.map((e, i) => { const pzE = ehPz(e); const x = el('div', pzE ? 'ev evPz' : 'ev'); const m = el('div', 'evm'); m.append(el('b', null, e.autor || ''), document.createTextNode(' · ' + dt(e.criado_em)));
    if (e.status_de !== e.status_para) { const t = el('span', 'stb', e.status_para); t.style.background = ST[e.status_para] || BZD.COR.tx2; t.style.cursor = 'default'; m.appendChild(t); }
    const tx = el('div', pzE ? 'evPzT' : null); if (pzE) { tx.insertAdjacentHTML('beforeend', /^Mudou o responsável/.test(e.texto || '') ? PES : CAL); tx.appendChild(el('span', null, e.texto)); } else tx.textContent = e.texto; x.append(m, tx);
    if ((e.fotos || []).length) { const fw = el('div', 'evfotos'); e.fotos.forEach((f, k) => fw.appendChild(miniatura(e.fotos, k, false, null, 'Evolução de ' + (e.autor || '') + ' · ' + dt(e.criado_em)))); x.appendChild(fw); }
    return x; }) : [el('div', 'vazio', 'Nenhum registro ainda.')]));
  conversa(a); $('cTexto').value = ''; MEN = []; $('cPes').hidden = true; $('cMsg').textContent = '';
  $('evo').hidden = false;
}
/* ===== Conversa na ação ===== */
const nomeC = (n) => String(n || '').split(' (')[0];
const hora = (s) => { const d = new Date(s); return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) + ' ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); };
function conversa(a) {
  const ms = MSGS.filter((m) => m.acao_id === a.id);
  if (!ms.length) { $('cLista').replaceChildren(el('div', 'vazio', 'Ninguém escreveu ainda. Use @ para chamar alguém.')); return; }
  $('cLista').replaceChildren(...ms.map((m) => {
    const x = el('div', 'cvm' + (m.autor_id === EU.id ? ' eu' : '')); const h = el('div', 'cva'); h.append(el('span', null, m.autor || ''), el('small', null, hora(m.criado_em)));
    if (m.autor_id === EU.id || EU.editaTudo) { const b = el('button', 'cvx', '✕'); b.type = 'button'; b.setAttribute('aria-label', 'Apagar mensagem'); b.onclick = () => { if (b.dataset.ok) return apagaMsg(m, x); b.dataset.ok = 1; b.textContent = 'Apagar?'; b.style.fontFamily = 'Arquivo'; b.style.fontSize = '12px'; b.style.opacity = 1; setTimeout(() => { if (b.isConnected) { delete b.dataset.ok; b.textContent = '✕'; b.style.cssText = ''; } }, 3500); }; h.appendChild(b); }
    const tx = el('div'); const nomes = PESSOAS.filter((p) => (m.mencoes || []).includes(p.id)).map((p) => '@' + nomeC(p.nome));
    let resto = m.texto || '';
    while (resto) { let ix = -1, nm = ''; nomes.forEach((n) => { const k = resto.indexOf(n); if (k >= 0 && (ix < 0 || k < ix)) { ix = k; nm = n; } });
      if (ix < 0) { tx.appendChild(document.createTextNode(resto)); break; }
      if (ix) tx.appendChild(document.createTextNode(resto.slice(0, ix))); tx.appendChild(el('span', 'men', nm)); resto = resto.slice(ix + nm.length); }
    x.append(h, tx); return x; }));
  requestAnimationFrame(() => { $('cLista').scrollTop = $('cLista').scrollHeight; });
}
async function apagaMsg(m, x) {
  try { await api('mensagem_apagar', { id: m.id }); MSGS = MSGS.filter((y) => y.id !== m.id); if (window.bzFita) bzFita(x, 'rasga'); setTimeout(() => { conversa(EVA); render(); }, 380); }
  catch (e) { $('cMsg').textContent = 'Não foi apagada: ' + e.message; }
}
function pessoasMarcar() {
  const box = $('cPes'); box.replaceChildren(...PESSOAS.filter((p) => p.id !== EU.id).map((p) => { const b = el('button', null, '@' + nomeC(p.nome)); b.type = 'button';
    b.onclick = () => { const t = $('cTexto'), v = t.value, i = t.selectionStart ?? v.length; const antes = v.slice(0, i).replace(/@$/, ''); const ins = '@' + nomeC(p.nome) + ' ';
      t.value = antes + ins + v.slice(i); if (!MEN.includes(p.id)) MEN.push(p.id); box.hidden = true; t.focus(); const c = (antes + ins).length; try { t.setSelectionRange(c, c); } catch (e) {} };
    return b; }));
  box.hidden = !box.hidden;
}
$('cArroba').onclick = pessoasMarcar;
$('cTexto').addEventListener('input', (e) => { if (e.data === '@') { $('cPes').hidden = true; pessoasMarcar(); } });
$('cEnviar').onclick = async () => {
  const t = $('cTexto'); let texto = t.value.trim(); if (!texto) { t.focus(); return; }
  if (window.bzIA) { $('cEnviar').disabled = true; const r = await bzIA({ tipo: 'conversa', campos: { texto }, rotulos: { texto: 'Mensagem' }, contexto: EVA ? 'Ação: ' + EVA.acao : '' }); $('cEnviar').disabled = false; if (!r) return; texto = String(r.campos.texto || texto).trim(); }
  const men = MEN.filter((id) => { const p = PESSOAS.find((x) => x.id === id); return p && texto.includes('@' + nomeC(p.nome)); });
  $('cEnviar').disabled = true; $('cMsg').textContent = '';
  try {
    const r = await api('acao_conversar', { id: EVA.id, texto, mencoes: men });
    MSGS.push(r.mensagem); t.value = ''; MEN = []; conversa(EVA); render();
    const ult = $('cLista').lastElementChild; if (ult && window.bzFita) bzFita(ult, 'cola');
    const av = []; if ((r.naoVe || []).length) av.push((r.naoVe.join(', ')) + ' não vê esta ação e não recebeu aviso.'); if ((r.semAviso || []).length) av.push(r.semAviso.join(', ') + ' ainda não ligou o aviso do app no celular.');
    $('cMsg').textContent = av.join(' ');
  } catch (e) { $('cMsg').textContent = 'Não foi enviada: ' + e.message; }
  $('cEnviar').disabled = false;
};
$('eFechar').onclick = () => { $('evo').hidden = true; EVA = null; };
$('evo').onclick = (e) => { if (e.target.id === 'evo') { $('evo').hidden = true; EVA = null; } };
$('eEditar').onclick = () => { const a = EVA; $('evo').hidden = true; abrir(a); };
$('eSalvar').onclick = async () => {
  let texto = $('eTexto').value.trim(); if (!texto) { $('eMsg').textContent = 'Escreva o que foi feito.'; $('eTexto').focus(); return; }
  $('eSalvar').disabled = true;
  if (subindo()) { $('eMsg').textContent = 'Espere as fotos terminarem de subir.'; $('eSalvar').disabled = false; return; }
  if (window.bzIA) { const r = await bzIA({ tipo: 'evolucao', campos: { texto }, rotulos: { texto: 'O que foi feito' }, contexto: EVA ? 'Ação: ' + EVA.acao : '' }); if (!r) { $('eSalvar').disabled = false; return; } texto = String(r.campos.texto || texto).trim(); }
  try { await api('acao_evoluir', { id: EVA.id, status: $('eStatus').value, texto, fotos: FOT_EV }); $('evo').hidden = true; EVA = null; await carregar(); }
  catch (e) { $('eMsg').textContent = 'Não foi salvo: ' + e.message; }
  $('eSalvar').disabled = false;
};
function fechar() { $('sheet').hidden = true; EDIT = null; }
$('bCancelar').onclick = fechar;
$('sheet').onclick = (e) => { if (e.target.id === 'sheet') fechar(); };
$('bExcluir').onclick = () => { $('bExcluir').hidden = true; $('bExcluirOk').hidden = false; };
$('bExcluirOk').onclick = async () => { try { await api('acao_excluir', { id: EDIT }); fechar(); carregar(); } catch (e) { $('shMsg').className = 'msg'; $('shMsg').textContent = 'Não foi excluído: ' + e.message; } };
$('bSalvar').onclick = async () => {
  let acao = $('fAcao').value.trim(); if (!acao) { $('fAcao').focus(); return; }
  if (subindo()) { $('shMsg').className = 'msg'; $('shMsg').textContent = 'Espere as fotos terminarem de subir.'; return; }
  const ant = EDIT ? (ACOES.find((x) => x.id === EDIT) || {}) : {};
  if (window.bzIA && acao !== String(ant.acao || '').trim()) {
    $('bSalvar').disabled = true; const pz = $('fPrazo').value.trim();
    const r = await bzIA({ tipo: 'acao', campos: pz ? { acao, prazo: pz } : { acao }, rotulos: { acao: 'Ação', prazo: 'Prazo' } });
    $('bSalvar').disabled = false; if (!r) return;
    acao = String(r.campos.acao || acao).trim(); if (pz && r.campos.prazo) $('fPrazo').value = String(r.campos.prazo).trim(); $('fAcao').value = acao;
  }
  const dados = { acao, tema: $('fTema').value, setor: $('fSetor').value, prazo: $('fPrazo').value.trim() || ($('fPrazoD').value ? dm($('fPrazoD').value) : 'A definir'), prazo_data: $('fPrazoD').value || null, responsavel_id: $('fResp').value ? +$('fResp').value : null, fotos: FOT_ED };
  $('bSalvar').disabled = true;
  try { await api('acao_salvar', EDIT ? { id: EDIT, dados } : { dados }); fechar(); carregar(); } catch (e) { $('shMsg').className = 'msg'; $('shMsg').textContent = 'Não foi salvo: ' + e.message; }
  $('bSalvar').disabled = false;
};
addEventListener('popstate', () => { if (!$('lbx').hidden) { fecharLbx(true); return; } if (!$('sheet').hidden) fechar(); $('evo').hidden = true; });

// ---------- Fotos: anexar (câmera ou galeria), reduzir no celular, enviar e ver em tela cheia ----------
const urlF = (p) => LOCAL[p] || FURL[p] || '';
let SUB = 0; const subindo = () => SUB > 0;
const CAM = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>';
function miniatura(lista, k, edita, refaz, leg) {
  const b = el('button', 'fth'); b.type = 'button'; b.setAttribute('aria-label', 'Ver foto ' + (k + 1));
  const im = el('img'); im.alt = ''; im.loading = 'lazy'; im.decoding = 'async'; im.src = urlF(lista[k]); b.appendChild(im);
  b.onclick = () => verFotos(lista, k, leg || '');
  if (edita) { const x = el('span', 'fx', '✕'); x.setAttribute('role', 'button'); x.setAttribute('aria-label', 'Tirar esta foto');
    x.onclick = (ev) => { ev.stopPropagation(); lista.splice(k, 1); refaz(); }; b.appendChild(x); }
  return b;
}
function grade(alvo, lista, edita, idFn, leg) {
  const box = $(alvo); const refaz = () => grade(alvo, lista, edita, idFn, leg);
  box.replaceChildren(...lista.map((_, k) => miniatura(lista, k, edita, refaz, leg)));
  box.hidden = !edita && !lista.length;
  if (!edita) return;
  for (let i = 0; i < (box._sub || 0); i++) { const u = el('div', 'fth up'); u.appendChild(el('i')); box.appendChild(u); }
  if (lista.length + (box._sub || 0) < 8) { const ad = el('button', 'fadd'); ad.type = 'button'; ad.innerHTML = CAM; ad.appendChild(el('span', null, lista.length ? 'Mais foto' : 'Adicionar foto'));
    ad.onclick = () => { const inp = $('fIn'); inp.value = ''; inp.onchange = () => anexar([...inp.files], lista, box, refaz, idFn); inp.click(); }; box.appendChild(ad); }
}
async function reduzir(f) {
  try { const im = await createImageBitmap(f, { imageOrientation: 'from-image' }); const k = Math.min(1, 1600 / Math.max(im.width, im.height));
    const cv = document.createElement('canvas'); cv.width = Math.round(im.width * k); cv.height = Math.round(im.height * k); cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height); im.close && im.close();
    const b = await new Promise((r) => cv.toBlob(r, 'image/jpeg', 0.82)); if (b) return b; } catch (e) {}
  if (/^image\/(jpeg|png|webp)$/.test(f.type) && f.size < 10e6) return f;
  throw new Error('não deu para abrir esta imagem');
}
async function anexar(files, lista, box, refaz, idFn) {
  files = files.filter((f) => /^image\//.test(f.type) || !f.type).slice(0, Math.max(0, 8 - lista.length)); if (!files.length) return;
  const msg = $(box.id === 'eFotos' ? 'eMsg' : 'shMsg'); msg.textContent = '';
  box._sub = (box._sub || 0) + files.length; SUB += files.length; refaz();
  await Promise.all(files.map(async (f) => {
    try { const blob = await reduzir(f); const u = await api('foto_upload_url', { id: idFn() || null, tipo: blob.type });
      const r = await fetch(u.signedUrl, { method: 'PUT', headers: { 'Content-Type': blob.type || 'image/jpeg' }, body: blob });
      if (!r.ok) throw new Error('falha no envio (' + r.status + ')');
      LOCAL[u.path] = URL.createObjectURL(blob); lista.push(u.path); try { navigator.vibrate && navigator.vibrate(8) } catch (e) {}
    } catch (e) { msg.textContent = 'Uma foto não subiu: ' + e.message; }
    finally { box._sub--; SUB--; refaz(); }
  }));
}
let LB = { l: [], k: 0, leg: '' }, lbHist = false;
function verFotos(lista, k, leg) {
  LB = { l: lista.slice(), k, leg }; mostraLb(); const bx = $('lbx');
  if (bx.hidden) { bx.hidden = false; document.body.style.overflow = 'hidden'; try { history.pushState({ lbx: 1 }, ''); lbHist = true; } catch (e) {} $('lbX').focus(); }
}
function mostraLb() {
  const n = LB.l.length; $('lbI').src = urlF(LB.l[LB.k]); $('lbT').textContent = n > 1 ? `Foto ${LB.k + 1} de ${n}` : 'Foto';
  $('lbC').textContent = LB.leg || ''; $('lbP').hidden = $('lbN').hidden = n < 2;
  const im = $('lbI'); im.style.animation = 'none'; void im.offsetWidth; im.style.animation = '';
}
function fecharLbx(doPop) { $('lbx').hidden = true; document.body.style.overflow = ''; $('lbI').removeAttribute('src'); if (!doPop && lbHist) { lbHist = false; history.back(); } else lbHist = false; }
const passa = (d) => { const n = LB.l.length; if (n < 2) return; LB.k = (LB.k + d + n) % n; mostraLb(); };
$('lbX').onclick = () => fecharLbx(false); $('lbP').onclick = (e) => { e.stopPropagation(); passa(-1); }; $('lbN').onclick = (e) => { e.stopPropagation(); passa(1); };
$('lbM').onclick = (e) => { if (e.target.id === 'lbM') fecharLbx(false); };
addEventListener('keydown', (e) => { if ($('lbx').hidden) return; if (e.key === 'Escape') fecharLbx(false); else if (e.key === 'ArrowLeft') passa(-1); else if (e.key === 'ArrowRight') passa(1); });
(() => { let x0 = null, y0 = 0; const m = $('lbM');
  m.addEventListener('touchstart', (e) => { if (e.touches.length === 1) { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; } else x0 = null; }, { passive: true });
  m.addEventListener('touchend', (e) => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; x0 = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.4) passa(dx < 0 ? 1 : -1); else if (dy > 90 && Math.abs(dy) > Math.abs(dx) * 1.4) fecharLbx(false); }, { passive: true }); })();

async function exportar() {
  try { await document.fonts.ready; await window.bzCanvas.pronto(); } catch (e) {}
  // cada tela já nasce em 1080 x 1920 (tela cheia no celular); cartões nunca são cortados
  const W = 760, K = 1080 / 760, P = 40, PH = Math.round(W * 16 / 9), RODA = 70, LIM = PH - P - RODA;
  const FS = 'Arquivo, Arquivo, sans-serif', FI = 'Arquivo, system-ui, sans-serif';
  const meas = document.createElement('canvas').getContext('2d');
  const wrap = (txt, font, maxW) => { meas.font = font; const ws = String(txt || '').split(/\s+/); const ls = []; let l = ''; ws.forEach((w) => { const t = l ? l + ' ' + w : w; if (meas.measureText(t).width > maxW && l) { ls.push(l); l = w; } else l = t; }); if (l) ls.push(l); return ls; };
  const total = ACOES.length, n = (s) => ACOES.filter((a) => a.status === s).length, feitas = n('Concluído'), pct = total ? Math.round(100 * feitas / total) : 0;
  const S = setores(), ordS = { 'Em andamento': 0, 'A fazer': 1, 'Concluído': 2 };
  const itens = []; S.forEach((s) => { const rows = ACOES.filter((a) => a.setor === s).sort((a, b) => (ordS[a.status] ?? 9) - (ordS[b.status] ?? 9) || (a.ordem || 0) - (b.ordem || 0));
    if (!rows.length) return;
    itens.push({ tipo: 's', s }); rows.forEach((a) => { const tl = wrap(a.acao, '600 30px ' + FI, W - 2 * P - 230); const ev = EVO.find((e) => e.acao_id === a.id); const el2 = ev ? wrap('“' + ev.texto + '”', 'italic 24px ' + FI, W - 2 * P - 60).slice(0, 2) : []; meas.font = '500 22px ' + FI; let tx = 0, tr = 1; [a.tema || '—', a.responsavel || 'A definir', pzTxt(a)].forEach((t) => { const w = meas.measureText(t).width + 38; if (tx + w > W - 2 * P - 58 && tx > 0) { tr++; tx = 0; } tx += w; }); itens.push({ tipo: 'a', a, tl, el2, h: 28 + tl.length * 38 + 40 + (tr - 1) * 46 + (el2.length ? el2.length * 32 + 8 : 0) + 22 }); }); });
  const data = new Date().toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' });
  let logo = null; try { const im = new Image(); im.src = 'logo.png'; await im.decode(); logo = im; } catch (e) {}
  const pags = []; let c, y;
  const rr = (x, yy, w, h, r) => { c.beginPath(); c.moveTo(x + r, yy); c.arcTo(x + w, yy, x + w, yy + h, r); c.arcTo(x + w, yy + h, x, yy + h, r); c.arcTo(x, yy + h, x, yy, r); c.arcTo(x, yy, x + w, yy, r); c.closePath(); };
  const card = (x, yy, w, h) => { rr(x, yy, w, h, 10); c.fillStyle = 'rgba(255,255,255,.05)'; c.fill(); c.strokeStyle = 'rgba(255,255,255,.10)'; c.lineWidth = 2; c.stroke(); };
  const novaTela = (primeira) => {
    const cv = document.createElement('canvas'); cv.width = 1080; cv.height = Math.round(PH * K); c = cv.getContext('2d'); c.scale(K, K); pags.push({ cv, c });
    window.bzCanvas.fundo(c, W, PH);
    y = P; const L = primeira ? 84 : 60;
    if (logo) { c.save(); rr(P, y, L, L, 16); c.clip(); c.drawImage(logo, P, y, L, L); c.restore(); }
    c.fillStyle = BZD.COR.tx2; c.font = '700 ' + (primeira ? 22 : 18) + 'px ' + FI; c.fillText('BENZADEUS · PLANO DE AÇÃO', P + L + 24, y + (primeira ? 26 : 20));
    window.bzCanvas.rotulo(c, 'Status das ações', P + L + 20, y + (primeira ? 38 : 28), primeira ? 40 : 28, -1.5);
    if (primeira) { c.fillStyle = BZD.COR.tx2; c.font = '500 22px ' + FI; c.fillText(data, P + L + 24, y + 118); y += 160; } else y += 100;
  };
  const titulo = (s, cont) => { const cfg = SETOR[s] || { c: BZD.COR.tx2 }; y += 20; c.fillStyle = cfg.c; c.fillRect(P, y + 8, 30, 5); c.font = '38px Marcador, ' + FS; c.fillText(s.toUpperCase() + (cont ? ' (cont.)' : ''), P + 44, y + 24); y += 40; };
  // tela 1: resumo
  novaTela(true);
  card(P, y, W - 2 * P, 540);
  const cx = W / 2, cy = y + 150, R = 115; c.lineWidth = 30; c.strokeStyle = BZD.COR.linha; c.beginPath(); c.arc(cx, cy, R, 0, 2 * Math.PI); c.stroke();
  if (pct) { c.strokeStyle = BZD.COR.dest; c.lineCap = 'round'; c.beginPath(); c.arc(cx, cy, R, -Math.PI / 2, -Math.PI / 2 + 2 * Math.PI * pct / 100); c.stroke(); c.lineCap = 'butt'; }
  c.fillStyle = BZD.COR.tx1; c.font = '800 76px ' + FS; c.textAlign = 'center'; c.fillText(pct + '%', cx, cy + 18); c.fillStyle = BZD.COR.tx2; c.font = '500 20px ' + FI; c.fillText(feitas + ' de ' + total + ' concluídas', cx, cy + 52); c.textAlign = 'left';
  const bx = P + 24, bw = (W - 2 * P - 48 - 2 * 16) / 3;
  ORD_ST.forEach((s, i) => { const x = bx + i * (bw + 16), yy = y + 310; rr(x, yy, bw, 190, 8); c.fillStyle = BZD.COR.sup; c.fill(); c.fillStyle = ST[s]; rr(x, yy, bw, 8, 4); c.fill();
    c.fillStyle = BZD.COR.tx1; c.font = '800 84px ' + FS; c.fillText(String(n(s)), x + 22, yy + 110); c.fillStyle = BZD.COR.tx2; c.font = '600 22px ' + FI; c.fillText(s === 'Concluído' ? 'Concluídas' : s, x + 22, yy + 156); });
  y += 580;
  c.fillStyle = BZD.COR.dest; c.fillRect(P, y + 2, 30, 5); c.fillStyle = BZD.COR.tx2; c.font = '700 22px ' + FI; c.fillText('PROGRESSO POR SETOR', P + 44, y + 12); y += 44;
  S.forEach((s) => { const cfg = SETOR[s] || { c: BZD.COR.tx2 }; const all = ACOES.filter((a) => a.setor === s), fe = all.filter((a) => a.status === 'Concluído').length, an = all.filter((a) => a.status === 'Em andamento').length;
    c.fillStyle = cfg.c; c.beginPath(); c.arc(P + 10, y + 22, 9, 0, 7); c.fill(); c.fillStyle = BZD.COR.tx1; c.font = '700 28px ' + FS; c.fillText(s, P + 32, y + 32);
    const bx2 = P + 270, bw2 = W - P - bx2 - 80; rr(bx2, y + 12, bw2, 22, 11); c.fillStyle = BZD.COR.linha; c.fill();
    const wf = bw2 * fe / (all.length || 1), wa = bw2 * an / (all.length || 1); if (wf) { rr(bx2, y + 12, Math.max(wf, 22), 22, 11); c.fillStyle = BZD.COR.okc; c.fill(); } if (wa) { c.fillStyle = BZD.COR.atc; c.fillRect(bx2 + wf, y + 12, wa, 22); }
    c.fillStyle = BZD.COR.tx2; c.font = '600 22px ' + FI; c.textAlign = 'right'; c.fillText(fe + '/' + all.length, W - P, y + 31); c.textAlign = 'left'; y += 64; });
  y += 20;
  // lista, tela a tela
  let setorAtual = null;
  itens.forEach((it, i) => {
    if (it.tipo === 's') { const prox = itens[i + 1]; if (y + 60 + (prox && prox.tipo === 'a' ? prox.h : 0) > LIM) novaTela(false); titulo(it.s, false); setorAtual = it.s; return; }
    if (y + it.h > LIM) { novaTela(false); titulo(setorAtual, true); }
    const a = it.a; card(P, y, W - 2 * P, it.h); c.fillStyle = ST[a.status] || BZD.COR.tx2; rr(P, y, 10, it.h, 5); c.fill();
    let yy = y + 28; c.font = '800 22px ' + FI; const tw = c.measureText(a.status).width + 32; rr(W - P - 28 - tw, yy - 4, tw, 40, 20); c.fillStyle = ST[a.status] || BZD.COR.tx2; c.fill(); c.fillStyle = BZD.COR.fundo; c.fillText(a.status, W - P - 28 - tw + 16, yy + 24);
    c.fillStyle = BZD.COR.tx1; c.font = '600 30px ' + FI; it.tl.forEach((l) => { c.fillText(l, P + 34, yy + 26); yy += 38; });
    yy += 8; c.font = '500 22px ' + FI; let x = P + 34; const tmax = W - P - 24; [[a.tema || '—', TEMA[a.tema] || BZD.COR.tx2, BZD.COR.fundo], [a.responsavel || 'A definir', BZD.COR.sup2, BZD.COR.tx2], [pzTxt(a), atrasada(a) ? 'rgba(255,107,98,.18)' : pzInfo(a) ? 'rgba(255,214,10,.18)' : BZD.COR.sup2, atrasada(a) ? BZD.COR.erc : pzInfo(a) ? BZD.COR.dest : BZD.COR.tx2]].forEach(([t, bg, fg]) => { const w = c.measureText(t).width + 28; if (x + w > tmax && x > P + 34) { x = P + 34; yy += 46; } rr(x, yy, w, 36, 18); c.fillStyle = bg; c.fill(); c.fillStyle = fg; c.fillText(t, x + 14, yy + 25); x += w + 10; });
    yy += 40; if (it.el2.length) { yy += 8; c.fillStyle = '#c9c9c3'; c.font = 'italic 24px ' + FI; it.el2.forEach((l) => { c.fillText(l, P + 34, yy + 24); yy += 32; }); }
    y += it.h + 14; });
  // rodapé com numeração
  const tot = pags.length, base = 'Acoes BZD ' + new Date().toLocaleDateString('pt-BR').replace(/\//g, '-');
  let fs = [];
  for (let k = 0; k < tot; k++) { c = pags[k].c; const fy = PH - P - 14;
    if (tot > 1) { c.fillStyle = 'rgba(168,168,163,.25)'; c.fillRect(P, fy - 4, W - 2 * P - 90, 6); c.fillStyle = BZD.COR.dest; c.fillRect(P, fy - 4, (W - 2 * P - 90) * (k + 1) / tot, 6);
      c.fillStyle = BZD.COR.tx2; c.font = '700 24px ' + FI; c.textAlign = 'right'; c.fillText((k + 1) + ' / ' + tot, W - P, fy + 6); c.textAlign = 'left'; }
    const blob = await new Promise((r) => pags[k].cv.toBlob(r, 'image/png'));
    fs.push(new File([blob], tot > 1 ? base + ' (' + (k + 1) + ' de ' + tot + ').png' : base + '.png', { type: 'image/png' })); }
  if (navigator.canShare && navigator.canShare({ files: fs })) { try { await navigator.share({ files: fs, title: 'Ações BZD' }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  if (fs.length > 1 && window.bzPdf) { try { fs = [await window.bzPdf(fs, base)]; } catch (e) {} }
  for (const fx of fs) { const u = URL.createObjectURL(fx); const ln = document.createElement('a'); ln.href = u; ln.download = fx.name; document.body.appendChild(ln); ln.click(); ln.remove(); setTimeout(() => URL.revokeObjectURL(u), 5000); await new Promise((r) => setTimeout(r, 400)); }
}
// Trocas de prazo no histórico: ícone de calendário e separadas do que foi feito
const ehPz = (e) => e.status_de === e.status_para && /^(Mudou o prazo|Desfez a troca de prazo|Mudou o responsável)/.test(e.texto || '');
const PES = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg>';
const CAL = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/></svg>';
// Aviso das 9h (show do dia + ações atrasadas): notificação do próprio app, ligada por cada pessoa no celular dela
const PUSH_OK = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
let PUSH = null;
async function pushEstado() {
  if (!PUSH_OK) return;
  try { await navigator.serviceWorker.register('sw.js'); const r = await navigator.serviceWorker.ready; const sb = await r.pushManager.getSubscription(); PUSH = sb ? 'on' : (Notification.permission === 'denied' ? 'bloq' : 'off'); } catch (x) { PUSH = null; }
  if (EU) render();
}
function u8(b) { const s = atob((b + '='.repeat((4 - b.length % 4) % 4)).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(s, (c) => c.charCodeAt(0)); }
async function pushLigar() {
  try {
    const pm = await Notification.requestPermission();
    if (pm !== 'granted') { PUSH = pm === 'denied' ? 'bloq' : 'off'; render(); aviso(pm === 'denied' ? 'As notificações ficaram bloqueadas. Libere em Configurações do site, Notificações, e toque de novo.' : 'O aviso não foi ligado.'); return; }
    const r = await navigator.serviceWorker.ready; const { chave } = await api('push_chave');
    let sb = await r.pushManager.getSubscription(); if (!sb) sb = await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: u8(chave) });
    await api('push_inscrever', { endpoint: sb.endpoint }); PUSH = 'on'; render();
    aviso('Aviso ligado. Todo dia às 9h chega aqui o show do dia e, se tiver, as ações suas que atrasaram ou vencem no dia.');
  } catch (e) { aviso('Não consegui ligar o aviso: ' + e.message); }
}
async function pushDesligar() {
  try { const r = await navigator.serviceWorker.ready; const sb = await r.pushManager.getSubscription(); if (sb) { await api('push_cancelar', { endpoint: sb.endpoint }).catch(() => {}); await sb.unsubscribe(); } PUSH = 'off'; render(); aviso('Aviso das 9h desligado.', pushLigar); }
  catch (e) { aviso('Não consegui desligar: ' + e.message); }
}
// Aberto por uma notificação: #acao-ID mostra o histórico; #nota-ID já abre em "O que foi feito?" (depois do Feito)
function abreHash() {
  const m = location.hash.match(/^#(nota|acao|conversa)-(\d+)$/); if (!m || !EU) return;
  history.replaceState(null, '', location.pathname + location.search);
  const a = ACOES.find((x) => x.id === +m[2]); if (!a) { aviso('Essa ação não está mais na lista.'); return; }
  abrirEvo(a);
  if (m[1] === 'conversa') setTimeout(() => { $('eConv').scrollIntoView({ block: 'start' }); $('cTexto').focus({ preventScroll: true }); }, 250);
  if (m[1] === 'nota' && podeEvoluir(a)) { $('eStatus').value = a.status; setTimeout(() => { $('eTexto').focus(); $('eTexto').scrollIntoView({ block: 'center' }); }, 250); }
}
window.addEventListener('hashchange', abreHash);
carregar().then(abreHash);
pushEstado();
