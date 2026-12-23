// Início: etapas, estado, checklist no servidor e navegação
// Parte da tela index.html (etapa 6: telas em módulos). Script comum: as partes dividem as mesmas variáveis globais
// e são carregadas na ordem em que aparecem na página.
const ETAPAS=["ida-origem","ida-destino","volta-origem","volta-destino"];
const ETAPA_LBL={"ida-origem":"Ida · Origem","ida-destino":"Ida · Destino","volta-origem":"Volta · Origem","volta-destino":"Volta · Destino"};
const normEtapa=e=>(!e||e==="ida")?"ida-origem":(e==="volta"?"volta-origem":e);
/* ================= ESTADO ================= */
let SHOWS=[], ITEMS=[], CATS=[], PENDS=[];
let marks={};                 // "show__etapa__item" -> {checked, quem, quando}
let curShow=(function(){try{return new URLSearchParams(location.search).get("show")}catch(e){return null}})()||ls.get("bzd.show",null), etapa="ida-origem", onlyPend=true;
let USER={email:"",nome:"",canEdit:false};
const pending=new Set();
const BZD_COD=(()=>{try{return localStorage.getItem('bzd_cod')}catch(e){return null}})();try{var _v=localStorage.getItem('bzd.view')||'';if(/agenda/.test(_v))localStorage.removeItem('bzd.view')}catch(e){}if(!BZD_COD){location.replace('agenda.html');}/* checklist: cada pedido tem nome próprio no servidor (etapa 7). A fila do modo sem sinal guarda {fn,args}; ckPedido traduz. */
const CK_ACAO={getData:a=>({acao:'checklist_dados'}),getMarks:a=>({acao:'checklist_marcas'}),getAgenda:a=>({acao:'agenda_google'}),setMark:a=>({acao:'checklist_marcar',show_id:a[0],item_id:a[1],etapa:a[2]}),setMarksOn:a=>({acao:'checklist_marcar_todos',show_id:a[0],itens:a[1],etapa:a[2]}),addPend:a=>({acao:'pendencia_nova',show_id:a[0],item_id:a[1],etapa:a[2],tipo:a[3],obs:a[4]}),resolvePend:a=>({acao:'pendencia_resolver',id:a[0]})};
function ckPedido(fn,args,op){const{acao,...d}=CK_ACAO[fn](args||[]);return BZD.chamar('bzd',acao,d,{codigo:BZD_COD,...(op||{})}).then(j=>j.r,e=>{if(e.codigoInvalido)location.replace('agenda.html');throw e})}
const _gsNet=(fn,args)=>ckPedido(fn,args);
/* leituras do checklist com limite de 10 s: com sinal fraco abrem a cópia guardada (setMark e outras gravações nunca têm limite) */
const _gsNetW=_gsNet;const _gsNetR=(fn,args)=>ckPedido(fn,args,{limite:10000});
function _lsg(k,d){try{const v=JSON.parse(localStorage.getItem(k));return v==null?d:v}catch(e){return d}}function _lss(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}
const GS_R={getData:1,getMarks:1,getAgenda:1},GS_W={setMark:1,setMarksOn:1,addPend:1,resolvePend:1};
function _gsLocal(fn,a){let r=PENDS;if(fn==='setMark')r=marks[keyOf(a[0],a[2],a[1])]||{checked:false,quem:'',quando:''};else if(fn==='setMarksOn'){r={};a[1].forEach(id=>{r[id]=marks[keyOf(a[0],a[2],id)]||{checked:true,quem:USER.nome,quando:'pendente'}})}
  setTimeout(()=>{_lss('bzd.off.getMarks',marks);const d=_lsg('bzd.off.getData',null);if(d){d.marks=marks;d.pends=PENDS;_lss('bzd.off.getData',d)}},0);return r}
const gs=async(fn,...args)=>{try{const r=await (GS_R[fn]?_gsNetR:_gsNetW)(fn,args);if(GS_R[fn])_lss('bzd.off.'+fn,r);return r}catch(e){if(!(e instanceof TypeError))throw e;
  if(GS_R[fn]){const c=_lsg('bzd.off.'+fn,null);if(c!==null){document.body.classList.add('bzd-off');return c}throw e}
  if(GS_W[fn]){const f=_lsg('bzd.fila',[]);f.push({fn,args});_lss('bzd.fila',f);document.body.classList.add('bzd-off');return _gsLocal(fn,args)}throw e}};
let _syn=false;async function syncFila(){if(_syn||!navigator.onLine)return;let f=_lsg('bzd.fila',[]);if(!f.length){document.body.classList.remove('bzd-off');return}_syn=true;
  try{while(f.length){try{await _gsNet(f[0].fn,f[0].args)}catch(e){if(e instanceof TypeError)break}f.shift();_lss('bzd.fila',f)}}finally{_syn=false}
  if(!f.length){document.body.classList.remove('bzd-off');try{refreshMarks()}catch(e){}}}
addEventListener('online',syncFila);setTimeout(syncFila,2500);setInterval(syncFila,30000);

/* ================= NAVEGAÇÃO ================= */
var ZDEF=0.86, zc=0.86, zTimer=0;
function setZ(z,show){var old=zc;zc=Math.max(0.8,Math.min(2.6,z));document.documentElement.style.setProperty("--z",zc);
if(old!==zc&&curView!=="home"){window.scrollTo(0,window.scrollY*zc/old);}
var t=document.getElementById("zTip");if(show&&t){t.textContent=Math.round(zc/ZDEF*100)+"%";t.classList.add("on");clearTimeout(zTimer);zTimer=setTimeout(function(){t.classList.remove("on")},700);}}
(function(){var pd=0,pz=1,m=document.querySelector("main");
function dist(t){return Math.hypot(t[0].clientX-t[1].clientX,t[0].clientY-t[1].clientY);}
m.addEventListener("touchstart",function(e){if(e.touches.length===2&&curView!=="home"){pd=dist(e.touches);pz=zc;}},{passive:true});
m.addEventListener("touchmove",function(e){if(e.touches.length===2&&pd){e.preventDefault();setZ(pz*dist(e.touches)/pd,true);}},{passive:false});
m.addEventListener("touchend",function(e){if(e.touches.length<2)pd=0;},{passive:true});
document.body.insertAdjacentHTML("beforeend","<div id=\"zTip\"></div>");})();
const VIEWS=["home","agenda","checklist","input","bandejas","output","rider"];
let curView=(location.hash||"").slice(1).replace(/[^a-z]/g,"")||"home";
function go(v){
if(!VIEWS.includes(v))v="home"; setZ(ZDEF); document.body.classList.toggle("is-home",v==="home"); curView=v; ls.set("bzd.view",v);
VIEWS.forEach(x=>$("#v-"+x).classList.toggle("on",x===v));{const h1=document.querySelector(".brand h1");if(h1)h1.textContent={home:"Início",agenda:"Agenda",checklist:"Checklist",input:"Rider",bandejas:"Rider",output:"Rider",rider:"Rider"}[v]||"Início";}
document.querySelectorAll("nav a").forEach(a=>a.classList.toggle("on",a.dataset.v===v));
$(".showpick").style.display=(v==="agenda"||v==="checklist")?"flex":"none";
window.scrollTo(0,0);
}
document.querySelectorAll("nav a").forEach(a=>a.addEventListener("click",e=>{if(!a.dataset.v)return;e.preventDefault();go(a.dataset.v);}));
document.querySelectorAll(".tile").forEach(a=>a.addEventListener("click",e=>{if(!a.dataset.v)return;e.preventDefault();go(a.dataset.v);}));
$("#backHome").addEventListener("click",e=>{e.preventDefault();go("home");});{const ni=document.getElementById("navIni");if(ni)ni.addEventListener("click",e=>{e.preventDefault();go("home");});}

