// Início: show escolhido e agenda
// Parte da tela index.html (etapa 6: telas em módulos). Script comum: as partes dividem as mesmas variáveis globais
// e são carregadas na ordem em que aparecem na página.
/* ================= SHOW ================= */
function pickDefaultShow(){
{const L=ckShows();if(!L.find(s=>s.id===curShow)) curShow=(L.find(s=>s.date>=TODAY)||L[L.length-1]||{}).id;}
}
/* checklist só usado em voos: lista só os shows com voo (sem nenhum voo lançado, lista todos) */
window.bzTemVoo=function(id){try{return (JSON.parse(localStorage.getItem('bzd_voos')||'[]')||[]).some(function(v){return String(v.show_id)===String(id)&&v.meio!=='onibus'&&v.meio!=='van'})}catch(e){return false}};
function ckShows(){const L=SHOWS.filter(s=>bzTemVoo(s.id));return L.length?L:SHOWS}
addEventListener("bzvoos",()=>{try{if(SHOWS.length){const L=ckShows();if(!L.find(s=>s.id===curShow))curShow=(L.find(s=>s.date>=TODAY)||L[L.length-1]||{}).id;renderShowSel()}}catch(e){}});
function renderShowSel(){
$("#showSel").innerHTML=ckShows().map(s=>{const p=dParts(s.date);return `<option value="${esc(s.id)}" ${s.id===curShow?"selected":""}>${pad(p.dd)}/${pad(p.m)} ${p.dow} · ${esc(s.name)}</option>`}).join("");shPkUpd();
}
$("#showSel").addEventListener("change",e=>setShow(e.target.value));
function shPkUpd(){const s=SHOWS.find(x=>x.id===curShow),D=document.getElementById("shPkD");if(!D)return;if(!s){D.style.visibility="hidden";$("#shPkN").textContent="Nenhum show";$("#shPkS").textContent="";return;}D.style.visibility="";const p=dParts(s.date);D.querySelector("b").textContent=pad(p.dd);D.querySelector("i").textContent=MES[p.m-1];$("#shPkN").textContent=s.name;const n=ckShows().length-1;$("#shPkS").textContent=p.dow+(n>0?` · trocar show (${n} ${n>1?"outros":"outro"})`:"");}
function setShow(id){curShow=id;ls.set("bzd.show",id);renderShowSel();renderAgenda();renderChecklist();ckIrPendente();}
function ckIrPendente(){if(!ITEMS.length||!curShow)return;const e=ETAPAS.find(x=>progressFor(curShow,x).done<ITEMS.length)||ETAPAS[ETAPAS.length-1];if(e===etapa)return;etapa=e;document.querySelectorAll("#etapaSeg button").forEach(x=>x.classList.toggle("on",x.dataset.e===e));renderChecklist();}
window.ckIrPendente=ckIrPendente;

/* ================= AGENDA ================= */
function renderAgenda(){
let html="",lastM=null;
SHOWS.forEach(s=>{
const p=dParts(s.date);
if(p.m!==lastM){html+=`<div class="month">${MESF[p.m-1]||""} ${p.y}</div>`;lastM=p.m;}
const cls=["card","show"]; if(s.date<TODAY)cls.push("past"); if(s.date===TODAY)cls.push("today"); if(s.id===curShow)cls.push("sel");
const [nm,city]=s.name.includes(" – ")?s.name.split(" – "):[s.name,""];
const it=ITIN[s.id]; const prog=progressFor(s.id,"ida-origem");
html+=`<div class="${cls.join(" ")}" data-id="${esc(s.id)}"><div class="date"><b>${pad(p.dd)}</b><i>${p.dow}</i></div><div style="flex:1;min-width:0">
                                                                                                                                                                                                                                                                                                                                                                                                                                                <div class="t">${esc(nm)}</div><div class="muted small">${esc(city)}${s.date===TODAY?' · <b style="color:var(--destL)">HOJE</b>':""}</div>
                                                                                                                                                                                                                                                                                                                                                                                                                                                      ${prog.done?`<div class="small" style="margin-top:4px;color:${prog.done===prog.total?"var(--okc)":"var(--tx2)"}">Saída (ida/origem): ${prog.done}/${prog.total}</div>`:""}
                                                                                                                                                                                                                                                                                                                                                                                                                                                            ${it&&s.id===curShow?`<div class="itin"><div class="small muted">📍 ${esc(it.local)}</div>${it.dias.map(([d,rows])=>`<div class="d">${esc(d)}</div>${rows.map(([h,t])=>`<div class="r"><b>${esc(h)}</b><span>${esc(t)}</span></div>`).join("")}`).join("")}</div>`:(it?`<div class="small" style="color:var(--destL);margin-top:4px">Roteiro disponível · toque</div>`:"")}
                                                                                                                                                                                                                                                                                                                                                                                                                                                                </div></div>`;
});
html+=`<p class="muted small" style="margin-top:14px">Para mudar a agenda, use a aba Agenda do app.</p>`;
$("#agendaList").innerHTML=html||`<div class="card muted">Carregando…</div>`;
}
$("#agendaList").addEventListener("click",e=>{const c=e.target.closest(".show");if(c)setShow(c.dataset.id);});

