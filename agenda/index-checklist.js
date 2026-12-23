// Início: checklist de voo
// Parte da tela index.html (etapa 6: telas em módulos). Script comum: as partes dividem as mesmas variáveis globais
// e são carregadas na ordem em que aparecem na página.
/* ================= CHECKLIST ================= */
const keyOf=(show,et,item)=>`${show}__${et}__${item}`;
function progressFor(show,et){let done=0;ITEMS.forEach(i=>{const m=marks[keyOf(show,et,i.id)];if(m&&m.checked)done++});return {done,total:ITEMS.length}}
const openCats=new Set(ls.get("bzd.open",["Áudio"]));
const CNT=c=>/^malas/i.test(c);
function isCk(et,id){const m=marks[keyOf(curShow,et,id)];return !!(m&&m.checked);}
function itemName(id){const i=ITEMS.find(x=>x.id===id);return i?i.name:id;}
function showName(id){const s=SHOWS.find(x=>x.id===id);return s?s.name:"";}
function openPendsOf(id){return PENDS.filter(p=>p.status!=="resolvida"&&p.item===id&&p.show===curShow);}
function pendTag(id){const p=openPendsOf(id);return p.length?`<span class="ptag">⚠ ${esc(p[p.length-1].tipo)}</span>`:"";}
function ckTopHTML(){
let h="";
const prevE=ETAPAS[ETAPAS.indexOf(etapa)-1];
const here=ITEMS.filter(i=>isCk(etapa,i.id)).length;
if(prevE){const prev=ITEMS.filter(i=>isCk(prevE,i.id));const falta=prev.filter(i=>!isCk(etapa,i.id));
if(falta.length){const vk=curShow+"|"+etapa;h+=`<details class="vol bad volD" data-k="${esc(vk)}"${window._volAb===vk?" open":""}><summary class="vsum"><span class="vsN"><b>${falta.length}</b> ${falta.length===1?"veio":"vieram"} de ${ETAPA_LBL[prevE]} e ${falta.length===1?"falta":"faltam"} aqui</span><span class="vsV">ver lista</span></summary><div class="vrow"><div><small>${ETAPA_LBL[prevE]}</small><b>${prev.length}</b></div><div><small>Aqui</small><b>${here}</b></div><div><small>Faltam</small><b>${falta.length}</b></div></div><div class="vtit">Toque num item para marcar como conferido aqui:</div><div class="vfalta">${falta.filter(i=>!CNT(i.cat)).map(i=>`<button class="vf" data-id="${esc(i.id)}">${esc(i.name)}</button>`).join("")}${[...new Set(falta.filter(i=>CNT(i.cat)).map(i=>i.cat))].map(c=>`<span class="vf">${esc(c)} ×${falta.filter(i=>i.cat===c).length}</span>`).join("")}</div></details>`;}
else h+=`<div class="vol ${prev.length?"ok":""} volOk"><span>${ETAPA_LBL[prevE]}: <b>${prev.length}</b></span><span>Aqui: <b>${here}</b></span><span>${prev.length?"✓ tudo que veio foi conferido":"nada veio ainda"}</span></div>`;}

{const _v=document.getElementById("ckVol");if(_v)_v.innerHTML=h;}h="";const fx=ITEMS.filter(i=>i.fixo);
if(fx.length){const d=fx.filter(i=>isCk(etapa,i.id)).length;const fal=fx.filter(i=>!isCk(etapa,i.id));
if(d===fx.length)h+=`<div class="kitL" role="status"><span>✓ Kit fixo</span><span class="kitLn">${d}/${fx.length} volumes</span></div>`;else h+=`<div class="kit"><div class="khead"><div><b>Kit fixo</b> <span class="muted small">${d}/${fx.length} volumes</span></div>${d<fx.length?`<button class="btn kbtn" id="kitAll">✓ Kit completo</button>`:`<span class="kok">✓ completo</span>`}</div>${fal.length&&d>0?`<div class="muted small" style="margin-top:6px">Falta: ${fal.map(i=>esc(i.name)).join(", ")}</div>`:""}</div>`;}
const pd=PENDS.filter(p=>p.status!=="resolvida");
if(pd.length){const _l=pd[pd.length-1];h+=`<details class="ckAlD pdD"${window._pdAb?" open":""}><summary class="ckAlS"><span aria-hidden="true" class="ckAlI">⚠️</span><span class="ckAlT"><b>${pd.length} ${pd.length>1?"pendências":"pendência"}</b> · ${esc(_l.tipo)}: ${esc(itemName(_l.item))}</span><span class="ckAlV" aria-hidden="true">›</span></summary>${pd.slice().reverse().map(p=>`<div class="pitem"><div class="pinfo"><b>${esc(p.tipo)}</b> · ${esc(itemName(p.item))}<div class="muted small">${p.obs?esc(p.obs)+" · ":""}${esc(p.quem||"")} ${esc(p.quando||"")}${showName(p.show)?" · "+esc(showName(p.show)):""}</div></div><button class="btn pres" data-row="${p.row}">Resolvido</button></div>`).join("")}</details>`;}
return h;
}
function ckCntHTML(){let h="";
CATS.filter(CNT).forEach(cat=>{const its=ITEMS.filter(i=>i.cat===cat);const dn=its.filter(i=>isCk(etapa,i.id)).length;
h+=`<div class="kit cnt ${dn===its.length?"ok":""}"><div class="khead"><b>${esc(cat)}</b><div class="cbtns"><button class="cb" data-c="${esc(cat)}" data-d="-1" aria-label="Menos">−</button><span class="cnum">${dn}<small>/${its.length}</small></span><button class="cb" data-c="${esc(cat)}" data-d="1" aria-label="Mais">+</button></div></div><div class="crow">${dn<its.length?`<button class="btn kbtn cAll" data-c="${esc(cat)}">✓ Todas (${its.length})</button>`:`<span class="kok">✓ todas</span>`}<details class="cdet"><summary>ver nomes</summary>${its.map(i=>`<div class="item ${isCk(etapa,i.id)?"ck":""}" data-id="${esc(i.id)}"><div class="box"></div><div class="n cn">${esc(i.name)}</div></div>`).join("")}</details></div></div>`;});
return h;}
/* alertas de exceção do show escolhido (lançados na tela do show, na Agenda) */
function ckAlerta(s){const el=document.getElementById("ckAlerta");if(!el)return;const l=(s&&Array.isArray(s.alertas)&&!(s.data&&s.data<new Date(Date.now()-108e5).toISOString().slice(0,10))?s.alertas:[]).filter(a=>a&&a.texto).sort((a,b)=>(a.nivel==="critico"?0:1)-(b.nivel==="critico"?0:1));
  if(!l.length){el.innerHTML="";return}const c0=l[0].nivel==="critico",k=(s&&s.id)||"",ab=window._alAb===k;
  el.innerHTML='<details class="ckAlD'+(c0?' crit':'')+'" data-k="'+esc(k)+'"'+(ab?' open':'')+'><summary class="ckAlS"><span aria-hidden="true" class="ckAlI">'+(c0?'🚨':'⚠️')+'</span><span class="ckAlT"><span class="sr">'+(c0?'Crítico':'Aviso')+' neste show: </span>'+esc(String(l[0].texto).split("\n")[0])+'</span>'+(l.length>1?'<span class="ckAlN">+'+(l.length-1)+'</span>':'')+'<span class="ckAlV" aria-hidden="true">›</span></summary><div class="ckAlB">'+((l[0].quem||[]).length?'<div class="ckAlQ">Afeta: '+l[0].quem.map(esc).join(', ')+'</div>':'')+(String(l[0].texto).includes("\n")?'<div class="ckAlTx">'+esc(String(l[0].texto).split("\n").slice(1).join("\n"))+'</div>':'')+l.slice(1).map(a=>{const c=a.nivel==="critico";return '<div role="note" class="ckAlX'+(c?' crit':'')+'"><b>'+(c?'Crítico':'Aviso')+'</b><div class="ckAlTx">'+esc(a.texto)+'</div>'+((a.quem||[]).length?'<div class="ckAlQ">Afeta: '+a.quem.map(esc).join(', ')+'</div>':'')+'</div>'}).join("")+'</div></details>';
  const d=el.querySelector("details");if(d)d.addEventListener("toggle",()=>{window._alAb=d.open?d.dataset.k:null})}
function renderChecklist(){
const s=SHOWS.find(x=>x.id===curShow);
$("#ckShow").textContent=s?s.name:"";ckAlerta(s);
const pr=progressFor(curShow,etapa);
$("#ckCount").textContent=`${pr.done} / ${pr.total} conferidos`;
$("#ckBar").style.width=(pr.total?pr.done/pr.total*100:0)+"%";
document.querySelectorAll("#etapaSeg button").forEach(b=>{const p=progressFor(curShow,b.dataset.e);b.querySelector("i").textContent=`${p.done}/${p.total}`;});
let html="",_hd="",_nd=[];
CATS.forEach(cat=>{if(CNT(cat))return;let _h="";
const its=ITEMS.filter(i=>i.cat===cat);
const done=its.filter(i=>marks[keyOf(curShow,etapa,i.id)]?.checked).length;
const prevE=ETAPAS[ETAPAS.indexOf(etapa)-1];
const shown=onlyPend?its.filter(i=>!marks[keyOf(curShow,etapa,i.id)]?.checked):its;
if(onlyPend&&!shown.length)return;
_h+=`<details class="cat" data-cat="${esc(cat)}" ${openCats.has(cat)||onlyPend?"open":""}><summary><span class="cNm">${esc(cat)}</span><span class="c ${done===its.length?"done":""}">${done}/${its.length}${done===its.length?" ✓":""}</span><i class="cBar${done===its.length?" done":""}" aria-hidden="true"><b style="width:${its.length?Math.round(done/its.length*100):0}%"></b></i></summary>${USER.canEdit&&its.length-done>1?`<button class="cMk" data-c="${esc(cat)}">✓ Marcar ${done?"os "+(its.length-done)+" que faltam":"todos os "+its.length}</button>`:""}`;
shown.forEach(i=>{const m=marks[keyOf(curShow,etapa,i.id)];const ck=m&&m.checked;
_h+=`<div class="item ${ck?"ck":""}" data-id="${esc(i.id)}"><div class="box"></div><div class="n">${esc(i.name)}${pendTag(i.id)}</div><button class="pbtn" data-id="${esc(i.id)}" aria-label="Registrar problema">⋯</button>${ck?`<div class="who">${esc(m.quem||"")}${m.quando?" · "+esc(m.quando):""}</div>`:(prevE&&marks[keyOf(curShow,prevE,i.id)]?.checked?`<div class="who prev" title="Conferido em ${ETAPA_LBL[prevE]}">✓ ${ETAPA_LBL[prevE]}</div>`:"")}</div>`;});
_h+=`</details>`;
if(!onlyPend&&its.length&&done===its.length){_hd+=_h;_nd.push(cat);}else html+=_h;
});if(_nd.length)html+=`<details class="cDoneG" ${window._dgAb?"open":""}><summary><span class="cDgT">✓ ${_nd.length} ${_nd.length>1?"categorias completas":"categoria completa"}</span><span class="cDgN">${_nd.map(esc).join(" · ")}</span><span class="cDgV" aria-hidden="true">›</span></summary>${_hd}</details>`;
{const _ni=ETAPAS.indexOf(etapa)+1;if(pr.total&&pr.done===pr.total&&_ni<ETAPAS.length){const ne=ETAPAS[_ni],pn=progressFor(curShow,ne);html=`<div class="ckNx" role="status"><span class="ckNxT">✓ ${esc(ETAPA_LBL[etapa])} completa</span><button class="btn ckNxB" data-e="${esc(ne)}">Ir para ${esc(ETAPA_LBL[ne])} <small>${pn.done}/${pn.total}</small> →</button></div>`+html;}else if(pr.total&&pr.done===pr.total)html=`<div class="ckNx" role="status"><span class="ckNxT">✓ Checklist do show completo: as 4 etapas foram conferidas</span></div>`+html;}
if(!html)html=ITEMS.length?`<div class="card" style="text-align:center;color:var(--okc);font-weight:700">Tudo conferido ✓</div>`:`<div class="card muted">Carregando…</div>`;
$("#ckList").innerHTML=ckTopHTML()+html+ckCntHTML();
$("#whoBtn").textContent=USER.canEdit?`👤 ${USER.nome||"…"}`:(USER.email?"👁 Só leitura":"👤 …");
}
$("#ckList").addEventListener("toggle",e=>{const d=e.target.closest&&e.target.closest("details");if(!d||onlyPend||!d.dataset.cat)return;d.open?openCats.add(d.dataset.cat):openCats.delete(d.dataset.cat);ls.set("bzd.open",[...openCats]);},true);
$("#ckList").addEventListener("click",e=>{
const pb=e.target.closest(".pbtn");if(pb){e.stopPropagation();openPend(pb.dataset.id);return;}
const vf=e.target.closest(".vf");if(vf){toggleItem(vf.dataset.id);return;}
const pr=e.target.closest(".pres");if(pr){resolvePend(+pr.dataset.row);return;}
if(e.target.closest("#kitAll")){kitAll();return;}
const cb=e.target.closest(".cb");if(cb){cntStep(cb.dataset.c,+cb.dataset.d);return;}
const nx=e.target.closest(".ckNxB");if(nx){const b=document.querySelector(`#etapaSeg button[data-e="${nx.dataset.e}"]`);if(b){b.click();window.scrollTo({top:0,behavior:"smooth"});}return;}
const mk=e.target.closest(".cMk");if(mk){ckCfm(mk.dataset.c);return;}
const ca=e.target.closest(".cAll");if(ca){markAll(ITEMS.filter(i=>i.cat===ca.dataset.c&&!isCk(etapa,i.id)).map(i=>i.id));return;}
const it=e.target.closest(".item");if(it)toggleItem(it.dataset.id);});
document.querySelectorAll("#etapaSeg button").forEach(b=>b.addEventListener("click",()=>{etapa=b.dataset.e;document.querySelectorAll("#etapaSeg button").forEach(x=>x.classList.toggle("on",x===b));renderChecklist();}));
$("#pendBtn").addEventListener("click",()=>{onlyPend=!onlyPend;$("#pendBtn").classList.toggle("on",onlyPend);$("#pendBtn").setAttribute("aria-pressed",onlyPend);renderChecklist();});


/* Nome de quem confere */
let afterName=null;
function askName(then){afterName=then||null;$("#nameIn").value=myName;$("#nameDlg").classList.add("on");setTimeout(()=>$("#nameIn").focus(),50);}
$("#whoBtn").addEventListener("click",()=>showBanner(USER.canEdit?"info":"warn",USER.email?`Conectado como ${USER.email}`+(USER.canEdit?"":" · seu perfil só pode ver o checklist"):"Carregando…"));
$("#nameForm").addEventListener("submit",e=>{e.preventDefault();const v=$("#nameIn").value.trim();if(!v)return;myName=v;ls.set("bzd.name",v);$("#nameDlg").classList.remove("on");renderChecklist();if(afterName){const f=afterName;afterName=null;f();}});
$("#nameCancel").addEventListener("click",()=>{afterName=null;$("#nameDlg").classList.remove("on");});
function kitAll(){markAll(ITEMS.filter(i=>i.fixo&&!isCk(etapa,i.id)).map(i=>i.id));}
function cntStep(cat,d){const its=ITEMS.filter(i=>i.cat===cat);if(d>0){const n=its.find(i=>!isCk(etapa,i.id));if(n)toggleItem(n.id);}else{const c=its.filter(i=>isCk(etapa,i.id)).pop();if(c)toggleItem(c.id);}}
async function markAll(ids){
if(!USER.canEdit){showBanner("warn","Seu perfil só pode ver o checklist. Para marcar itens, peça acesso ao Artur.");return;}
const sh=curShow,et=etapa;if(!ids.length)return;
const prevM={};ids.forEach(id=>{const k=keyOf(sh,et,id);prevM[k]=marks[k];marks[k]={checked:true,quem:USER.nome,quando:"agora"};pending.add(k);});
renderChecklist();setSync("wait");
try{const r=await gs("setMarksOn",sh,ids,et);Object.keys(r).forEach(id=>{marks[keyOf(sh,et,id)]=r[id];});setSync("live");if(ids.length>1)ckUndo(sh,et,ids);}
catch(err){Object.keys(prevM).forEach(k=>{if(prevM[k])marks[k]=prevM[k];else delete marks[k];});setSync("off");showBanner("warn",(err&&err.message)||"Não consegui salvar. Confira a internet e tente de novo.");}
finally{Object.keys(prevM).forEach(k=>pending.delete(k));renderChecklist();}}
document.body.insertAdjacentHTML("beforeend",`<div id="pendDlg" class="pdlg"><div class="pbox"><b id="pdTitle"></b><div class="pops"><button data-t="Danificado">Danificado</button><button data-t="Faltando">Faltando</button><button data-t="Manutenção">Manutenção</button></div><textarea id="pdObs" rows="3" placeholder="Observação (opcional)"></textarea><div class="pact"><button class="btn" id="pdCancel">Cancelar</button><button class="btn on" id="pdSave">Salvar pendência</button></div></div></div>`);
let pdItem=null,pdTipo="Danificado";
function openPend(id){if(!USER.canEdit){showBanner("warn","Seu perfil só pode ver o checklist. Para marcar itens, peça acesso ao Artur.");return;}
pdItem=id;pdTipo="Danificado";$("#pdTitle").textContent="Problema: "+itemName(id);$("#pdObs").value="";
document.querySelectorAll("#pendDlg .pops button").forEach(b=>b.classList.toggle("on",b.dataset.t===pdTipo));$("#pendDlg").classList.add("on");}
$("#pendDlg").addEventListener("click",e=>{const b=e.target.closest(".pops button");if(b){pdTipo=b.dataset.t;document.querySelectorAll("#pendDlg .pops button").forEach(x=>x.classList.toggle("on",x===b));}
if(e.target.id==="pendDlg"||e.target.id==="pdCancel")$("#pendDlg").classList.remove("on");});
$("#pdSave").addEventListener("click",async()=>{let obs=$("#pdObs").value.trim();
if(obs&&window.bzIA){const r=await bzIA({tipo:"pendencia",campos:{obs:obs},rotulos:{obs:"Observação"},contexto:pdTipo+": "+itemName(pdItem)});if(!r)return;obs=String(r.campos.obs||obs).trim();}
$("#pendDlg").classList.remove("on");setSync("wait");
try{PENDS=await gs("addPend",curShow,pdItem,etapa,pdTipo,obs);setSync("live");showBanner("info","Pendência registrada.");}
catch(err){setSync("off");showBanner("warn",(err&&err.message)||"Não foi possível salvar a pendência.");}
renderChecklist();});
/* Marcar todos de uma categoria: confirmação antes e desfazer depois */
document.body.insertAdjacentHTML("beforeend",`<div id="cfmDlg" class="pdlg" role="dialog" aria-modal="true" aria-labelledby="cfmT"><div class="pbox"><b id="cfmT"></b><div class="muted small" id="cfmS"></div><div class="pact"><button class="btn" id="cfmNo">Cancelar</button><button class="btn on" id="cfmOk">Marcar</button></div></div></div>`);
let cfmCat=null;
function ckCfm(cat){if(!USER.canEdit){showBanner("warn","Seu perfil só pode ver o checklist. Para marcar itens, peça acesso ao Artur.");return;}
const f=ITEMS.filter(i=>i.cat===cat&&!isCk(etapa,i.id));if(!f.length)return;cfmCat=cat;
$("#cfmT").textContent=`Marcar ${f.length===1?"1 item":"os "+f.length+" itens"} de ${cat} como conferidos?`;
$("#cfmS").textContent=`Só faça se você olhou tudo em ${ETAPA_LBL[etapa]}. Dá para desfazer logo depois.`;
$("#cfmOk").textContent=`Marcar ${f.length}`;$("#cfmDlg").classList.add("on");setTimeout(()=>$("#cfmNo").focus(),50);}
$("#cfmDlg").addEventListener("click",e=>{if(e.target.id==="cfmDlg"||e.target.id==="cfmNo"){$("#cfmDlg").classList.remove("on");cfmCat=null;}});
$("#cfmOk").addEventListener("click",()=>{$("#cfmDlg").classList.remove("on");const c=cfmCat;cfmCat=null;if(c)markAll(ITEMS.filter(i=>i.cat===c&&!isCk(etapa,i.id)).map(i=>i.id));});
let _undoT=null;
function ckUndo(sh,et,ids){const b=$("#ckBanner");clearTimeout(_undoT);
b.innerHTML=`<div class="banner info ckUn"><span>${ids.length} itens marcados.</span><button class="btn" id="undoBtn">Desfazer</button></div>`;
$("#undoBtn").addEventListener("click",async()=>{clearTimeout(_undoT);b.innerHTML="";const l=ids.filter(id=>{const m=marks[keyOf(sh,et,id)];return m&&m.checked;});
l.forEach(id=>{const k=keyOf(sh,et,id);marks[k]={checked:false,quem:"",quando:""};pending.add(k);});renderChecklist();setSync("wait");
try{const r=await Promise.all(l.map(id=>gs("setMark",sh,id,et)));r.forEach((m,n)=>{marks[keyOf(sh,et,l[n])]=m;});setSync("live");}
catch(err){setSync("off");showBanner("warn","Não consegui desfazer tudo. Confira a internet e os itens.");}
finally{l.forEach(id=>pending.delete(keyOf(sh,et,id)));renderChecklist();}});
_undoT=setTimeout(()=>{b.innerHTML=""},12000);}
async function resolvePend(row){setSync("wait");try{PENDS=await gs("resolvePend",row);setSync("live");}catch(err){setSync("off");showBanner("warn",(err&&err.message)||"Não foi possível atualizar a pendência.");}renderChecklist();}

async function toggleItem(itemId){
if(!USER.canEdit){showBanner("warn","Seu perfil só pode ver o checklist. Para marcar itens, peça acesso ao Artur.");return;}
const k=keyOf(curShow,etapa,itemId);
if(pending.has(k))return;
const prev=marks[k]; const checked=!(prev&&prev.checked);
marks[k]={checked,quem:checked?USER.nome:"",quando:checked?"agora":""};
renderChecklist(); pending.add(k); setSync("wait");
try{ marks[k]=await gs("setMark",curShow,itemId,etapa); setSync("live"); }
catch(err){ if(prev)marks[k]=prev;else delete marks[k]; setSync("off"); showBanner("warn",(err&&err.message)||"Não consegui salvar. Confira a internet e tente de novo."); }
finally{ pending.delete(k); renderChecklist(); renderAgenda(); }
}
function showBanner(kind,msg){$("#ckBanner").innerHTML=`<div class="banner ${kind}">${esc(msg)}</div>`;setTimeout(()=>{$("#ckBanner").innerHTML=""},6000);}
function setSync(state){const el=$("#sync");el.className="pill "+(state==="live"?"live":state==="off"?"off":"");el.textContent=state==="live"?"● ao vivo":state==="off"?"sem conexão":"salvando…";}

/* Atualiza marcações da equipe a cada 20 s */
async function refreshMarks(){
if(document.hidden||pending.size)return;
try{const m=await gs("getMarks");pending.forEach(k=>{if(marks[k])m[k]=marks[k]});marks=m;setSync("live");renderChecklist();renderAgenda();}
catch(e){setSync("off");}
}
setInterval(refreshMarks,20000);
document.addEventListener("visibilitychange",()=>{if(!document.hidden)refreshMarks();});

