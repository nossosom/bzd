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
function mesFechados(){try{return JSON.parse(ls('bzd_mes_fechado')||'[]')}catch(e){return []}}
document.addEventListener('toggle',e=>{const d=e.target;if(!d.matches||!d.matches('details.mesF'))return;const k=d.dataset.k,L=mesFechados().filter(x=>x!==k);if(!d.open)L.push(k);ls('bzd_mes_fechado',JSON.stringify(L))},true);
/* Agenda em linha do tempo (28/12/2026, escolha do Artur: "B, linha do tempo"). Cada mês abre e fecha (resumo ao lado);
   dentro, um dia por linha: número do dia, trilho com o ponto do status e os shows do dia. Viagens (2+ shows fora de
   Brasília com até 2 dias entre eles) ganham uma faixa amarela no trilho. Recesso, reunião e outros que não são show
   ficam numa linha só, sem selos, e dias seguidos com o mesmo nome viram um intervalo ("11 a 18 de fevereiro · 8 dias"). */
const NAOSHOW=/^(OUTROS|ENSAIO|GRAVAÇÃO|MEDIA DAY|RÁDIO\/TV|LANÇAMENTOS|LEMBRETES)$/;
const ehShow=s=>!NAOSHOW.test(String(s.status||'').toUpperCase());
const diaDe=d=>new Date(d+'T12:00:00'),entre=(a,b)=>Math.round((diaDe(b)-diaDe(a))/864e5);
function partes(s){const pt=String(s.titulo||'').split(/\s+[–-]\s+/),cid=pt.length>1?pt.pop():'';return{nome:pt.join(' – ')||s.titulo||'',cid}}
function cidadeDe(s){const c=partes(s).cid;return /\//.test(c)?c:((String(s.local||'').match(/[^,]*\/\s?[A-Z]{2}$/)||[''])[0].trim())}
/* dias seguidos de algo que não é show, com o mesmo nome, viram uma linha só */
function juntar(L){const o=[];for(const s of L){const u=o[o.length-1];
  if(u&&!ehShow(s)&&!ehShow(u.s)&&partes(u.s).nome===partes(s).nome&&entre(u.ate,s.data)===1){u.ate=s.data;continue}o.push({s,ate:s.data})}return o}
/* viagens: shows fora de Brasília, no máximo 2 dias entre um e outro, 2 ou mais seguidos */
function viagens(L){const V=new Map(),em=new Set(),fora=x=>ehShow(x.s)&&(c=>!!c&&!/bras[ií]lia/i.test(c))(cidadeDe(x.s));let t=[];
  const fecha=()=>{if(t.length>1){const c=[];t.forEach(x=>{const k=cidadeDe(x.s);if(!c.includes(k))c.push(k)});const a=diaDe(t[0].s.data),b=diaDe(t[t.length-1].s.data),f=d=>d.getDate()+' '+MES[d.getMonth()].slice(0,3).toLowerCase();
    V.set(t[0].s.data,{rota:c.join(' → '),quando:f(a)+' – '+f(b)});t.forEach(x=>em.add(x.s.data))}t=[]};
  L.forEach(x=>{if(!ehShow(x.s))return;if(fora(x)&&(!t.length||entre(t[t.length-1].s.data,x.s.data)<=2))t.push(x);else{fecha();if(fora(x))t.push(x)}});fecha();return{V,em}}
const AVIAO='<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 16l20-6-4-2-6 2-6-5-2 1 4 5-4 1-2-1-1 1z"/></svg>';
function render(){SHOWS.forEach(normTit);SHOWS.sort((a,b)=>ordKey(a).localeCompare(ordKey(b)));const hoje=new Date(Date.now()-3*36e5).toISOString().slice(0,10);const PAS=SHOWS.filter(s=>s.data<hoje);
  const mesDe=s=>{const d=diaDe(s.data),m=MES[d.getMonth()];return m[0].toUpperCase()+m.slice(1)+' <i>'+d.getFullYear()+'</i>'};
  /* cada mês é um bloco que abre e fecha com um toque no nome; ao lado do nome, o resumo do mês inteiro:
     "25 confirmados · 20 feitos · faltam 5" (23/12). Os meses fechados ficam guardados no aparelho (bzd_mes_fechado). */
  const FECH=mesFechados(),conf=x=>String(x.status||'').toUpperCase()==='CONFIRMADO';
  const resumo=k=>{const L=SHOWS.filter(x=>x.data.slice(0,7)===k&&conf(x)),f=L.filter(x=>x.data<hoje).length,r=L.length-f;
    return [L.length===1?'1 confirmado':L.length+' confirmados',f?(f===1?'1 feito':f+' feitos'):'',f&&r?(r===1?'falta 1':'faltam '+r):''].filter(Boolean).join(' · ')};
  const FUT=juntar(SHOWS.filter(s=>s.data>=hoje)),VI=viagens(FUT),px=FUT.find(x=>ehShow(x.s));
  /* agenda pessoal de quem está usando (agenda-pessoal.js): só no futuro, depois dos shows do mesmo dia, sem selos (29/12),
     no próprio trilho pontilhado ao lado do trilho da banda (30/12, escolha do Artur: "A", duas linhas no tempo) */
  const PS=window.pesDias?pesDias(hoje):[],FUTP=PS.length?FUT.concat(PS).sort((a,b)=>a.s.data.localeCompare(b.s.data)||(a.s._p?1:0)-(b.s._p?1:0)):FUT;
  const rotulo=x=>{if(x.s.data===hoje&&ehShow(x.s))return 'Hoje';if(x!==px)return '';const n=entre(hoje,x.s.data);return 'Próximo show · '+(n===1?'amanhã':'em '+n+' dias')};
  const blocos=(L,pre,passou)=>{let o='',k='';for(let i=0;i<L.length;){const d=L[i].s.data,k2=d.slice(0,7),dia=[];while(i<L.length&&L[i].s.data===d)dia.push(L[i++]);
      if(k2!==k){if(k)o+='</details>';k=k2;
        o+=`<details class="mesF${passou?' mesFp':''}" data-k="${pre+k}"${FECH.includes(pre+k)?'':' open'}><summary class="mes"><span>${mesDe(dia[0].s)}</span><span class="mq">${resumo(k)}</span></summary>`}
      const v=passou?null:VI.V.get(d),dt=diaDe(d),SH=dia.filter(x=>!x.s._p),PE=dia.filter(x=>x.s._p),sh0=SH[0];
      if(v)o+=`<div class="tlV"><span></span><span class="tlR" aria-hidden="true"></span><span class="tlR2" aria-hidden="true"></span><p>${AVIAO}<span>Viagem · ${esc(v.rota)} <small>· ${esc(v.quando)}</small></span></p></div>`;
      o+=`<div class="tlDia${!passou&&VI.em.has(d)?' via':''}${passou?' passou':''}"><span class="tlD" aria-hidden="true"><b>${String(dt.getDate()).padStart(2,'0')}</b><i>${esc(DS[dt.getDay()].slice(0,3).toLowerCase())}</i></span>`+
        `<span class="tlR" aria-hidden="true">${sh0?`<span class="tlN"><span class="st ${esc(sh0.s.status)}"></span></span>`:''}</span><span class="tlR2" aria-hidden="true"></span>`+
        `<div class="tlI">${SH.map(x=>cardShow(x.s,passou,x.s.data===hoje,{ate:x.ate,rot:passou?'':rotulo(x)})).join('')}${PE.length?`<div class="tlPs">${PE.map(x=>cardPes(x.s._p)).join('')}</div>`:''}</div></div>`}
    return k?o+'</details>':''};
  const h=blocos(FUTP,'',false);
  /* shows que já passaram: uma linha só, "Shows anteriores", no fim da lista; dentro, do mês mais recente para o mais antigo,
     cada mês também abre e fecha (23/12: "Troca", no lugar de um mês por linha no topo) */
  const hp=PAS.length?`<details class="mesP" id="agPas"><summary class="mes"><span>Shows anteriores</span><span class="mq">${PAS.length===1?'1 show':PAS.length+' shows'}</span></summary>${blocos(PAS.slice().reverse().map(s=>({s,ate:s.data})),'p:',true)}</details>`:'';
  $('t-agenda').innerHTML=`<div id="agHoje"></div>`+(h||'<div class="sub bz-vazio">Nenhum show futuro. Toque em IA para colar a mensagem do contratante.</div>')+hp+'<div id="agAvisos"></div>'+(window.pesRodape?pesRodape():'')+'<div class="tlFim"></div>';
  /* faixa de ações suas (avisos.js): fica depois dos próximos shows, não no topo (23/12) */
  if(window.bzAvisosAg)bzAvisosAg();
  if(!$('t-agenda').classList.contains('hide')&&!window._agPos){window._agPos=1;irHoje()}}
/* Um show dentro do dia: nome (botão que abre o show e cobre o card), linha "21h–23h · casa · local · cidade", status,
   Bateria · Multicabo · Mesa de som (✓ verde / ✕ cinza: sem informação = não, a banda leva) e os outros itens confirmados.
   O que não é show (recesso, reunião) fica numa linha só, sem selos. */
function cardShow(s,passou,hoje,o){o=o||{};const T=BZD.textoShow,N=x=>BZD.nz(x).replace(/ /g,''),show=ehShow(s);
  const {nome,cid}=partes(s),casa=BZD.casaDifere(s)?BZD.casaNome(s):'',hb=passou?'':T.hora(s.inicio),hf=passou?'':T.hora(s.fim);
  let hora=hb&&hf?hb+'–'+hf:hb||(hf?'até '+hf:'');
  if(o.ate&&o.ate!==s.data){const a=diaDe(s.data),b=diaDe(o.ate);hora=a.getDate()+' a '+b.getDate()+' de '+MES[b.getMonth()].toLowerCase()+' · '+(entre(s.data,o.ate)+1)+' dias'}
  /* "21h–23h · casa · local · cidade": local sem a cidade do fim, e nada que já esteja no nome ou na casa */
  const cidade=cid||cidadeDe(s),loc=String(s.local||'').trim().replace(/,?\s*[^,]*\/\s?[A-Z]{2}$/,'').trim();
  const usar=v=>v&&N(nome).indexOf(N(v))<0&&!(casa&&N(casa).indexOf(N(v))>=0);
  let extra=[casa,usar(loc)?loc:'',N(cidade)!==N(nome)?cidade:''].filter(Boolean).filter((v,i,a)=>a.map(N).indexOf(N(v))===i).map(esc).join(' · ');
  if(hora)extra='<b class="lnH">'+esc(hora)+'</b>'+(extra?' · '+extra:'');else if(show&&!passou)extra='horário a definir'+(extra?' · '+extra:'');
  const chip=passou?'':`<span class="chip ${esc(s.status)}" data-id="${esc(s.id)}">${esc(s.status||'A CONFIRMAR')}</span>`;
  const eq=passou||!show?'':eqResumo(s),eqs=eq?eq.replace('<div class="eqs">','<div class="eqs">'+chip):chip?`<div class="eqs">${chip}</div>`:'';
  return `<div class="card sh tl${hoje?' hoje':''}${show?'':' tlO'}"${passou?'':` id="c-${esc(s.id)}"`}>${o.rot?`<p class="tlP">${esc(o.rot)}</p>`:''}`+
    `<button type="button" class="shLk" onclick="abrirShow('${esc(s.id)}')"><span class="sr">${esc(BZD.dataLer(s.data))}, </span><span class="nm">${esc(nome)}</span></button>${extra?`<div class="lin">${extra}</div>`:''}`+
    `${passou?'':alCard(s)}${eqs}</div>`}
// ===== Casa repetida: herda informações do último show no mesmo local =====
const casaKey=s=>BZD.casaKey(s);/* casa de show: campo próprio (s.casa), não o nome do evento */
function ultimoNaCasa(s){const k=casaKey(s);if(!k||k.length<2)return null;return SHOWS.filter(x=>x.id!==s.id&&x.data<s.data&&casaKey(x)===k&&String(x.info||'').trim()).sort((a,b)=>a.data<b.data?1:-1)[0]||null}
const temEq=o=>Object.keys(o).length>0;const eqDe=s=>BZD_CAT.porNome(s&&s.equip);
function eqEf(s){const o=eqDe(s);if(temEq(o))return{o,de:null};const u=ultimoNaCasa(s);const ou=u?eqDe(u):{};return temEq(ou)?{o:ou,de:u}:{o,de:null}}
/* equipamentos do contratante no card: Bateria, Multicabo e Mesa de som sempre (✓/✕, sem informação = não), e depois
   os outros itens confirmados. Os três básicos não se repetem na lista de baixo. */
const B3=['Corpo de bateria','Multicabo','Mesa de som'];
function eqResumo(s){const E=eqEf(s),o=E.o,M=mesasDe(o);
  const gr=M.tem.filter(x=>!/^Mesa de som\b/.test(x)).concat(eqGrupos(Object.fromEntries(Object.entries(o).filter(([n])=>!B3.includes(n)))).map(([g,l])=>g==='Percussão'?g+': '+l.join(', '):l.join(' · ')));
  return `<div class="eqs">${BZD_CAT.basicosHtml(E.de?E.de.equip:s.equip,esc)}${E.de?`<span class="w">↺ do último show (${rDt(E.de.data)})</span>`:''}${gr.map(x=>`<span class="ok">✓ ${esc(x)}</span>`).join('')}</div>`}
function irHoje(){const a=$('agHoje'),hd=document.querySelector('header');if(!a)return;setTimeout(()=>scrollTo(0,Math.max(0,a.getBoundingClientRect().top+scrollY-(hd?hd.getBoundingClientRect().height:0)-2)),30)}
