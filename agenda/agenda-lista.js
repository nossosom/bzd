// Agenda: carregar e desenhar a lista de shows; casa repetida
// Parte da tela agenda.html (etapa 6: telas em módulos). Script comum: as partes dividem as mesmas variáveis globais
// e são carregadas na ordem em que aparecem na página.
async function carregar(q){const ant=ls('bzd_cache');try{const j=await api('shows',{todos:true}),n=j.shows;comSinal();if(Array.isArray(j.voos)){const vs=JSON.stringify(j.voos);if(vs!==ls('bzd_voos')){ls('bzd_voos',vs);dispatchEvent(new Event('bzvoos'))}}if(Array.isArray(j.fichas)){const fs=JSON.stringify(j.fichas);if(fs!==ls('bzd_fichas')){ls('bzd_fichas',fs);dispatchEvent(new Event('bzfichas'))}}if(Array.isArray(j.eqNomes)){ALEQ=j.eqNomes;ls('bzd_eqn',JSON.stringify(ALEQ))}const ckS=JSON.stringify(j.ck||null),ckMud=ckS!==ls('bzd_ck');if(ckMud){CK=j.ck||null;ls('bzd_ck',ckS)}const nv=JSON.stringify(n);if(q&&nv===ant&&!ckMud)return false;ls('bzd_cache',nv);SHOWS=n}catch(e){semSinal(e);if(q&&ant)return false;SHOWS=JSON.parse(ant||'[]')}render();return true}
/* horário no padrão do app: 21h, 21h30 */
function hF(v){v=String(v||'').trim();const m=v.match(/^(\d{1,2})(?:[:hH](\d{2})?)?(?:hs?|hrs?)?$/i);if(!m)return v;const h=+m[1],mi=m[2]&&m[2]!=='00'?m[2]:'';return h+'h'+mi}
const HRX='\\d{1,2}(?:[:hH]\\d{0,2})';
function horasDoTitulo(t){const m=String(t||'').match(new RegExp('('+HRX+')(?:\\s*(?:[–—-]|às|a)\\s*('+HRX+'|\\d{1,2}))?(?![\\d/])'));return m?{ini:m[1],fim:m[2]||''}:null}
function limpaTitulo(t0){const o=String(t0||'');let t=o;t=t.replace(new RegExp('\\s*\\([^)]*'+HRX+'[^)]*\\)','g'),'');t=t.replace(new RegExp('\\s*[,·|–—-]?\\s*'+HRX+'(?:\\s*(?:[–—-]|às|a)\\s*(?:'+HRX+'|\\d{1,2}))?(?![\\d/])','g'),'');return t.replace(/\s{2,}/g,' ').replace(/[\s,·|–—-]+$/,'').trim()||o}
function normTit(s){const h=horasDoTitulo(s.titulo);if(!h)return false;if(!s.inicio){s.inicio=h.ini;if(!s.fim)s.fim=h.fim}s.titulo=limpaTitulo(s.titulo);return true}
function ordKey(s){const m=String(s.inicio||'').match(/(\d{1,2})[:hH](\d{2})?/);return (s.data||'')+' '+(m?String(+m[1]<6?+m[1]+24:+m[1]).padStart(2,'0')+':'+(m[2]||'00'):'99:99')+' '+(s.titulo||'')}
function render(){SHOWS.forEach(normTit);SHOWS.sort((a,b)=>ordKey(a).localeCompare(ordKey(b)));const hoje=new Date(Date.now()-3*36e5).toISOString().slice(0,10);let h='',m='',hp='',mp='';const PAS=SHOWS.filter(s=>s.data<hoje);
  const QTD=l=>{const n=l.filter(s=>String(s.status||'').toUpperCase()==='CONFIRMADO').length;return n===1?'1 show confirmado':n+' shows confirmados'};
  const mesDe=s=>{const d=new Date(s.data+'T12:00:00');return MES[d.getMonth()]+' '+d.getFullYear()};const mesAtual=mesDe({data:hoje});
  const GP=[];for(const s of PAS){const mm=mesDe(s);if(!GP.length||GP[GP.length-1].mm!==mm)GP.push({mm,l:[]});GP[GP.length-1].l.push(s)}
  for(const g of GP){const atual=g.mm===mesAtual;hp+=`<details class="mesP${atual?' atual':''}"><summary class="mes"><span>${atual?g.mm+' · já passaram':g.mm}</span><span class="mq">${QTD(g.l)}</span></summary>`;
    for(const s of g.l){const d=new Date(s.data+'T12:00:00');hp+=`<div class="card sh" style="opacity:.75" onclick="abrirShow('${esc(s.id)}')"><div class="row"><span class="dt" style="color:var(--tx2)">${DS[d.getDay()]} ${String(d.getDate()).padStart(2,'0')}</span><span class="tt">${esc(s.titulo)}${BZD.casaDifere(s)?`<small class="ttCasa">${esc(BZD.casaNome(s))}</small>`:''}</span><span class="ar" style="margin-left:auto">›</span></div><div class="sub">${esc(s.local)}</div></div>`}
    hp+=`</details>`}
  for(const s of SHOWS.filter(s=>s.data>=hoje)){const d=new Date(s.data+'T12:00:00');const mm=MES[d.getMonth()]+' '+d.getFullYear();if(mm!==m){m=mm;h+=`<div class="mes">${mm}${mm===mesAtual?`<span class="mq">${QTD(SHOWS.filter(x=>mesDe(x)===mm))} no mês</span>`:''}</div>`}
    h+=`<div class="card sh ${s.data===hoje?'hoje':''}" id="c-${esc(s.id)}" onclick="abrirShow('${esc(s.id)}')">
    <div class="row"><span class="dt">${DS[d.getDay()]} ${String(d.getDate()).padStart(2,'0')}</span><span class="tt">${esc(s.titulo)}${BZD.casaDifere(s)?`<small class="ttCasa">${esc(BZD.casaNome(s))}</small>`:''}</span><span class="chip ${esc(s.status)}" data-id="${esc(s.id)}">${esc(s.status||'A CONFIRMAR')}</span><span class="ar">›</span></div>
    <div class="sub">${[s.inicio&&s.fim?esc(hF(s.inicio))+'–'+esc(hF(s.fim)):s.inicio?esc(hF(s.inicio)):s.fim?'até '+esc(hF(s.fim)):'horário a definir',esc(s.local||'')].filter(Boolean).join(' · ')}</div>${alCard(s)}${eqAviso(s)}
    </div>`}
  $('t-agenda').innerHTML=(PAS.length?`<div id="agPas" style="padding-top:4px">${hp}</div>`:'')+`<div id="agHoje"></div><button class="btn sec" style="margin:6px 0 4px" onclick="aba('rota')">🗺️ Mapa e distâncias da agenda</button>`+(h||'<div class="sub bz-vazio">Nenhum show futuro. Toque em Lançar para colar a mensagem do contratante.</div>')+'<div style="height:70vh"></div>';
  if(!$('t-agenda').classList.contains('hide')&&!window._agPos){window._agPos=1;irHoje()}}
// ===== Casa repetida: herda informações do último show no mesmo local =====
const casaKey=s=>BZD.casaKey(s);/* casa de show: campo próprio (s.casa), não o nome do evento */
function ultimoNaCasa(s){const k=casaKey(s);if(!k||k.length<2)return null;return SHOWS.filter(x=>x.id!==s.id&&x.data<s.data&&casaKey(x)===k&&String(x.info||'').trim()).sort((a,b)=>a.data<b.data?1:-1)[0]||null}
const temEq=o=>Object.keys(o).length>0;const eqDe=s=>BZD_CAT.porNome(s&&s.equip);
function eqEf(s){const o=eqDe(s);if(temEq(o))return{o,de:null};const u=ultimoNaCasa(s);const ou=u?eqDe(u):{};return temEq(ou)?{o:ou,de:u}:{o,de:null}}
async function usarUltimo(id){const s={...SHOWS.find(x=>x.id===id)},u=ultimoNaCasa(s);if(!u)return;const o={...eqDe(u),...eqDe(s)};const nt=String(u.info||'').trim(),mt=String(s.info||'').trim();
  s.equip=BZD_CAT.porChave(o);s.info=(mt?mt+'\n\n':'')+(nt&&!mt.includes(nt)?'— Do último show aqui ('+rDt(u.data)+') —\n'+nt:'');
  try{await gravarEAbrir(id,s,undefined,true)}catch(e){alert(e.message)}}
function ultimoCard(s){const u=ultimoNaCasa(s);if(!u)return '';const nt=String(u.info||'').trim();const mt=String(s.info||'');if(nt&&mt.includes(nt.slice(0,80)))return '';
  return `<div class="sec">↺ Último show neste local · ${rDt(u.data)}/${u.data.slice(2,4)}</div><div class="card"><div class="sub" style="margin-bottom:6px">${esc(u.titulo)} (${esc(u.status||'')})</div>${nt?`<div class="txi">${esc(nt)}</div>`:''}<button class="mini" onclick="usarUltimo('${esc(s.id)}')">📥 Copiar para este show</button> <button class="mini" onclick="abrirShow('${esc(u.id)}')">Abrir</button></div>`}
/* na lista da agenda só o aviso curto; a conferência completa fica dentro do show (e na ficha da casa, por eqResumo) */
function eqAviso(s){const E=eqEf(s),o=E.o,mi=mesaInf(o['Mesa de som']);const marcou=EQN.some(n=>o[n]==='SIM'||o[n]==='NÃO')||mi.sn==='SIM'||mi.sn==='NÃO';
  if(!marcou)return /^(CONFIRMADO|ON)$/.test(s.status||'')?'<div class="eqs"><span class="no">falta conferir equipamento</span></div>':'';
  return E.de?`<div class="eqs"><span class="w">↺ equipamento do último show (${rDt(E.de.data)}): confira</span></div>`:''}
function eqResumo(s){const E=eqEf(s),o=E.o;const mi=mesaInf(o['Mesa de som']);const sim=EQN.filter(n=>o[n]==='SIM').length+(mi.sn==='SIM'&&!mi.mod?1:0),ms=mi.mod,nao=EQN.filter(n=>o[n]==='NÃO').length+(mi.sn==='NÃO'?1:0);
  if(!sim&&!ms&&!nao)return /^(CONFIRMADO|ON)$/.test(s.status||'')?'<div class="eqs"><span class="w">⚠ Equipamentos do contratante a marcar</span></div>':'';
  const gr=eqGrupos(o).map(([g,l])=>(g==='Bateria'||g==='Percussão')?g+': '+l.join(', '):l.join(' · '));if(mi.sn==='SIM'&&!ms)gr.unshift('Mesa de som');
  return `<div class="eqs">${E.de?`<span class="w">↺ do último show (${rDt(E.de.data)})</span>`:''}${ms?`<span class="ok">✓ Mesa: ${esc(ms)}</span>`:''}${gr.map(x=>`<span class="ok">✓ ${esc(x)}</span>`).join('')}</div>`}
function irHoje(){const a=$('agHoje'),hd=document.querySelector('header');if(!a)return;setTimeout(()=>scrollTo(0,Math.max(0,a.getBoundingClientRect().top+scrollY-(hd?hd.getBoundingClientRect().height:0)-2)),30)}
