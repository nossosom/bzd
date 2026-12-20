// Agenda: equipamentos e mesas do show
// Parte da tela agenda.html (etapa 6: telas em módulos). Script comum: as partes dividem as mesmas variáveis globais
// e são carregadas na ordem em que aparecem na página.
let AGY=null,ABA0='agenda';
const EQ=BZD_CAT.grupos();
const EQN=EQ.flatMap(g=>g[1]);
const MESAS=['Yamaha CL5','Yamaha QL5','Yamaha QL1','Yamaha PM5D','Yamaha M7CL','Yamaha LS9','Behringer X32','Midas M32','Allen & Heath SQ-5','Allen & Heath SQ-6','Allen & Heath dLive','DiGiCo','Digidesign SC48','Digidesign Venue','Soundcraft Vi','Violet dMix 128','Yamaha DM3','Yamaha DM7','Yamaha TF','Yamaha Rivage','Behringer Wing','Allen & Heath SQ-7','Allen & Heath Avantis'];
const MESAS_N=BZD_CAT.mesas(); /* Mesa de som e Mesa de luz: guardam o modelo */
/* as mesas marcadas: tem ['Mesa de som: Yamaha CL5','Mesa de luz'], nao ['Mesa de luz'] */
function mesasDe(o){const tem=[],nao=[];MESAS_N.forEach(n=>{const m=mesaInf(o[n]);if(m.sn==='SIM')tem.push(n+(m.mod?': '+m.mod:''));else if(m.sn==='NÃO')nao.push(n)});return{tem,nao}}
function mesaInf(v){v=String(v||'').trim();if(!v)return{sn:'',mod:''};if(v==='NÃO')return{sn:'NÃO',mod:''};return{sn:'SIM',mod:v==='SIM'?'':v}}
let EQS={},MSN='';function mesaArr(){return String(EQS['Mesa de som']||'').split(/\s*,\s*/).filter(x=>x&&!/^(sim|n[ãa]o)$/i.test(x))}
function mesaSet(){if(MSN!=='SIM'){EQS['Mesa de som']=MSN;return}const sel=[...document.querySelectorAll('.mesas button.on')].map(b=>b.dataset.v);const out=$('mesaOut').value.split(/\s*,\s*/).filter(Boolean);EQS['Mesa de som']=[...sel,...out].join(', ')||'SIM'}
function mesaUI(){document.querySelectorAll('.eqr button[data-n="Mesa de som"]').forEach(b=>b.classList.toggle('on',MSN===b.dataset.v));const bx=$('mesaBox');if(bx)bx.classList.toggle('hide',MSN!=='SIM')}
function mesaSN(b){MSN=MSN===b.dataset.v?'':b.dataset.v;mesaUI();mesaSet()}
function mesaTg(b){b.classList.toggle('on');MSN='SIM';mesaUI();mesaSet()}
/* mesa de luz (grandMA, Avolites…) não é mesa de som: vai para a Mesa de luz (se ela estiver vazia) e avisa */
function mesaOutra(i){const l=BZD_CAT.mesaSeparar(i.value).luz,w=$('mesaLuzAv');if(l&&!mesaInf(EQS['Mesa de luz']).mod){EQS['Mesa de luz']=l;luzUI()}if(w){w.textContent=l?l+' é mesa de luz: fica na Mesa de luz.':'';w.classList.toggle('hide',!l)}mesaSet()}
/* Mesa de luz: Sim / Não e o modelo */
function luzHTML(){const m=mesaInf(EQS['Mesa de luz']);return `<div class="eqr"><span class="n">Mesa de luz</span><button class="s ${m.sn==='SIM'?'on':''}" data-ml="SIM" onclick="luzSN(this)">Sim</button><button class="x ${m.sn==='NÃO'?'on':''}" data-ml="NÃO" onclick="luzSN(this)">Não</button></div><div id="luzBox" class="${m.sn==='SIM'?'':'hide'}" style="padding:2px 0 10px 12px;border-left:2px solid var(--linha);margin:0 0 6px 4px"><input id="luzMod" placeholder="Qual mesa? (ex.: grandMA3, Avolites)" value="${esc(m.mod)}" oninput="EQS['Mesa de luz']=this.value.trim()||'SIM'" style="padding:9px"></div>`}
function luzUI(){const m=mesaInf(EQS['Mesa de luz']);document.querySelectorAll('[data-ml]').forEach(b=>b.classList.toggle('on',m.sn===b.dataset.ml));const bx=$('luzBox');if(bx)bx.classList.toggle('hide',m.sn!=='SIM');const i=$('luzMod');if(i&&document.activeElement!==i)i.value=m.mod}
function luzSN(b){const v=b.dataset.ml,m=mesaInf(EQS['Mesa de luz']);EQS['Mesa de luz']=m.sn===v?'':(v==='SIM'?(m.mod||($('luzMod')||{}).value||'SIM'):'NÃO');luzUI()}
function eqGrp(g,v){if(g==='Áudio'){if(v==='SIM'){if(MSN!=='SIM'){MSN='SIM'}}else MSN='';mesaUI();mesaSet()}if(g==='Palco e luz'){const m=mesaInf(EQS['Mesa de luz']);EQS['Mesa de luz']=v==='SIM'?(m.sn==='SIM'?EQS['Mesa de luz']:'SIM'):'';luzUI()}(EQ.find(x=>x[0]===g)||[,[]])[1].forEach(n=>{EQS[n]=v});document.querySelectorAll('.eqr button[data-n]').forEach(b=>b.classList.toggle('on',EQS[b.dataset.n]===b.dataset.v));if(CHG[g]){GSN[g]=v?'SIM':'';gUI(g)}}
const CHG={'Bateria':'O que tem? Pode marcar mais de um.','Percussão':'O que tem? Pode marcar mais de um.'};let GSN={};
const gItens=g=>(EQ.find(x=>x[0]===g)||[,[]])[1];const gId=g=>'gb'+EQ.findIndex(x=>x[0]===g);
function gSt(g){const l=gItens(g);return l.some(n=>EQS[n]==='SIM')?'SIM':(l.some(n=>EQS[n]==='NÃO')?'NÃO':'')}
function grpHTML(g,l){GSN[g]=gSt(g);const v=GSN[g];return `<div class="eqr"><span class="n">${esc(g)}</span><button class="s ${v==='SIM'?'on':''}" data-gs="${esc(g)}" data-v="SIM" onclick="gSN(this)">Sim</button><button class="x ${v==='NÃO'?'on':''}" data-gs="${esc(g)}" data-v="NÃO" onclick="gSN(this)">Não</button></div><div id="${gId(g)}" class="${v==='SIM'?'':'hide'}" style="padding:2px 0 10px 12px;border-left:2px solid var(--linha);margin:0 0 6px 4px"><div class="sub" style="font-size:13px;margin:4px 0">${CHG[g]}</div><div class="chips" style="flex-wrap:wrap;margin:4px 0">${l.map(n=>`<button class="${EQS[n]==='SIM'?'on':''}" data-gi="${esc(n)}" onclick="gTg(this,'${esc(g)}')">${esc(eqCurto(n))}</button>`).join('')}</div></div>`}
function gUI(g){GSN[g]=gSt(g)||GSN[g]||'';document.querySelectorAll('[data-gs]').forEach(b=>{if(b.dataset.gs===g)b.classList.toggle('on',GSN[g]===b.dataset.v)});const bx=$(gId(g));if(bx)bx.classList.toggle('hide',GSN[g]!=='SIM');document.querySelectorAll('[data-gi]').forEach(b=>b.classList.toggle('on',EQS[b.dataset.gi]==='SIM'))}
function gSN(b){const g=b.dataset.gs,v=b.dataset.v,l=gItens(g);if(GSN[g]===v){GSN[g]='';l.forEach(n=>EQS[n]='')}else{GSN[g]=v;l.forEach(n=>{if(v==='NÃO')EQS[n]='NÃO';else if(EQS[n]==='NÃO')EQS[n]=''})}gUI(g);if(GSN[g]==='SIM')$(gId(g)).classList.remove('hide')}
function gTg(b,g){const n=b.dataset.gi;EQS[n]=EQS[n]==='SIM'?'':'SIM';GSN[g]='SIM';gUI(g)}
function eqTg(b){const n=b.dataset.n,v=b.dataset.v;EQS[n]=EQS[n]===v?'':v;b.parentNode.querySelectorAll('button').forEach(x=>x.classList.toggle('on',EQS[n]===x.dataset.v))}
const eqCurto=n=>n.replace(/ (de|para) (bateria|percussão)$/,'');
function eqGrupos(o){return EQ.map(([g,l])=>[g,l.filter(n=>o[n]==='SIM').map(eqCurto)]).filter(x=>x[1].length)}
const CEV=[['locadora','Empresa locadora'],['tecnico','Técnico(a) responsável'],['produtor','Produtor(a) do evento'],['prod_camarim','Produção de camarim'],['mot_banda','Motorista banda'],['mot_artistas','Motorista artistas'],['mot_tecnica','Motorista técnica'],['mot_equip','Motorista equipamentos']];
let CEV_ED=null;
function ctTel(t){const d=String(t||'').replace(/\D/g,'');return d.length>=10?(d.startsWith('55')?d:'55'+d):''}
