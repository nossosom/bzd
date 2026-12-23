// Início: partida da página
// Parte da tela index.html (etapa 6: telas em módulos). Script comum: as partes dividem as mesmas variáveis globais
// e são carregadas na ordem em que aparecem na página.
/* ================= BOOT ================= */
renderInput(); renderBandejas(); renderOutput(); renderRider(); renderAgenda(); renderChecklist(); go(curView);
setSync("wait"); $("#sync").textContent="carregando…";
gs("getData").then(d=>{
USER=d.user||USER;try{const _pm=JSON.parse(localStorage.getItem('bzd_perm')||'null');if(_pm&&(_pm.checklist||0)<2)USER.canEdit=false}catch(e){} ITEMS=d.items; SHOWS=d.shows.sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:0); CATS=[...new Set(ITEMS.map(i=>i.cat))]; marks=d.marks||{}; PENDS=d.pends||[];
pickDefaultShow(); renderShowSel(); renderAgenda(); renderChecklist(); if(!window._ckIni){window._ckIni=1;const e0=new URLSearchParams(location.search).get("etapa");if(ETAPAS.includes(e0)){etapa=e0;document.querySelectorAll("#etapaSeg button").forEach(x=>x.classList.toggle("on",x.dataset.e===e0));renderChecklist();}else ckIrPendente();} setSync("live");
if(!USER.canEdit&&!document.getElementById("ckRO")) $("#ckBanner").insertAdjacentHTML("beforebegin",`<div id="ckRO" class="ckRO">Só para consulta. Para marcar itens, peça acesso ao Artur.</div>`);
}).catch(err=>{ setSync("off"); $("#ckList").innerHTML=`<div class="banner warn">Não consegui carregar o checklist. Confira a internet e abra de novo. Se continuar, avise o Artur.<div class="small" style="margin-top:6px;opacity:.8">${esc(err&&err.message||err)}</div></div>`; });

