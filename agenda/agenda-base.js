// Agenda: estado, permissões, checklist, chamada ao servidor, gravar no show, entrar e abas
// Parte da tela agenda.html (etapa 6: telas em módulos). Script comum: as partes dividem as mesmas variáveis globais
// e são carregadas na ordem em que aparecem na página.
const API=BZD.API;
let COD=null, EU=null, SHOWS=[], ULT=null;
const PDEF=BZD.PDEF;
const PAREAS=[['agenda','Agenda',['Sem acesso','Ver','Editar shows','Editar + status e excluir']],['lancar','IA',['Sem acesso','Usar']],['mural','Mural dos shows',['Sem acesso','Ver','Ver e postar']],['contatos','Contatos',['Sem acesso','Ver','Ver e editar']],['checklist','Checklist',['Sem acesso','Ver','Ver e marcar']],['rider','Rider, input e bandejas',['Sem acesso','Ver','Ver e editar (com IA)']],['acoes','Ações',['Sem acesso','Só setores escolhidos','Ver todas','Ver e editar todas']],['mais','Mais (relatórios e ferramentas)',['Sem acesso','Acesso']],['midia','Mídia social',['Sem acesso','Ver e aprovar posts','Ver e editar']],['equipe','Equipe, perfis e acessos',['Sem acesso','Gerenciar']]];
const SETORES=['Produção','Técnica','Direção musical','Banda','Capas'];
function pode(k,n=1){return !!EU&&BZD.pode(k,n,{papel:EU.papel,perm:EU.perm})}
async function icsAbrir(){const b=$('icsBox');if(!b.classList.contains('hide')&&b.innerHTML){b.classList.add('hide');return}b.classList.remove('hide');b.innerHTML='<span class="sub"><span class="spin"></span> Gerando seu link…</span>';
  try{const r=await api('ics_link');const u=r.url,w=u.replace(/^https:/,'webcal:');const g='https://calendar.google.com/calendar/render?cid='+encodeURIComponent(w);
  b.innerHTML='<div class="sub" style="margin-bottom:8px">Assine uma vez e os shows entram no calendário do celular. Mudou horário ou local no app, o calendário atualiza sozinho (o Google pode levar algumas horas).</div>'
  +'<a class="btn" style="display:flex;justify-content:center;text-decoration:none" href="'+esc(g)+'" target="_blank" rel="noopener">Adicionar no Google Agenda (Android)</a>'
  +'<a class="btn sec" style="display:flex;justify-content:center;text-decoration:none" href="'+esc(w)+'">Adicionar no Calendário do iPhone</a>'
  +'<button class="btn sec" onclick="icsCopiar(this)" data-u="'+esc(u)+'">Copiar link</button>'
  +'<div class="sub" style="margin-top:6px;font-size:13px">O link é só seu: não repasse. Se o seu código de acesso mudar, este link para de funcionar e é só gerar de novo aqui.</div>'}
  catch(e){b.innerHTML='<span class="sub">'+esc(e instanceof TypeError?'Sem internet agora.':e.message)+'</span>'}}
function icsCopiar(bt){const u=bt.dataset.u;const ok=()=>{bt.textContent='Link copiado';setTimeout(()=>bt.textContent='Copiar link',2500)};if(navigator.clipboard)navigator.clipboard.writeText(u).then(ok,()=>prompt('Copie o link:',u));else prompt('Copie o link:',u)}
let CK=(()=>{try{return JSON.parse(ls('bzd_ck')||'null')}catch(e){return null}})();
const CKET=['ida-origem','ida-destino','volta-origem','volta-destino'],CKETL={'ida-origem':'Ida · Origem','ida-destino':'Ida · Destino','volta-origem':'Volta · Origem','volta-destino':'Volta · Destino'};
function ckSit(id){if(!CK||!CK.total||!CK.por)return null;const o=CK.por[id];if(o===undefined&&!(id in CK.por)){const s=SHOWS.find(x=>String(x.id)===String(id));if(!s||s.data<new Date(Date.now()-3*36e5-2*864e5).toISOString().slice(0,10))return null}const m=o||{};for(const e of CKET){const d=Math.min(m[e]||0,CK.total);if(d<CK.total)return{lbl:CKETL[e],done:d,total:CK.total,falta:CK.total-d}}return{fim:1,total:CK.total}}
function ckLinha(id){const t=ckSit(id);let sub='Conferir o equipamento na ida e na volta';if(t)sub=window.bzCkHtml?window.bzCkHtml(t):(t.fim?'Tudo conferido, ida e volta':(t.done===0&&t.lbl===CKETL['ida-origem']?`Ainda não começou · ${t.total} itens`:`Faltam <b>${t.falta}</b> de ${t.total} · ${t.lbl}`));return `<b>Checklist deste show</b><span class="ckBox">${sub}</span>`}
/* checklist é usado só em voos: só aparece em show com voo (pedido do Artur, dez/2026) */
window.bzTemVoo=function(id){try{return (JSON.parse(localStorage.getItem('bzd_voos')||'[]')||[]).some(function(v){return String(v.show_id)===String(id)&&v.meio!=='onibus'&&v.meio!=='van'})}catch(e){return false}};
function ckCard(id){if(!bzTemVoo(id))return '';const u=e=>`./?show=${encodeURIComponent(id)}${e?'&etapa='+e:''}#checklist`,t=ckSit(id);if(!t)return `<a class="rsR shCk shCkL" href="${u()}">${ckLinha(id)}</a>`;const m=(CK.por&&CK.por[id])||{},T=CK.total,cur=t.fim?null:CKET.find(e=>CKETL[e]===t.lbl);
  const res=t.fim?'<span class="ok">Tudo conferido, ida e volta ✓</span>':(t.done===0&&cur==='ida-origem'?`Ainda não começou · ${T} itens`:`Agora: ${t.lbl} · faltam <b>${t.falta}</b>`);
  const rows=CKET.map(e=>{const d=Math.min(m[e]||0,T),ok=d>=T,at=e===cur,p=Math.round(d/T*100);return `<a class="ckEt${ok?' ok':''}${at?' at':''}" href="${u(e)}"${at?' aria-current="step"':''} aria-label="${CKETL[e]}: ${ok?'tudo conferido':d+' de '+T+' conferidos'}"><span class="ckEtN">${CKETL[e]}</span><span class="ckBar${ok?' ok':''}" aria-hidden="true"><i style="width:${p}%"></i></span><span class="ckEtC">${ok?'✓':d+'/'+T}</span></a>`}).join('');
  return `<div class="rsR shCkE shCkL"><div class="ckEtH"><b>Checklist deste show</b><span>${res}</span></div>${rows}</div>`}
function temMais(){return ['mais','equipe','checklist','rider','acoes','contatos','midia'].some(k=>pode(k))}
/* quem entrou e o que pode: toda troca de EU passa por aqui e avisa as partes da tela com o evento bz-eu (sem relógio conferindo) */
function aplicaPerm(){const b=document.body;PAREAS.forEach(([k,,nv])=>{for(let n=1;n<nv.length;n++)b.classList.toggle('sem-'+k+n,!pode(k,n))});document.dispatchEvent(new Event('bz-eu'))}
const $=id=>document.getElementById(id);
const esc=BZD.esc;
function ls(k,v){try{if(v===undefined)return localStorage.getItem(k);if(v===null)localStorage.removeItem(k);else localStorage.setItem(k,v)}catch(e){}}
/* leituras com limite de espera: com sinal fraco caem na cópia guardada em vez de ficar carregando (gravações nunca têm limite) */
const LEIT={shows:10000,contatos:12000};
async function api(acao,dados={}){return BZD.chamar('bzd',acao,dados,{codigo:COD,limite:LEIT[acao]})}
/* Um caminho só para gravar no show: manda só o que mudou e como estava quando a tela abriu (base).
   O servidor junta com o que outra pessoa gravou no meio tempo (texto por linha, equipamento por item) e avisa se os dois mudaram o mesmo campo. */
const CAMPOS_SHOW=['data','inicio','fim','titulo','casa','local','status','hotel','transporte','info','equip','horarios'],SH_ABERTO={};
function shBase(id){const s=SHOWS.find(x=>x.id===id);if(s)SH_ABERTO[id]=JSON.parse(JSON.stringify(s))}
/* equipamentos e horários: mesmo conteúdo em outra ordem ou outro formato ("18h30" e "18:30") não é mudança */
function shIgual(c,a,b){const j=(o,f)=>JSON.stringify(Object.entries(o||{}).map(([k,v])=>[k,f(v)]).filter(([,v])=>v).sort(([x],[y])=>x<y?-1:1));
  if(c==='equip')return j(a,v=>v)===j(b,v=>v);if(c==='horarios')return j(a,BZD.textoShow.faixa)===j(b,BZD.textoShow.faixa);return String(a??'').trim()===String(b??'').trim()}
async function gravarShow(id,novo,base){const a=base||SHOWS.find(x=>x.id===id)||{},mudou={},antes={};
  for(const c of CAMPOS_SHOW){if(!(c in novo)||shIgual(c,novo[c],a[c]))continue;mudou[c]=novo[c];antes[c]=a[c]??null}
  if(!Object.keys(mudou).length)return {ok:true,nada:true};
  const r=await api('salvar_show',{id,mudou,antes});
  if(r.conflito){delete SH_ABERTO[id];try{await carregar()}catch(_){}const e=new Error(r.aviso||'Outra pessoa mudou este show agora há pouco. Confira e salve de novo.');e.conflito=true;throw e}
  delete SH_ABERTO[id];const i=SHOWS.findIndex(x=>x.id===id);if(r.show&&i>=0)SHOWS[i]={...SHOWS[i],...r.show};return r}
function criarShow(o){return api('salvar_show',{novo:o})}
/* Um caminho só para criar show (etapa 6): o id e o status inicial saem daqui, de Lançar, Lançar vários e Show novo. */
function idDoShow(data,titulo){return data+'-'+String(titulo||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,30)}
function statusInicial(data){return data<new Date().toISOString().slice(0,10)?'REALIZADO':(pode('agenda',3)?'CONFIRMADO':'')}
async function novoNaAgenda(o){const id=idDoShow(o.data,o.titulo);const r=await criarShow({id,data:o.data,titulo:o.titulo,local:o.local||o.titulo,status:o.status===undefined?statusInicial(o.data):o.status});return {id,r}}
/* Grava, recarrega a agenda e reabre o show (Salvar, Usar último show e Desfazer do mural usam este). */
async function gravarEAbrir(id,novo,base,colar){await gravarShow(id,novo,base);await carregar();abrirShow(id);if(colar)setTimeout(()=>window.bzFita&&bzFita(document.querySelector('.shTop .nm'),'cola'),60)}
function aviso(el,t,c){$(el).innerHTML=t?`<div class="msg ${c}">${esc(t)}</div>`:''}

async function entrar(c){COD=c||$('cod').value.trim();try{EU=await api('login');ls('bzd_cod',COD);ls('bzd_eu',JSON.stringify(EU));if(EU.perm)ls('bzd_perm',JSON.stringify(EU.perm));if(!c&&!location.search&&!location.hash){location.href='./';return}iniciar()}catch(e){if(c&&e instanceof TypeError){try{EU=JSON.parse(ls('bzd_eu')||'null')}catch(x){}EU=EU&&EU.nome!==undefined?EU:{nome:'',papel:''};iniciar();return}ls('bzd_cod',null);$('login').classList.remove('hide');$('app').classList.add('hide');if(!c)aviso('lmsg',e.message,'er')}}
function sair(){ls('bzd_cod',null);ls('bzd_pes',null);location.reload()}
function iniciar(){$('login').classList.add('hide');$('app').classList.remove('hide');$('quem').textContent=EU.nome;aplicaPerm();if(temMais())$('navMais').classList.remove('hide');if(window.bzNavPerm)bzNavPerm(EU);if(EU.papel==='admin'){$('mxBk').classList.remove('hide');$('sdCard').classList.remove('hide');if(/^https:/.test(SYNC_URL))$('syCard').classList.remove('hide');saude()}if(pode('equipe')){$('eq').classList.remove('hide');$('pfCard').classList.remove('hide');equipe()}
  const p=new URLSearchParams(location.search);const sid0=p.get('show'),cs0=p.get('casa'),q0=p.get('q');const abre=()=>{if(ABRIU)return;if(sid0&&SHOWS.find(x=>x.id===sid0)){ABRIU=1;history.replaceState(history.state,'',location.pathname);abrirShow(sid0)}else if(cs0&&SHOWS.length){ABRIU=1;history.replaceState(history.state,'',location.pathname);aba('contatos');if(window.bzAbrirCasa)bzAbrirCasa(cs0);scrollTo(0,0)}else if(q0){ABRIU=1;history.replaceState(history.state,'',location.pathname);$('busca').value=q0;aba('contatos');if(window.bzAbrirCasa)bzAbrirCasa(null);rMapa()}};let ABRIU=0;try{const c=JSON.parse(ls('bzd_cache')||'null');if(Array.isArray(c)&&c.length){SHOWS=c;render();if(document.readyState==='complete')abre();else addEventListener('load',()=>setTimeout(abre,0),{once:true})}}catch(e){}
  const vel=JSON.stringify(SHOWS);carregar(!!SHOWS.length).then(mud=>{abre();if(!mud)return;const ts=$('t-show'),id=ts&&!ts.classList.contains('hide')&&!document.body.classList.contains('editando')?ts.dataset.id:null;if(id){const a=(JSON.parse(vel).find(x=>x.id===id)),b=SHOWS.find(x=>x.id===id);if(b&&JSON.stringify(a)!==JSON.stringify(b))abrirShow(id)}});let t=[p.get('title'),p.get('text'),p.get('url')].filter(Boolean).join('\n');
  if(p.get('shared')){(async()=>{let x='';const im=[],pdf=[];try{const c=await caches.open('bzd-share');const r=await c.match('share.txt');if(r)x=await r.text();await c.delete('share.txt');for(let i=0;i<4;i++)for(const k of['img','pdf']){const ri=await c.match(k+i);if(ri){(k==='img'?im:pdf).push(await ri.blob());await c.delete(k+i)}}}catch(e){}history.replaceState(history.state,'',location.pathname);{const vc=/BEGIN:VCARD/i.test(x)?lerVcards(x):[];const pd=celPend();const tc=!vc.length&&pd&&x.length<400&&!im.length?lerContatoTexto(x):null;if(vc.length||(tc&&tc.telefone)){receberContatoCel(vc[0]||tc,vc.length);return}}/* cartão de embarque (cartao-meu.js): grava no usuário de quem mandou */if((im.length||pdf.length)&&window.bzCm&&await bzCm.receber({texto:x,imgs:im,pdfs:pdf}))return;iaReceber({texto:x,imgs:im,pdfs:pdf})})();return}
  if(t){history.replaceState(history.state,'',location.pathname);aba('lancar');$('txt').value=t;analisar()}else if(location.hash==='#mais'&&temMais())aba('mais');else if((location.hash==='#adm'||location.hash==='#shows')&&temMais()){const sx=location.hash.slice(1);mxConta();aba(mxItens('t-'+sx).length?sx:'mais')}else if(location.hash==='#equipe'&&temMais()){aba('mais');const eqD=$('mxEq');if(eqD){eqD.open=true;setTimeout(()=>eqD.scrollIntoView({block:'start'}),250)}}else if(location.hash==='#mapa')aba('contatos');else if(location.hash==='#painel'&&window.bzPainel)setTimeout(bzPainel,300);else if(location.hash==='#lancar'||location.hash==='#ia')aba('lancar');}
function mxMidia(){const sp=document.querySelector('.mx-md span');if(!sp)return;let m=null;try{m=JSON.parse(ls('bzd_ini_midia')||'null')}catch(e){}if(!m)return;const t=[];if(m.hoje)t.push(`<b>${m.hoje}</b> para hoje`);if(m.semana)t.push(`${m.semana} na semana`);if(m.aprovar)t.push(`<b>${m.aprovar}</b> para aprovar`);sp.innerHTML=t.length?t.join(' · '):'Nenhum post pendente na semana'}
/* Mais: "Shows" e "Administração" são linhas que abrem a própria tela (t-shows, t-adm). Cada linha mostra quantos itens
   a pessoa tem lá e quais (data-c); sem nenhum, some. Shows com um item só abre o item direto. Administração só com a Lixeira vira "Lixeira". */
function mxItens(sec){return [...$(sec).querySelectorAll(':scope>.mxl>.mxr,:scope>.mxl>.mxd')].filter(d=>!d.classList.contains('hide')&&getComputedStyle(d).display!=='none')}
function mxLista(L){const n=L.map(d=>d.dataset.c);const t=n.length>1?n.slice(0,-1).join(', ')+' e '+n[n.length-1]:(n[0]||'');return t.charAt(0).toUpperCase()+t.slice(1)}
function mxConta(){const A=mxItens('t-adm'),S=mxItens('t-shows'),so=A.length===1&&A[0].id==='mxLix';
  $('mxAdmL').classList.toggle('hide',!A.length);$('mxAdmT').textContent=so?'Lixeira':'Administração';$('mxAdmS').textContent=so?'O que foi apagado volta com um toque por 30 dias':mxLista(A);if(so)$('mxLix').open=true;
  $('mxShL').classList.toggle('hide',!S.length);$('mxShS').textContent=mxLista(S);
  $('mxSubL').classList.toggle('hide',!A.length&&!S.length)}
function mxShows(){const S=mxItens('t-shows');if(S.length===1&&S[0].matches('a'))S[0].click();else aba('shows')}
window.mxConta=mxConta;
/* Mais > Ações: quantas em aberto e quantas com você (do resumo que o Início e as Ações guardam) */
function mxAcoes(){const sp=$('mxAcS');if(!sp)return;let a=null;try{a=JSON.parse(ls('bzd_ini_acoes')||'null')}catch(e){}/* o número de ações com você vai grande à esquerda (como no Início) */const ln=sp.closest('.mxr');if(ln){if(a&&a.minhas)ln.dataset.n=a.minhas;else delete ln.dataset.n}sp.innerHTML=a?(a.abertas?`<b>${a.abertas}</b> em aberto${a.minhas?` · <b>${a.minhas}</b> com você`:''}`:'Nenhuma em aberto'):'Tarefas da equipe por setor'}
window.addEventListener('bz-acoes',e=>{const j=e.detail;if(!j||!j.acoes)return;const eu=j.eu||{},ab=j.acoes.filter(x=>x.status!=='Concluído');ls('bzd_ini_acoes',JSON.stringify({abertas:ab.length,minhas:ab.filter(x=>String(x.responsavel_id)===String(eu.id)).length}));mxAcoes()});
function aba(t){document.body.classList.remove('editando');if(t==='mais')setTimeout(()=>{mxMidia();mxAcoes();mxConta()},0);if(ABA0==='agenda'&&!$('t-agenda').classList.contains('hide'))AGY=scrollY;const ab0=ABA0;ABA0=t;{const ctV=!!(document.querySelector('nav button[data-t=contatos]')||{}).offsetParent;document.querySelectorAll('nav button[data-t]').forEach(b=>b.classList.toggle('on',b.dataset.t===t||((t==='adm'||t==='shows')&&b.dataset.t==='mais')||(t==='contatos'&&!ctV&&b.dataset.t==='mais')))}['agenda','lancar','contatos','mais','adm','shows','show','rota'].forEach(x=>$('t-'+x).classList.toggle('hide',x!==t));$('hTit').textContent=t==='adm'?$('mxAdmT').textContent:{agenda:'Agenda',lancar:'IA',contatos:'Contatos',mais:'Mais',shows:'Shows',show:'Show',rota:'Mapa'}[t];if(t==='contatos')contatos();if(t==='lancar'&&window.iaRetoma)iaRetoma();if(t==='rota')mapaRota();if(t==='mais')rIni();if(t==='agenda'){if(ab0==='show'&&AGY!=null)setTimeout(()=>scrollTo(0,AGY),30);else irHoje()}else scrollTo(0,0)}
document.querySelectorAll('nav button[data-t]').forEach(b=>b.onclick=()=>{if(b.dataset.t==='lancar')iaSolta();aba(b.dataset.t)});

const MES=['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'],DS=['dom','seg','ter','qua','qui','sex','sáb'];
