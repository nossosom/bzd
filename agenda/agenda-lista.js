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
function render(){SHOWS.forEach(normTit);SHOWS.sort((a,b)=>ordKey(a).localeCompare(ordKey(b)));const hoje=new Date(Date.now()-3*36e5).toISOString().slice(0,10);const PAS=SHOWS.filter(s=>s.data<hoje);
  const mesDe=s=>{const d=new Date(s.data+'T12:00:00');return MES[d.getMonth()]+' '+d.getFullYear()};
  /* cada mês é um bloco que abre e fecha com um toque no nome; ao lado do nome, o resumo do mês inteiro:
     "25 confirmados · 20 feitos · faltam 5" (23/12). Os meses fechados ficam guardados no aparelho (bzd_mes_fechado). */
  const FECH=mesFechados(),conf=x=>String(x.status||'').toUpperCase()==='CONFIRMADO';
  const resumo=k=>{const L=SHOWS.filter(x=>x.data.slice(0,7)===k&&conf(x)),f=L.filter(x=>x.data<hoje).length,r=L.length-f;
    return [L.length===1?'1 confirmado':L.length+' confirmados',f?(f===1?'1 feito':f+' feitos'):'',f&&r?'faltam '+r:''].filter(Boolean).join(' · ')};
  const blocos=(L,pre,passou)=>{let o='',k='';for(const s of L){const k2=s.data.slice(0,7);if(k2!==k){if(k)o+='</details>';k=k2;
      o+=`<details class="mesF${passou?' mesFp':''}" data-k="${pre+k}"${FECH.includes(pre+k)?'':' open'}><summary class="mes"><span>${mesDe(s)}</span><span class="mq">${resumo(k)}</span></summary>`}
    o+=passou?cardShow(s,true):cardShow(s,false,s.data===hoje)}return k?o+'</details>':''};
  const h=blocos(SHOWS.filter(s=>s.data>=hoje),'',false);
  /* shows que já passaram: uma linha só, "Shows anteriores", no fim da lista; dentro, do mês mais recente para o mais antigo,
     cada mês também abre e fecha (23/12: "Troca", no lugar de um mês por linha no topo) */
  const hp=PAS.length?`<details class="mesP" id="agPas"><summary class="mes"><span>Shows anteriores</span><span class="mq">${PAS.length===1?'1 show':PAS.length+' shows'}</span></summary>${blocos(PAS.slice().reverse(),'p:',true)}</details>`:'';
  $('t-agenda').innerHTML=`<div id="agHoje"></div>`+(h||'<div class="sub bz-vazio">Nenhum show futuro. Toque em IA para colar a mensagem do contratante.</div>')+hp+'<div id="agAvisos"></div><div style="height:24px"></div>';
  /* faixa de ações suas (avisos.js): fica depois dos próximos shows, não no topo (23/12) */
  if(window.bzAvisosAg)bzAvisosAg();
  if(!$('t-agenda').classList.contains('hide')&&!window._agPos){window._agPos=1;irHoje()}}
/* Card do show na agenda, já no desenho final (Painel de embarque): plaquinha da data, nome, uma linha com hora · casa · local · cidade,
   status e equipamentos. O nome é o botão que abre o show e cobre o card todo; o status (quem edita troca) fica por cima.
   A plaquinha é escondida do leitor de tela, que lê a data por extenso junto do nome. */
function cardShow(s,passou,hoje){const d=new Date(s.data+'T12:00:00'),T=BZD.textoShow,N=x=>BZD.nz(x).replace(/ /g,'');
  const pt=String(s.titulo||'').split(/\s+[–-]\s+/),cid=pt.length>1?pt.pop():'',nome=pt.join(' – ')||s.titulo||'';
  const casa=BZD.casaDifere(s)?BZD.casaNome(s):'',hb=passou?null:T.hm(s.inicio),hf=passou?null:T.hm(s.fim),p2=x=>('0'+x.h).slice(-2)+':'+('0'+x.m).slice(-2);
  const hora=hb?p2(hb):hf?'até '+p2(hf):'';
  const loc=passou||hb||hf?String(s.local||'').trim():['horário a definir',String(s.local||'').trim()].filter(Boolean).join(' · ');
  const l2=N(loc.replace(new RegExp(',?\\s*'+cid.replace(/[.*+?^${}()|[\]\\\/]/g,'\\$&')+'$'),'')),nl=N(loc);
  const pular=!nl||nl===N(cid)||nl.indexOf(N(nome))===0||(l2&&N(nome).indexOf(l2)===0)||(casa&&nl.indexOf(N(casa))===0);
  let extra=[casa,pular?'':loc,cid].filter(Boolean).filter((v,i,a)=>a.map(N).indexOf(N(v))===i).map(esc).join(' · ');
  if(hora)extra='<b class="lnH">'+esc(hora)+'</b>'+(extra?' · '+extra:'');
  const chip=passou?'':`<span class="chip ${esc(s.status)}" data-id="${esc(s.id)}">${esc(s.status||'A CONFIRMAR')}</span>`;
  const eq=passou?'':eqResumo(s),eqs=eq?eq.replace('<div class="eqs">','<div class="eqs">'+chip):`<div class="eqs">${chip}</div>`;
  return `<div class="card sh bz${hoje?' hoje':''}"${passou?' style="opacity:.75"':` id="c-${esc(s.id)}"`}><span class="fita${passou?' passou':''}" aria-hidden="true"><b class="fl">${String(d.getDate()).padStart(2,'0')}</b><i class="fl">${esc(DS[d.getDay()].slice(0,3))}</i></span>`+
    `<div class="tx" style="min-width:0"><button type="button" class="shLk" onclick="abrirShow('${esc(s.id)}')"><span class="sr">${esc(BZD.dataLer(s.data))}, </span><span class="nm">${esc(nome)}</span></button>${extra?`<div class="lin">${extra}</div>`:''}</div>`+
    `<span class="ar" aria-hidden="true">›</span>${passou?'':alCard(s)}${eqs}</div>`}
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
