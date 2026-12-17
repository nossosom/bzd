// Agenda: equipamentos e mesas do show
// Parte da tela agenda.html (etapa 6: telas em módulos). Script comum: as partes dividem as mesmas variáveis globais
// e são carregadas na ordem em que aparecem na página.
let AGY=null,ABA0='agenda';
const EQ=BZD_CAT.grupos();
const EQN=EQ.flatMap(g=>g[1]);
const MESAS=['Yamaha CL5','Yamaha QL5','Yamaha QL1','Yamaha PM5D','Yamaha M7CL','Yamaha LS9','Behringer X32','Midas M32','Allen & Heath SQ-5','Allen & Heath SQ-6','Allen & Heath dLive','DiGiCo','Digidesign SC48','Digidesign Venue','Soundcraft Vi','Violet dMix 128','Yamaha DM3','Yamaha DM7','Yamaha TF','Yamaha Rivage','Behringer Wing','Allen & Heath SQ-7','Allen & Heath Avantis'];
function mesaInf(v){v=String(v||'').trim();if(!v)return{sn:'',mod:''};if(v==='NÃO')return{sn:'NÃO',mod:''};return{sn:'SIM',mod:v==='SIM'?'':v}}
let EQS={},MSN='';function mesaArr(){return String(EQS['Mesa de som']||'').split(/\s*,\s*/).filter(x=>x&&!/^(sim|n[ãa]o)$/i.test(x))}
function mesaSet(){if(MSN!=='SIM'){EQS['Mesa de som']=MSN;return}const sel=[...document.querySelectorAll('.mesas button.on')].map(b=>b.dataset.v);const out=$('mesaOut').value.split(/\s*,\s*/).filter(Boolean);EQS['Mesa de som']=[...sel,...out].join(', ')||'SIM'}
function mesaUI(){document.querySelectorAll('.eqr button[data-n="Mesa de som"]').forEach(b=>b.classList.toggle('on',MSN===b.dataset.v));const bx=$('mesaBox');if(bx)bx.classList.toggle('hide',MSN!=='SIM')}
function mesaSN(b){MSN=MSN===b.dataset.v?'':b.dataset.v;mesaUI();mesaSet()}
function mesaTg(b){b.classList.toggle('on');MSN='SIM';mesaUI();mesaSet()}
function mesaOutra(i){mesaSet()}
function eqGrp(g,v){if(g==='Áudio'){if(v==='SIM'){if(MSN!=='SIM'){MSN='SIM'}}else MSN='';mesaUI();mesaSet()}(EQ.find(x=>x[0]===g)||[,[]])[1].forEach(n=>{EQS[n]=v});document.querySelectorAll('.eqr button[data-n]').forEach(b=>b.classList.toggle('on',EQS[b.dataset.n]===b.dataset.v));if(CHG[g]){GSN[g]=v?'SIM':'';gUI(g)}}
const CHG={'Bateria':'O que tem? Pode marcar mais de um.','Percussão':'O que tem? Pode marcar mais de um.'};let GSN={};
const gItens=g=>(EQ.find(x=>x[0]===g)||[,[]])[1];const gId=g=>'gb'+EQ.findIndex(x=>x[0]===g);
function gSt(g){const l=gItens(g);return l.some(n=>EQS[n]==='SIM')?'SIM':(l.some(n=>EQS[n]==='NÃO')?'NÃO':'')}
function grpHTML(g,l){GSN[g]=gSt(g);const v=GSN[g];return `<div class="eqr"><span class="n">${esc(g)}</span><button class="s ${v==='SIM'?'on':''}" data-gs="${esc(g)}" data-v="SIM" onclick="gSN(this)">Sim</button><button class="x ${v==='NÃO'?'on':''}" data-gs="${esc(g)}" data-v="NÃO" onclick="gSN(this)">Não</button></div><div id="${gId(g)}" class="${v==='SIM'?'':'hide'}" style="padding:2px 0 10px 12px;border-left:2px solid var(--linha);margin:0 0 6px 4px"><div class="sub" style="font-size:12px;margin:4px 0">${CHG[g]}</div><div class="chips" style="flex-wrap:wrap;margin:4px 0">${l.map(n=>`<button class="${EQS[n]==='SIM'?'on':''}" data-gi="${esc(n)}" onclick="gTg(this,'${esc(g)}')">${esc(eqCurto(n))}</button>`).join('')}</div></div>`}
function gUI(g){GSN[g]=gSt(g)||GSN[g]||'';document.querySelectorAll('[data-gs]').forEach(b=>{if(b.dataset.gs===g)b.classList.toggle('on',GSN[g]===b.dataset.v)});const bx=$(gId(g));if(bx)bx.classList.toggle('hide',GSN[g]!=='SIM');document.querySelectorAll('[data-gi]').forEach(b=>b.classList.toggle('on',EQS[b.dataset.gi]==='SIM'))}
function gSN(b){const g=b.dataset.gs,v=b.dataset.v,l=gItens(g);if(GSN[g]===v){GSN[g]='';l.forEach(n=>EQS[n]='')}else{GSN[g]=v;l.forEach(n=>{if(v==='NÃO')EQS[n]='NÃO';else if(EQS[n]==='NÃO')EQS[n]=''})}gUI(g);if(GSN[g]==='SIM')$(gId(g)).classList.remove('hide')}
function gTg(b,g){const n=b.dataset.gi;EQS[n]=EQS[n]==='SIM'?'':'SIM';GSN[g]='SIM';gUI(g)}
function eqTg(b){const n=b.dataset.n,v=b.dataset.v;EQS[n]=EQS[n]===v?'':v;b.parentNode.querySelectorAll('button').forEach(x=>x.classList.toggle('on',EQS[n]===x.dataset.v))}
const eqCurto=n=>n.replace(/ (de|para) (bateria|percussão)$/,'');
function eqGrupos(o){return EQ.map(([g,l])=>[g,l.filter(n=>o[n]==='SIM').map(eqCurto)]).filter(x=>x[1].length)}
function eqVer(s){const E=eqEf(s),o=E.o;const sim=EQN.filter(n=>o[n]==='SIM'),nao=EQN.filter(n=>o[n]==='NÃO'),ms=o['Mesa de som'];const mi=mesaInf(ms);const tem=(mi.sn==='SIM'?[`✓ Mesa de som${mi.mod?': '+esc(mi.mod):''}`]:[]).concat(eqGrupos(o).map(([g,l])=>`✓ ${esc(g)}: ${esc(l.join(', '))}`));const naoL=(mi.sn==='NÃO'?['Mesa de som']:[]).concat(nao.map(eqCurto));const vazio=!tem.length&&!naoL.length;
  const ed=pode('agenda',2);
  return `<div class="sec">Equipamentos do contratante</div><div class="card${ed?' tap':''}"${rsTap(ed,`editar('${esc(s.id)}',1)`,vazio?'Marcar equipamentos do contratante':'Editar equipamentos do contratante')}>${E.de?`<div class="sub" style="color:var(--destL);margin-bottom:6px">↺ Do último show neste local (${rDt(E.de.data)}). Confira e salve.</div>`:''}${vazio?`<div class="sub">Nada marcado ainda.${ed?' <span class="rsLk">Toque para marcar.</span>':''}</div>`:!tem.length?'<div class="sub">O contratante não fornece nenhum dos itens.</div>':''}${tem.length?`<div class="eqv">${tem.map(x=>`<span class="s">${x}</span>`).join('')}</div>`:''}</div>`}
const CEV=[['locadora','Empresa locadora'],['tecnico','Técnico(a) responsável'],['produtor','Produtor(a) do evento'],['prod_camarim','Produção de camarim'],['mot_banda','Motorista banda'],['mot_artistas','Motorista artistas'],['mot_tecnica','Motorista técnica'],['mot_equip','Motorista equipamentos']];
let CEV_ED=null;
function ctTel(t){const d=String(t||'').replace(/\D/g,'');return d.length>=10?(d.startsWith('55')?d:'55'+d):''}
