/* BZD · Mídia social: números das redes, posts de cada show (pacote), ideias, acervo de vídeos e relatório.
   Ninguém publica nada nas redes por aqui: o app só organiza. Acesso pela área "midia": 1 ver e aprovar, 2 editar. */
const API = BZD.API;
const COD = (() => { try { return localStorage.getItem('bzd_cod') } catch (e) { return null } })();
if (!COD) location.replace('agenda.html');
const $ = (id) => document.getElementById(id);
const esc = BZD.esc;
const NST = ['A fazer', 'Gravado', 'Editado', 'Aprovado', 'Publicado'];
const CST = ['var(--erc)', 'var(--atc)', 'var(--azul)', 'var(--dest)', 'var(--okc)'];
/* pacote de cada show aberto ao público: dias em relação ao show */
const PAC = [[-7, 'anuncio', 'Anúncio do show', 'Feed, stories e TikTok'], [-1, 'contagem', 'Contagem: é amanhã', 'Stories'], [0, 'aovivo', 'Story ao vivo', 'Stories durante o show'], [1, 'agradece', 'Agradecimento', 'Feed e stories'], [2, 'reel', 'Reel do melhor momento', 'Reels, TikTok e Shorts']];
const REDES = { spotify: ['Spotify', 'ouvintes mensais', BZD.COR.okc], youtube: ['YouTube', 'inscritos', BZD.COR.erc], tiktok: ['TikTok', 'seguidores', '#8fd3ff'], instagram: ['Instagram', 'seguidores', '#ff9fd1'], facebook: ['Facebook', 'seguidores', BZD.COR.azul] };
const CORES = [BZD.COR.linha, '#4f5f3a', '#3a4f6a', '#6a3a4f', '#1b1b1e', '#3a5f5a'];
const DSEM = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
let D = null, ABA = (location.hash || '').slice(1) || 'painel', FILT = 'virada', FECH = false, BUSCA = '';
const NV = () => (D && D.nivel) || 0;

const hojeISO = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const somaDias = (iso, n) => { const d = new Date(iso + 'T12:00'); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const diasAte = (iso) => Math.round((new Date(iso + 'T12:00') - new Date(hojeISO() + 'T12:00')) / 864e5);
const dm = (iso) => iso ? iso.slice(8, 10) + '/' + iso.slice(5, 7) : '';
const num = (v) => Number(v || 0).toLocaleString('pt-BR');
const curto = (v) => { v = Number(v || 0); if (v >= 1e6) return (v / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' mi'; if (v >= 1e4) return (v / 1e3).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' mil'; return num(v); };
const quando = (iso) => { const n = diasAte(iso); if (n === 0) return 'hoje'; if (n === 1) return 'amanhã'; if (n === -1) return 'ontem'; return DSEM[new Date(iso + 'T12:00').getDay()] + ' ' + dm(iso); };

async function api(acao, dados = {}) {
  try { return await BZD.chamar('bzd', acao, dados, { codigo: COD }); }
  catch (e) { if (e.codigoInvalido) location.replace('agenda.html'); throw e; }
}
function semSinal(on) {
  let b = $('semSinal');
  if (!on) { if (b) b.remove(); return; }
  if (!b) { b = document.createElement('div'); b.id = 'semSinal'; b.setAttribute('role', 'status'); b.style.cssText = 'position:fixed;top:calc(6px + env(safe-area-inset-top));right:8px;z-index:9999'; document.body.appendChild(b); }
  const t = +localStorage.getItem('bzd_midia_em') || 0;
  b.textContent = (navigator.onLine ? 'SINAL FRACO' : 'OFFLINE') + (t ? ' · cópia de ' + new Date(t).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '');
}
addEventListener('online', () => { if ($('semSinal')) carregar(); });

async function carregar() {
  if (!D) { try { const c = JSON.parse(localStorage.getItem('bzd_midia') || 'null'); if (c && c.nivel) { D = c; render(); } } catch (e) {} }
  try {
    const j = await api('midia_dados'); D = j; semSinal(false);
    try { localStorage.setItem('bzd_midia', JSON.stringify(j)); localStorage.setItem('bzd_midia_em', String(Date.now())); } catch (e) {}
  } catch (e) {
    if (e instanceof TypeError) semSinal(true);
    if (!D) { $('main').innerHTML = '<div class="bz-vazio">' + esc(/acesso/i.test(e.message) ? e.message : 'Não foi possível abrir a Mídia: ' + e.message) + '</div><p class="fontes"><a href="./" style="color:var(--destL)">Voltar ao início</a></p>'; return; }
  }
  render();
}
function guarda() { try { localStorage.setItem('bzd_midia', JSON.stringify(D)); } catch (e) {} resumo(); }

/* ---------- regras ---------- */
function publicoPadrao(s) { return /^(CONFIRMADO|ON|PARTICIPA)/i.test(s.status || '') && !/confra|corporativ|anivers|reuni|recesso|formatura|casamento|evento fechado|privad/i.test(s.titulo || ''); }
function ehPublico(s) { const v = D.publico ? D.publico[String(s.id)] : undefined; return v === undefined || v === null ? publicoPadrao(s) : !!v; }
function postsDoShow(s) {
  const lim = somaDias(hojeISO(), -3);
  return PAC.map(([off, tipo, tit, rede]) => {
    const g = D.posts.find((p) => String(p.show_id) === String(s.id) && p.tipo === tipo);
    if (!g && somaDias(s.data, off) < lim) return null;
    return { id: g ? g.id : null, show_id: String(s.id), tipo, data: g && g.data ? g.data : somaDias(s.data, off), titulo: g && g.titulo ? g.titulo : tit, rede: g && g.rede ? g.rede : rede, status: g ? Number(g.status) : 0, por: g ? g.atualizado_por : '', descricao: g ? g.descricao : '' };
  }).filter(Boolean);
}
function todosPosts() {
  const l = [];
  D.shows.filter(ehPublico).forEach((s) => postsDoShow(s).forEach((p) => l.push({ ...p, show: s })));
  D.posts.filter((p) => !p.tipo).forEach((p) => l.push({ ...p, status: Number(p.status) }));
  return l.sort((a, b) => a.data.localeCompare(b.data));
}
const fimFiltro = () => FILT === '7' ? somaDias(hojeISO(), 7) : FILT === 'virada' ? hojeISO().slice(0, 4) + '-12-31' : '9999';
function ultimas(rede) { return D.leituras.filter((l) => l.rede === rede).sort((a, b) => (b.lido_em + String(b.id).padStart(9, '0')).localeCompare(a.lido_em + String(a.id).padStart(9, '0'))); }

/* ---------- tela ---------- */
function render() {
  const q = $('quem'); q.innerHTML = '<b>' + esc(D.nome || '') + '</b>' + (NV() >= 2 ? 'Edita a mídia' : 'Vê e aprova');
  const m = $('main');
  const abas = [['painel', 'Painel'], ['cal', 'Calendário'], ['ideias', 'Ideias'], ['acervo', 'Acervo'], ['rel', 'Relatório']];
  if (!abas.some((a) => a[0] === ABA)) ABA = 'painel';
  m.innerHTML = '<div class="seg" role="tablist">' + abas.map(([k, n]) => `<button type="button" role="tab" aria-selected="${k === ABA}" class="${k === ABA ? 'on' : ''}" data-aba="${k}">${n}</button>`).join('') + '</div><div id="pg"></div><p class="fontes">Os números vêm de prints e leituras feitas pela equipe. O app não publica nada nas redes.</p>';
  m.querySelectorAll('[data-aba]').forEach((b) => b.onclick = () => { ABA = b.dataset.aba; history.replaceState(history.state, '', '#' + ABA); render(); scrollTo(0, 0); });
  ({ painel, cal, ideias, acervo, rel })[ABA]();
  resumo();
}

function painel() {
  const pg = $('pg'); let h = '';
  const hj = hojeISO(), sem = somaDias(hj, 7), L = todosPosts();
  const dia = L.filter((p) => p.data === hj && p.status < 4), atr = L.filter((p) => p.data < hj && p.status < 4 && p.data >= somaDias(hj, -7));
  const prox = L.filter((p) => p.data > hj && p.data <= sem && p.status < 4);
  const aprovar = L.filter((p) => p.status === 2 && p.data >= somaDias(hj, -14));
  h += '<section><h2 class="tt">Esta semana</h2><div class="hmList">';
  const linha = (t, s, a) => `<a class="hmRow" href="#cal" data-ir="cal"><span class="hmRx"><span class="hmRt">${t}</span><span class="hmRs">${s}</span></span></a>`;
  h += linha('Para hoje', dia.length ? dia.slice(0, 3).map((p) => esc(p.titulo) + (p.show ? ' · ' + esc(p.show.titulo) : '')).join('<br>') + (dia.length > 3 ? '<br>e mais ' + (dia.length - 3) : '') : 'Nada pendente para hoje');
  if (atr.length) h += linha('Ficaram para trás', atr.slice(0, 3).map((p) => dm(p.data) + ' · ' + esc(p.titulo) + (p.show ? ' · ' + esc(p.show.titulo) : '')).join('<br>') + (atr.length > 3 ? '<br>e mais ' + (atr.length - 3) : ''));
  h += linha('Próximos 7 dias', prox.length ? prox.length + (prox.length === 1 ? ' post a fazer' : ' posts a fazer') : 'Nenhum post planejado');
  h += linha(NV() >= 2 ? 'Esperando aprovação' : 'Para você aprovar', aprovar.length ? '<b>' + aprovar.length + '</b> ' + (aprovar.length === 1 ? 'post editado' : 'posts editados') : 'Nenhum post esperando');
  h += '</div></section>';

  h += '<section><h2 class="tt">Números <small>' + (NV() >= 2 ? 'atualize com print ou à mão' : '') + '</small></h2><div class="redes">';
  Object.keys(REDES).forEach((r) => {
    const [nm, rot, cor] = REDES[r], u = ultimas(r), a = u[0];
    if (!a) { if (r === 'instagram' || r === 'facebook') h += `<div class="rd card vaz"><span class="nm"><i style="color:${cor};background:${cor}"></i>${nm}</span><span class="vl">sem leitura</span><span class="dt">${NV() >= 2 ? 'Mande um print do perfil' : 'Ainda não lido'}</span></div>`; return; }
    const ant = u.find((x) => x.lido_em < a.lido_em && (x.rotulo || '') === (a.rotulo || ''));
    let vr = '';
    if (ant) { const df = Number(a.valor) - Number(ant.valor); vr = `<span class="vr ${df < 0 ? 'neg' : ''}">${df >= 0 ? '+' : '−'}${curto(Math.abs(df))} desde ${dm(ant.lido_em)}</span>`; }
    h += `<div class="rd card"><span class="nm"><i style="color:${cor};background:${cor}"></i>${nm}</span><span class="vl">${curto(a.valor)}</span><span class="rt">${esc(a.rotulo || rot)}${a.detalhe ? ' · ' + esc(a.detalhe) : ''}</span>${vr}<span class="dt">lido em ${dm(a.lido_em)}</span></div>`;
  });
  h += '</div>';
  if (NV() >= 2) h += '<div class="acoes" style="margin-top:10px"><button class="btn" type="button" id="bPrint">📷 Ler um print</button><button class="btn sec" type="button" id="bMao">Digitar números</button><input type="file" id="fPrint" accept="image/*" multiple hidden></div>';
  h += '</section>';

  const sp = ultimas('spotify')[0], yt = ultimas('youtube')[0];
  const barras = (lst, rot) => { const mx = Math.max(...lst.map((x) => Number(x[1]) || 0), 1); return '<div class="barras">' + lst.map((x) => `<div class="br ${x[3] ? 'hi' : ''}"><div class="bt"><b>${esc(x[0])}</b><span>${curto(x[1])}${rot}</span></div>${x[2] ? '<div class="bm">' + esc(x[2]) + '</div>' : ''}<div class="bb"><i style="width:${Math.max(2, Math.round(100 * (Number(x[1]) || 0) / mx))}%"></i></div></div>`).join('') + '</div>'; };
  if (sp && sp.dados && Array.isArray(sp.dados.musicas) && sp.dados.musicas.length) h += `<section><h2 class="tt">Músicas que mais tocam <small>Spotify · ${dm(sp.lido_em)}</small></h2><div class="card bloco">${barras(sp.dados.musicas, ' plays')}</div><p class="sub" style="margin:8px 2px 0">As marcadas com luz são parcerias: rendem bem em corte para Reels.</p></section>`;
  if (sp && sp.dados && Array.isArray(sp.dados.cidades) && sp.dados.cidades.length) h += `<section><h2 class="tt">Onde mais ouvem <small>Spotify · ${dm(sp.lido_em)}</small></h2><div class="card bloco">${barras(sp.dados.cidades, '')}</div></section>`;
  if (yt && yt.dados && Array.isArray(yt.dados.videos) && yt.dados.videos.length) h += `<section><h2 class="tt">Vídeos mais vistos <small>YouTube · ${dm(yt.lido_em)}</small></h2><div class="card bloco">${barras(yt.dados.videos, ' views')}</div></section>`;
  pg.innerHTML = h;
  pg.querySelectorAll('[data-ir]').forEach((a) => a.onclick = (e) => { e.preventDefault(); ABA = a.dataset.ir; history.replaceState(history.state, '', '#' + ABA); render(); scrollTo(0, 0); });
  if ($('bPrint')) { $('bPrint').onclick = () => $('fPrint').click(); $('fPrint').onchange = lerPrint; $('bMao').onclick = () => folhaLeituras([], ''); }
}

function stBotao(p) {
  const s = p.status, cor = CST[s], dados = p.id ? `data-id="${p.id}"` : `data-sh="${esc(p.show_id)}" data-tp="${esc(p.tipo)}"`;
  if (NV() >= 2) return `<button type="button" class="stB" ${dados} data-st="${s}" aria-label="Status: ${NST[s]}. Mudar"><i style="color:${cor};background:${cor}"></i>${NST[s]}</button>`;
  if (s === 2) return `<button type="button" class="stB apr" ${dados} data-ap="3">✓ Aprovar</button>`;
  if (s === 3) return `<button type="button" class="stB" ${dados} data-ap="2" aria-label="Aprovado. Desfazer aprovação"><i style="color:${cor};background:${cor}"></i>Aprovado ↺</button>`;
  return `<span class="stB ro"><i style="color:${cor};background:${cor}"></i>${NST[s]}</span>`;
}
function linhaPost(p, comShow) {
  const n = diasAte(p.data), atr = n < 0 && p.status < 4;
  const dd = n >= -1 && n <= 1 ? quando(p.data) : DSEM[new Date(p.data + 'T12:00').getDay()];
  return `<div class="po ${n === 0 ? 'hoje' : ''}"><span class="dd"><b>${p.data.slice(8, 10)}</b>${esc(dd)}</span><span class="tx${!p.tipo && NV() >= 2 ? ' tap' : ''}"${!p.tipo && NV() >= 2 ? ` role="button" tabindex="0" data-edp="${p.id}" title="Editar post: ${esc(p.titulo)}"` : ''}><b>${esc(p.titulo)}</b><span>${atr ? '<em>Atrasado · </em>' : ''}${esc(p.rede || '')}${comShow && p.show ? ' · ' + esc(p.show.titulo) : ''}${p.descricao ? ' · ' + esc(p.descricao) : ''}</span></span>${stBotao(p)}</div>`;
}
function cal() {
  const pg = $('pg'), hj = hojeISO(), fim = fimFiltro();
  let h = '<div class="filt" role="group" aria-label="Período">' + [['7', '7 dias'], ['virada', 'Até a virada'], ['tudo', 'Tudo']].map(([k, n]) => `<button type="button" class="${FILT === k ? 'on' : ''}" data-f="${k}" aria-pressed="${FILT === k}">${n}</button>`).join('') + `<button type="button" class="${FECH ? 'on' : ''}" id="bFech" aria-pressed="${FECH}">Mostrar fechados</button></div>`;
  if (NV() >= 2) h += '<div class="acoes" style="margin-bottom:12px"><button class="btn" type="button" id="bAvulso">+ Post avulso</button></div>';
  const shows = D.shows.filter((s) => s.data <= fim && somaDias(s.data, 2) >= somaDias(hj, -1) && (FECH || ehPublico(s)));
  if (!shows.length) h += '<div class="bz-vazio">Nenhum show neste período.</div>';
  shows.forEach((s) => {
    const pub = ehPublico(s), dt = new Date(s.data + 'T12:00');
    h += `<section class="card sh ${pub ? '' : 'fech'}"><div class="shH"><span class="sr">${BZD.dataLer(s.data)}, </span><span class="fita ${s.data < hj ? 'passou' : ''}" aria-hidden="true"><b>${s.data.slice(8, 10)}</b><i>${DSEM[dt.getDay()]}</i></span><span class="tx"><b>${esc(s.titulo)}</b><span>${esc(s.local || '')}${s.status ? ' · ' + esc(s.status) : ''}</span></span>` +
      (NV() >= 2 ? `<button type="button" class="pub" data-pub="${esc(s.id)}" data-v="${pub ? 0 : 1}" aria-label="${pub ? 'Show público. Marcar como fechado' : 'Show fechado. Marcar como público'}">${pub ? '🌐 Público' : '🔒 Fechado'}</button>` : `<span class="pubTx">${pub ? 'Público' : 'Fechado'}</span>`) + '</div>';
    if (pub) h += postsDoShow(s).filter((p) => FILT === 'tudo' || p.data <= fim).map((p) => linhaPost(p, false)).join('');
    else h += '<div class="po"><span class="tx"><span>Show fechado (evento privado): sem posts. ' + (NV() >= 2 ? 'Toque em Fechado se ele puder ir para as redes.' : '') + '</span></span></div>';
    h += '</section>';
  });
  const av = D.posts.filter((p) => !p.tipo && p.data <= fim && p.data >= somaDias(hj, -7)).map((p) => ({ ...p, status: Number(p.status) }));
  if (av.length) h += '<section><h2 class="tt">Posts avulsos</h2><div class="card">' + av.map((p) => linhaPost(p, false)).join('') + '</div></section>';
  h += '<div class="leg">' + NST.map((n, i) => `<span><i style="background:${CST[i]}"></i>${n}</span>`).join('') + '</div>';
  if (NV() < 2) h += '<p class="sub" style="margin-top:8px">Quando o videomaker deixa um post como Editado, aparece aqui o botão Aprovar.</p>';
  pg.innerHTML = h;
  pg.querySelectorAll('[data-f]').forEach((b) => b.onclick = () => { FILT = b.dataset.f; cal(); });
  $('bFech').onclick = () => { FECH = !FECH; cal(); };
  if ($('bAvulso')) $('bAvulso').onclick = () => folhaPost({});
  pg.querySelectorAll('[data-pub]').forEach((b) => b.onclick = () => mudaPublico(b.dataset.pub, b.dataset.v === '1', b));
  pg.querySelectorAll('.stB[data-st]').forEach((b) => b.onclick = () => folhaStatus(b));
  pg.querySelectorAll('.stB[data-ap]').forEach((b) => b.onclick = () => mudaStatus(b, Number(b.dataset.ap)));
  pg.querySelectorAll('[data-edp]').forEach((b) => b.onclick = () => folhaPost(D.posts.find((p) => String(p.id) === b.dataset.edp) || {}));
}
function achaPost(b) { const L = todosPosts(); return b.dataset.id ? L.find((p) => String(p.id) === b.dataset.id) : L.find((p) => p.show_id === b.dataset.sh && p.tipo === b.dataset.tp); }
async function mudaStatus(b, st) {
  const p = achaPost(b); if (!p) return;
  b.disabled = true;
  try {
    const j = await api('midia_status', p.id ? { id: p.id, status: st } : { show_id: p.show_id, tipo: p.tipo, data: p.data, titulo: p.titulo, descricao: p.rede, status: st });
    const i = D.posts.findIndex((x) => x.id === j.post.id); if (i >= 0) D.posts[i] = j.post; else D.posts.push(j.post);
    guarda(); fechaFolha(); cal();
    if (st === 3 && window.bzFita) { const nb = document.querySelector(`.stB[data-id="${j.post.id}"]`); if (nb) window.bzFita(nb, 'cola'); }
  } catch (e) { b.disabled = false; alert(e instanceof TypeError ? 'Sem sinal agora. Tente de novo em instantes.' : e.message); }
}
function folhaStatus(b) {
  const p = achaPost(b); if (!p) return;
  abreFolha('Status do post', `<p class="nota" style="margin:0 0 10px">${esc(p.titulo)}${p.show ? ' · ' + esc(p.show.titulo) : ''} · ${quando(p.data)}</p><div class="stL">` + NST.map((n, i) => `<button type="button" data-s="${i}" class="${i === p.status ? 'on' : ''}"><i style="color:${CST[i]};background:${CST[i]}"></i>${n}</button>`).join('') + '</div>');
  $('shC').querySelectorAll('[data-s]').forEach((x) => x.onclick = () => { if (Number(x.dataset.s) === p.status) return fechaFolha(); mudaStatus(b, Number(x.dataset.s)); });
}
async function mudaPublico(id, v, b) {
  if (!v && !confirm('Marcar este show como fechado? Os posts dele saem do calendário.')) return;
  b.disabled = true;
  try { await api('midia_publico', { show_id: id, publico: v }); D.publico = D.publico || {}; D.publico[id] = v; guarda(); cal(); }
  catch (e) { b.disabled = false; alert(e.message); }
}
function folhaPost(p, ideia) {
  const op = D.shows.map((s) => `<option value="${esc(s.id)}"${String(p.show_id || '') === String(s.id) ? ' selected' : ''}>${dm(s.data)} · ${esc(s.titulo)}</option>`).join('');
  abreFolha(p.id ? 'Editar post' : 'Novo post', `<label for="pT">O que postar</label><input id="pT" maxlength="120" value="${esc(p.titulo || (ideia && ideia.titulo) || '')}" placeholder="Ex.: Bastidores da passagem de som">
<label for="pD">Dia</label><input id="pD" type="date" value="${esc(p.data || somaDias(hojeISO(), 1))}">
<label for="pR">Onde</label><input id="pR" maxlength="40" value="${esc(p.rede || '')}" placeholder="Ex.: Reels e TikTok">
<label for="pS">Ligado a um show (opcional)</label><select id="pS"><option value="">Nenhum</option>${op}</select>
<label for="pX">Detalhes (opcional)</label><textarea id="pX" maxlength="600">${esc(p.descricao || (ideia && ideia.texto) || '')}</textarea>
<div class="acoes"><button class="btn" type="button" id="pOk">Salvar</button>${p.id ? '<button class="btn sec del" type="button" id="pDel">Apagar post</button>' : ''}<button class="btn sec" type="button" id="pX0">Cancelar</button></div>`);
  $('pX0').onclick = fechaFolha;
  $('pOk').onclick = async () => {
    let post = { id: p.id, titulo: $('pT').value, data: $('pD').value, rede: $('pR').value, show_id: $('pS').value, descricao: $('pX').value, ideia_id: ideia ? ideia.id : undefined };
    $('pOk').disabled = true;
    post = await iaMidia(post, p, { titulo: 'Título do post', rede: 'Onde', descricao: 'Detalhes' }); if (!post) { $('pOk').disabled = false; return; }
    try { const j = await api('midia_post_salvar', { post }); const i = D.posts.findIndex((x) => x.id === j.post.id); if (i >= 0) D.posts[i] = j.post; else D.posts.push(j.post); if (ideia) ideia.status = 'calendario'; guarda(); fechaFolha(); render(); }
    catch (e) { $('pOk').disabled = false; alert(e.message); }
  };
  if ($('pDel')) $('pDel').onclick = async () => {
    if (!confirm('Apagar este post? Ele fica 30 dias na lixeira.')) return;
    try { await api('midia_post_excluir', { id: p.id }); D.posts = D.posts.filter((x) => x.id !== p.id); D.ideias.forEach((i) => { if (i.id === p.ideia_id && i.status === 'calendario') i.status = 'nova'; }); guarda(); fechaFolha(); render(); }
    catch (e) { alert(e.message); }
  };
}

function ideias() {
  const pg = $('pg'); let h = '';
  if (NV() >= 2) h += '<div class="acoes" style="margin-bottom:12px"><button class="btn" type="button" id="bIA">✨ Sugerir com a IA</button><button class="btn sec" type="button" id="bNova">+ Nova ideia</button></div>';
  const grupo = (tit, l) => l.length ? `<section><h2 class="tt">${tit} <small>${l.length}</small></h2><div class="card">` + l.map((i) => `<div class="id ${i.status === 'descartada' ? 'desc' : ''}"><div${NV() >= 2 ? ` class="tap" role="button" tabindex="0" data-edi="${i.id}" title="Editar ideia: ${esc(i.titulo)}"` : ''}><b>${esc(i.titulo)}${i.status === 'calendario' ? '<span class="tag">no calendário</span>' : ''}</b>${i.texto ? '<p>' + esc(i.texto) + '</p>' : ''}</div><div class="bs">${i.base ? 'Base: ' + esc(i.base) + ' · ' : ''}${esc(i.criado_por || '')}</div>` +
    (NV() >= 2 ? '<div class="acoes">' + (i.status === 'nova' ? `<button class="mini" type="button" data-cal="${i.id}">Mandar para o calendário</button><button class="mini" type="button" data-des="${i.id}">Descartar</button>` : i.status === 'descartada' ? `<button class="mini" type="button" data-vol="${i.id}">Voltar para novas</button>` : '') + `<button class="mini x" type="button" data-exi="${i.id}" aria-label="Apagar ideia">Apagar</button></div>` : '') + '</div>').join('') + '</div></section>' : '';
  const L = D.ideias || [];
  h += grupo('Novas', L.filter((i) => i.status === 'nova')) + grupo('No calendário', L.filter((i) => i.status === 'calendario')) + grupo('Descartadas', L.filter((i) => i.status === 'descartada'));
  if (!L.length) h += '<div class="bz-vazio">Nenhuma ideia ainda.</div>';
  pg.innerHTML = h;
  const acha = (id) => L.find((i) => String(i.id) === String(id));
  if ($('bNova')) $('bNova').onclick = () => folhaIdeia({});
  if ($('bIA')) $('bIA').onclick = async () => {
    const b = $('bIA'); b.disabled = true; b.textContent = 'Pensando…';
    try { const j = await api('midia_ideias_ia'); D.ideias = (j.ideias || []).concat(D.ideias); guarda(); ideias(); alert(j.ideias.length + ' ideias novas no topo. Confira antes de usar.'); }
    catch (e) { b.disabled = false; b.textContent = '✨ Sugerir com a IA'; alert(e.message); }
  };
  pg.querySelectorAll('[data-cal]').forEach((b) => b.onclick = () => folhaPost({}, acha(b.dataset.cal)));
  pg.querySelectorAll('[data-des]').forEach((b) => b.onclick = () => salvaIdeia({ id: acha(b.dataset.des).id, status: 'descartada' }));
  pg.querySelectorAll('[data-vol]').forEach((b) => b.onclick = () => salvaIdeia({ id: acha(b.dataset.vol).id, status: 'nova' }));
  pg.querySelectorAll('[data-edi]').forEach((b) => b.onclick = () => folhaIdeia(acha(b.dataset.edi)));
  pg.querySelectorAll('[data-exi]').forEach((b) => b.onclick = async () => {
    if (!confirm('Apagar esta ideia? Ela fica 30 dias na lixeira.')) return;
    try { await api('midia_ideia_excluir', { id: b.dataset.exi }); D.ideias = L.filter((i) => String(i.id) !== b.dataset.exi); guarda(); ideias(); } catch (e) { alert(e.message); }
  });
}
/* A IA confere o que foi escrito (título, legenda, detalhes) antes de salvar; manda só o que mudou */
async function iaMidia(obj, ant, rot) {
  if (!window.bzIA) return obj; const C = {};
  for (const k of Object.keys(rot)) if (String(obj[k] || '').trim() && String(obj[k] || '').trim() !== String((ant || {})[k] || '').trim()) C[k] = String(obj[k]).trim();
  if (!Object.keys(C).length) return obj;
  const r = await bzIA({ tipo: 'midia', campos: C, rotulos: rot }); if (!r) return null;
  const o = { ...obj }; for (const k of Object.keys(C)) if (r.campos[k] != null && String(r.campos[k]).trim()) o[k] = String(r.campos[k]).trim(); return o;
}
async function salvaIdeia(ideia) {
  try { const j = await api('midia_ideia_salvar', { ideia }); const i = D.ideias.findIndex((x) => x.id === j.ideia.id); if (i >= 0) D.ideias[i] = j.ideia; else D.ideias.unshift(j.ideia); guarda(); fechaFolha(); ideias(); }
  catch (e) { alert(e.message); }
}
function folhaIdeia(i) {
  abreFolha(i.id ? 'Editar ideia' : 'Nova ideia', `<label for="iT">Ideia</label><input id="iT" maxlength="120" value="${esc(i.titulo || '')}" placeholder="Ex.: Corte de Erro Calculado ao vivo">
<label for="iX">Como seria</label><textarea id="iX" maxlength="800">${esc(i.texto || '')}</textarea>
<label for="iB">De onde veio (opcional)</label><input id="iB" maxlength="200" value="${esc(i.base || '')}" placeholder="Ex.: YouTube, 10 mi de views">
<div class="acoes"><button class="btn" type="button" id="iOk">Salvar</button><button class="btn sec" type="button" id="iX0">Cancelar</button></div>`);
  $('iX0').onclick = fechaFolha;
  $('iOk').onclick = async () => { if (!$('iT').value.trim()) return alert('Coloque o título da ideia'); $('iOk').disabled = true; const o = await iaMidia({ id: i.id, titulo: $('iT').value, texto: $('iX').value, base: $('iB').value }, i, { titulo: 'Título da ideia', texto: 'Ideia' }); $('iOk').disabled = false; if (o) salvaIdeia(o); };
}

function acervo() {
  const pg = $('pg');
  let h = `<input class="busca" id="aBu" type="search" placeholder="Buscar vídeo, show, parceria…" value="${esc(BUSCA)}" aria-label="Buscar no acervo">`;
  if (NV() >= 2) h += '<div class="acoes" style="margin-bottom:12px"><button class="btn" type="button" id="bVid">+ Guardar vídeo</button></div>';
  h += '<div class="grade" id="aGr"></div>';
  pg.innerHTML = h;
  const desenha = () => {
    const q = BUSCA.trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    const L = (D.acervo || []).filter((a) => !q || [a.titulo, a.tipo, a.detalhe, a.quem, (D.shows.find((s) => String(s.id) === String(a.show_id)) || {}).titulo].join(' ').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').includes(q));
    $('aGr').innerHTML = L.length ? L.map((a, k) => `<button type="button" class="cap card" data-a="${a.id}" style="--cor:${CORES[(a.id || k) % CORES.length]}"><span class="im"><span>${esc(a.titulo)}</span>${a.tipo ? '<small>' + esc(a.tipo) + '</small>' : ''}</span><span class="ds">${esc([a.detalhe, a.quem ? 'por ' + a.quem : '', a.data ? dm(a.data) : ''].filter(Boolean).join(' · ')) || '&nbsp;'}${a.link ? ' · <b style="color:var(--destL)">abrir ↗</b>' : ''}</span></button>`).join('') : '<div class="bz-vazio" style="grid-column:1/-1">Nada encontrado.</div>';
    $('aGr').querySelectorAll('[data-a]').forEach((b) => b.onclick = () => folhaVideo(D.acervo.find((a) => String(a.id) === b.dataset.a)));
  };
  $('aBu').oninput = (e) => { BUSCA = e.target.value; desenha(); };
  if ($('bVid')) $('bVid').onclick = () => folhaVideo({}, true);
  desenha();
}
function folhaVideo(a, novo) {
  const sh = D.shows.find((s) => String(s.id) === String(a.show_id));
  if (NV() < 2 || (!novo && !a.id)) {
    abreFolha(a.titulo, `<p class="nota" style="margin:0">${esc([a.tipo, a.detalhe, a.quem ? 'por ' + a.quem : '', a.data ? dm(a.data) : '', sh ? sh.titulo : ''].filter(Boolean).join(' · '))}</p><div class="acoes">${a.link ? `<a class="btn" href="${esc(a.link)}" target="_blank" rel="noopener" style="display:grid;place-items:center;text-decoration:none">Abrir vídeo ↗</a>` : ''}<button class="btn sec" type="button" id="vX0">Fechar</button></div>`);
    $('vX0').onclick = fechaFolha; return;
  }
  const op = D.shows.map((s) => `<option value="${esc(s.id)}"${String(a.show_id || '') === String(s.id) ? ' selected' : ''}>${dm(s.data)} · ${esc(s.titulo)}</option>`).join('');
  abreFolha(a.id ? 'Editar vídeo' : 'Guardar vídeo', `<label for="vT">Nome</label><input id="vT" maxlength="120" value="${esc(a.titulo || '')}" placeholder="Ex.: Reel Arena BRB">
<label for="vY">Tipo</label><select id="vY">${['Reel', 'Ao vivo', 'Clipe', 'DVD', 'Bastidores', 'Story', 'Álbum', 'Outro'].map((t) => `<option${a.tipo === t ? ' selected' : ''}>${t}</option>`).join('')}</select>
<label for="vL">Link (Drive, YouTube…)</label><input id="vL" type="url" inputmode="url" maxlength="500" value="${esc(a.link || '')}" placeholder="https://">
<label for="vQ">Quem filmou</label><input id="vQ" maxlength="80" value="${esc(a.quem || (novo ? D.nome : '') || '')}">
<label for="vS">Show (opcional)</label><select id="vS"><option value="">Nenhum</option>${op}</select>
<label for="vD">Data (opcional)</label><input id="vD" type="date" value="${esc(a.data || '')}">
<label for="vX">Detalhe (opcional)</label><input id="vX" maxlength="200" value="${esc(a.detalhe || '')}" placeholder="Ex.: com Ivete · 2,1 mi">
<div class="acoes"><button class="btn" type="button" id="vOk">Salvar</button>${a.link ? `<a class="btn sec" href="${esc(a.link)}" target="_blank" rel="noopener" style="display:grid;place-items:center;text-decoration:none">Abrir ↗</a>` : ''}${a.id ? '<button class="btn sec del" type="button" id="vDel">Apagar</button>' : ''}<button class="btn sec" type="button" id="vX0">Cancelar</button></div>`);
  $('vX0').onclick = fechaFolha;
  $('vOk').onclick = async () => {
    let item = { id: a.id, titulo: $('vT').value, tipo: $('vY').value, link: $('vL').value.trim(), quem: $('vQ').value, show_id: $('vS').value, data: $('vD').value, detalhe: $('vX').value };
    if (!item.titulo.trim()) return alert('Coloque o nome do vídeo');
    $('vOk').disabled = true;
    item = await iaMidia(item, a, { titulo: 'Nome do vídeo', detalhe: 'Detalhe' }); if (!item) { $('vOk').disabled = false; return; }
    try { const j = await api('midia_acervo_salvar', { item }); const i = D.acervo.findIndex((x) => x.id === j.item.id); if (i >= 0) D.acervo[i] = j.item; else D.acervo.unshift(j.item); guarda(); fechaFolha(); acervo(); }
    catch (e) { $('vOk').disabled = false; alert(e.message); }
  };
  if ($('vDel')) $('vDel').onclick = async () => {
    if (!confirm('Apagar este vídeo do acervo? Ele fica 30 dias na lixeira.')) return;
    try { await api('midia_acervo_excluir', { id: a.id }); D.acervo = D.acervo.filter((x) => x.id !== a.id); guarda(); fechaFolha(); acervo(); } catch (e) { alert(e.message); }
  };
}

function textoRel() {
  const hj = hojeISO(), sem = somaDias(hj, 7), L = todosPosts();
  const ln = [`*Benzadeus · mídia social* (${dm(hj)})`, ''];
  ln.push('*Números*');
  Object.keys(REDES).forEach((r) => { const u = ultimas(r), a = u[0]; if (!a) return; const ant = u.find((x) => x.lido_em < a.lido_em && (x.rotulo || '') === (a.rotulo || '')); const df = ant ? Number(a.valor) - Number(ant.valor) : null; ln.push(`• ${REDES[r][0]}: ${curto(a.valor)} ${a.rotulo || REDES[r][1]}${df != null ? ` (${df >= 0 ? '+' : '−'}${curto(Math.abs(df))} desde ${dm(ant.lido_em)})` : ''} · lido em ${dm(a.lido_em)}`); });
  const feitos = L.filter((p) => p.status === 4 && p.data >= somaDias(hj, -7) && p.data <= hj);
  ln.push('', `*Publicados nos últimos 7 dias:* ${feitos.length}`); feitos.forEach((p) => ln.push(`• ${dm(p.data)} ${p.titulo}${p.show ? ' · ' + p.show.titulo : ''}`));
  const atr = L.filter((p) => p.status < 4 && p.data < hj && p.data >= somaDias(hj, -7));
  if (atr.length) { ln.push('', `*Ficaram para trás:* ${atr.length}`); atr.forEach((p) => ln.push(`• ${dm(p.data)} ${p.titulo}${p.show ? ' · ' + p.show.titulo : ''} (${NST[p.status]})`)); }
  const prox = L.filter((p) => p.data >= hj && p.data <= sem);
  ln.push('', `*Próximos 7 dias:* ${prox.length}`); prox.forEach((p) => ln.push(`• ${dm(p.data)} ${p.titulo}${p.show ? ' · ' + p.show.titulo : ''} (${NST[p.status]})`));
  const ap = L.filter((p) => p.status === 2 && p.data >= somaDias(hj, -14)); if (ap.length) ln.push('', `*Esperando aprovação dos capas:* ${ap.length}`);
  const nov = (D.ideias || []).filter((i) => i.status === 'nova'); if (nov.length) ln.push('', `*Ideias na fila:* ${nov.length}`, ...nov.slice(0, 3).map((i) => '• ' + i.titulo));
  return ln.join('\n');
}
function rel() {
  const t = textoRel();
  $('pg').innerHTML = `<section><h2 class="tt">Relatório da semana</h2><p class="sub">Pronto para mandar no grupo. Os números são das últimas leituras.</p><div class="card rel" id="rTx">${esc(t)}</div><div class="acoes" style="margin-top:10px"><button class="btn" type="button" id="rCp">Copiar texto</button><a class="btn sec" id="rWa" href="https://wa.me/?text=${encodeURIComponent(t)}" target="_blank" rel="noopener" style="display:grid;place-items:center;text-decoration:none">Abrir no WhatsApp</a></div></section>`;
  $('rCp').onclick = async () => { try { await navigator.clipboard.writeText(t); alert('Texto copiado. É só colar no WhatsApp.'); } catch (e) { const r = document.createRange(); r.selectNodeContents($('rTx')); getSelection().removeAllRanges(); getSelection().addRange(r); alert('Texto selecionado: toque em Copiar.'); } };
}

/* ---------- números: print (lido pela IA, conferido antes de salvar) ou à mão ---------- */
const lerB64 = (f) => new Promise((ok, ko) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.onerror = ko; r.readAsDataURL(f); });
async function encolhe(f) {
  try { const bmp = await createImageBitmap(f); const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height)); const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k); c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height); const b = await new Promise((r) => c.toBlob(r, 'image/jpeg', .85)); return { mime: 'image/jpeg', b64: await lerB64(b) }; }
  catch (e) { return { mime: f.type || 'image/png', b64: await lerB64(f) }; }
}
async function lerPrint(e) {
  const fs = [...e.target.files].slice(0, 3); e.target.value = ''; if (!fs.length) return;
  const b = $('bPrint'); b.disabled = true; b.textContent = 'Lendo o print…';
  try { const imagens = await Promise.all(fs.map(encolhe)); const j = await api('midia_print', { imagens }); folhaLeituras(j.leituras || [], j.obs || '', 'print'); }
  catch (x) { alert(x.message); }
  finally { b.disabled = false; b.textContent = '📷 Ler um print'; }
}
function folhaLeituras(L, obs, fonte) {
  if (!L.length) L = [{ rede: 'instagram', valor: '', rotulo: 'seguidores' }];
  const linha = (l) => `<div class="lei"><div><label>Rede</label><select data-k="rede">${Object.keys(REDES).map((r) => `<option value="${r}"${l.rede === r ? ' selected' : ''}>${REDES[r][0]}</option>`).join('')}</select></div><div><label>Número</label><input data-k="valor" inputmode="numeric" value="${esc(l.valor)}" placeholder="Ex.: 74700"></div><div><label>O que é</label><input data-k="rotulo" value="${esc(l.rotulo || '')}" placeholder="seguidores"></div><div><label>Detalhe</label><input data-k="detalhe" value="${esc(l.detalhe || '')}" placeholder="opcional"></div></div>`;
  abreFolha(fonte === 'print' ? 'Confira o que li no print' : 'Digitar números', (fonte === 'print' ? '<p class="nota" style="margin:0 0 6px">Confira cada número com o print antes de salvar. Corrija o que estiver errado.</p>' : '') + (obs ? '<p class="nota">' + esc(obs) + '</p>' : '') + `<div id="lL">${L.map(linha).join('')}</div><label for="lD">Lido em</label><input id="lD" type="date" value="${hojeISO()}"><div class="acoes"><button class="btn sec" type="button" id="lMais">+ Outra rede</button><button class="btn" type="button" id="lOk">Salvar números</button><button class="btn sec" type="button" id="lX0">Cancelar</button></div>`);
  $('lX0').onclick = fechaFolha;
  $('lMais').onclick = () => $('lL').insertAdjacentHTML('beforeend', linha({ rede: 'instagram', valor: '', rotulo: 'seguidores' }));
  $('lOk').onclick = async () => {
    const leituras = [...$('lL').querySelectorAll('.lei')].map((d) => { const o = { lido_em: $('lD').value, fonte: fonte === 'print' ? 'print' : 'à mão' }; d.querySelectorAll('[data-k]').forEach((x) => o[x.dataset.k] = x.value.trim()); o.valor = Number(String(o.valor).replace(/\./g, '').replace(',', '.')); return o; }).filter((o) => Number.isFinite(o.valor) && o.valor > 0);
    if (!leituras.length) return alert('Coloque pelo menos um número');
    $('lOk').disabled = true;
    try { const j = await api('midia_leitura_salvar', { leituras }); D.leituras = (j.leituras || []).concat(D.leituras); guarda(); fechaFolha(); render(); }
    catch (x) { $('lOk').disabled = false; alert(x.message); }
  };
}

/* ---------- folha por cima ---------- */
let antes = null;
function abreFolha(t, html) { antes = document.activeElement; $('shT').textContent = t; $('shC').innerHTML = html; $('sh').hidden = false; document.body.style.overflow = 'hidden'; const f = $('shC').querySelector('input,select,textarea,button'); if (f) setTimeout(() => f.focus(), 50); }
function fechaFolha() { $('sh').hidden = true; document.body.style.overflow = ''; if (antes && antes.focus && document.contains(antes)) antes.focus(); }
$('sh').addEventListener('click', (e) => { if (e.target === $('sh')) fechaFolha(); });
addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('sh').hidden) fechaFolha(); });

/* resumo para a linha "Mídia social" do Início e do Mais */
function resumo() {
  if (!D) return; const hj = hojeISO(), L = todosPosts();
  try { localStorage.setItem('bzd_ini_midia', JSON.stringify({ hoje: L.filter((p) => p.data === hj && p.status < 4).length, semana: L.filter((p) => p.data >= hj && p.data <= somaDias(hj, 7) && p.status < 4).length, aprovar: L.filter((p) => p.status === 2 && p.data >= somaDias(hj, -14)).length, nivel: NV(), em: hj })); } catch (e) {}
}

/* menu de baixo igual ao das outras telas */
(function () {
  let pm = {}, eu = {}; try { pm = JSON.parse(localStorage.getItem('bzd_perm') || 'null') || {}; eu = JSON.parse(localStorage.getItem('bzd_eu') || 'null') || {}; } catch (e) {}
  const P0 = { agenda: 2, lancar: 1, contatos: 1, checklist: 2, rider: 1, acoes: 1, mais: 0, equipe: 0, midia: 0 };
  const ok = (k) => eu.papel === 'admin' || ((pm[k] ?? P0[k]) || 0) >= 1;
  document.querySelectorAll('#appNav a[data-k]').forEach((a) => { const k = a.dataset.k; if (k === 'inicio' || k === 'mais') return; a.style.display = ok(k) ? '' : 'none'; });
})();
carregar();
