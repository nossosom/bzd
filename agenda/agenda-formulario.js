// Agenda: formulário técnico do contratante
// Parte da tela agenda.html (etapa 6: telas em módulos). Script comum: as partes dividem as mesmas variáveis globais
// e são carregadas na ordem em que aparecem na página.
function confQuando(iso){const d=new Date(iso);return isNaN(d)?'':String(d.getDate()).padStart(2,'0')+'/'+String(d.getMonth()+1).padStart(2,'0')+' às '+String(d.getHours()).padStart(2,'0')+'h'+String(d.getMinutes()).padStart(2,'0')}
const FORM_K=['locadora','tecnico','produtor'];
const FORM_DE={locadora:'do lado do som',tecnico:'da parte técnica',produtor:'da parte da produção'};
/* linha do formulário técnico dentro de Contatos do evento (Resumo): estado, respostas e o resto na folha */
function formLinha(s){const id=s.id;setTimeout(()=>formEstado(id),0);
  return `${s.form_novo?`<div class="bz-conf-novo"><span>O formulário técnico foi respondido em ${esc(confQuando(s.form_novo))}. A IA lê as respostas e mostra o que muda no show.</span><button type="button" class="btn" onclick="iaForm('${esc(id)}',this)">Ver com a IA</button></div>`:''}<div class="rsFl tap"${rsTap(1,`formFolha(${JSON.stringify(id)},0)`,'Formulário técnico: mandar, copiar ou cancelar o link')}><b>📋 Formulário técnico</b><span id="fe_${esc(id)}">a locadora, o técnico ou a produção preenche o que falta</span></div>`}
/* folha do formulário: escolhe para quem manda (pelo Mais, primeiro o show) */
function formShows(){const hj=new Date(Date.now()-108e5).toISOString().slice(0,10);return SHOWS.filter(x=>x.data>=hj&&!/EXCLU|CANCEL/i.test(x.status||'')).sort((a,b)=>a.data.localeCompare(b.data))}
function formFolha(id,doMais){if(!pode('agenda',2))return;const L=formShows();if(doMais===undefined)doMais=id?0:1;if(!id)id=(L[0]||{}).id;const s=SHOWS.find(x=>x.id===id);
  let d=$('cevSh');if(!d){d=document.createElement('div');d.id='cevSh';d.onclick=e=>{if(e.target===d)ctEvFechar()};document.body.appendChild(d)}
  if(!s){d.innerHTML=`<div class="bx" role="dialog" aria-label="Formulário técnico"><div class="tt">Formulário técnico</div><div class="sub">Nenhum show daqui para a frente.</div><button class="btn sec" style="margin-top:12px" onclick="ctEvFechar()">Fechar</button></div>`;d.style.display='flex';return}
  if(!CONT&&FORM_K.some(k=>cevIds(s.contatos_evento,k).length))carregarContatos().then(()=>{if($('fmBx')&&$('fmBx').dataset.id===id)formFolha(id,doMais)}).catch(()=>{});
  const Q=[];FORM_K.forEach(k=>cevIds(s.contatos_evento,k).forEach(cid=>{const c=cevCt(s,k,cid);if(c)Q.push({k,cid,c,rot:(CEV.find(x=>x[0]===k)||[])[1].replace(/\(a\)/g,'')})}));
  const dt=new Date(s.data+'T12:00:00').toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit',weekday:'short'});
  d.innerHTML=`<div class="bx" role="dialog" aria-label="Formulário técnico" id="fmBx" data-id="${esc(id)}"><div class="tt">Formulário técnico</div>
  ${doMais?`<label for="fmSh">Show</label><select id="fmSh" onchange="formFolha(this.value,1)">${(L.some(x=>x.id===id)?L:[s].concat(L)).map(x=>`<option value="${esc(x.id)}"${x.id===id?' selected':''}>${esc(new Date(x.data+'T12:00:00').toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit'}))} · ${esc(x.titulo||'')}</option>`).join('')}</select>`:`<div class="sub">${esc(s.titulo||'')} · ${esc(dt)}</div>`}
  <div class="sub" style="margin:8px 0 6px">Quem recebe vê só o que ainda falta da parte dele neste show e responde ali mesmo. Contatos, valores e o que é interno da equipe não aparecem.</div>
  <div class="fmL">${Q.length?Q.map(q=>`<div class="rsP"><div class="nm"><b>${esc(q.c.nome)}</b><span>${esc(q.rot)}</span></div><button type="button" class="btn fmEnv" onclick="${esc(`formMandar(${JSON.stringify(id)},${JSON.stringify(q.k)},${JSON.stringify(q.cid)},this)`)}">${ctTel(q.c.telefone)?'Mandar':'Compartilhar'}</button></div>`).join(''):`<div class="rsMu">Este show ainda não tem locadora, técnico ou produção nos contatos do evento. <button type="button" class="mini" onclick="${esc(`ctEvPapel(${JSON.stringify(id)})`)}">Pôr contato</button></div>`}</div>
  <button type="button" class="btn sec" style="margin-top:10px" onclick="${esc(`formPedir(${JSON.stringify(id)},this)`)}">Mandar para outra pessoa</button>
  <div class="bz-conf-est" id="fs_${esc(id)}" hidden></div>
  <div class="bz-conf-mini"><button type="button" class="mini" onclick="${esc(`formPedir(${JSON.stringify(id)},this,1)`)}">Copiar link</button><button type="button" class="mini bz-conf-x" id="fx_${esc(id)}" hidden onclick="${esc(`formCancelar(${JSON.stringify(id)},this)`)}">Cancelar link</button></div>
  <button class="btn sec" style="margin-top:12px" onclick="ctEvFechar()">Fechar</button></div>`;d.style.display='flex';formEstado(id)}
/* manda o link direto no WhatsApp da pessoa (o app não envia nada: só abre a conversa com o texto pronto) */
async function formMandar(id,k,cid,btn){const s=SHOWS.find(x=>x.id===id);if(!s)return;const c=cevCt(s,k,cid);const w=c?ctTel(c.telefone):'';const t0=btn&&btn.textContent;if(btn){btn.disabled=true;if(btn.classList.contains('fmEnv'))btn.textContent='Gerando…'}
  try{const j=await api('form_link',{id});const msg=formMsg(s,formUrl(id,j.t),k,c&&c.nome);formEstado(id);
    if(w)window.open('https://wa.me/'+w+'?text='+encodeURIComponent(msg),'_blank');else if(navigator.share)await navigator.share({text:msg}).catch(()=>{});else window.open('https://wa.me/?text='+encodeURIComponent(msg),'_blank')}
  catch(e){alert(e.message||'Não consegui gerar o link. Verifique a internet e tente de novo.')}finally{if(btn){btn.disabled=false;if(t0)btn.textContent=t0}}}

async function formEstado(id){try{const j=await api('form_estado',{id});const e=$('fe_'+id),f=$('fs_'+id),x=$('fx_'+id);
  if(e)e.textContent=j.cancelado?'link cancelado; ao mandar de novo sai um link novo':j.existe?'link ativo · toque para mandar, copiar ou cancelar':'a locadora, o técnico ou a produção preenche o que falta';
  if(f){f.hidden=!j.cancelado;f.textContent=j.cancelado?'Link cancelado. Quem tem o link antigo não consegue mais abrir; ao mandar de novo, sai um link novo.':''}if(x)x.hidden=!j.existe||j.cancelado}catch(e){}}
function formUrl(id,t){return location.origin+location.pathname.replace(/[^\/]*$/,'')+'confirmar.html?s='+encodeURIComponent(id)+'&t='+encodeURIComponent(t)}
function formMsg(s,url,k,nome){const d=new Date(s.data+'T12:00:00');const n=k==='locadora'?'':String(nome||'').replace(/\s*\(.*$/,'').trim().split(/\s+/)[0];/* locadora costuma estar salva com o nome da empresa */return 'Olá'+(n?', '+n:'')+'! Tudo bem? Para fecharmos a parte técnica do show do Benzadeus em '+d.getDate()+' de '+d.toLocaleDateString('pt-BR',{month:'long'})+' ('+(s.titulo||'show')+'), neste link você vê o que ainda falta '+(FORM_DE[k]||'da sua parte')+' e já pode responder por ali. Obrigado!\n'+url}
async function formPedir(id,btn,copiar){const s=SHOWS.find(x=>x.id===id);if(!s)return;const t0=btn&&btn.textContent;if(btn){btn.disabled=true;btn.textContent='Gerando link…'}
  try{const j=await api('form_link',{id});const url=formUrl(id,j.t);formEstado(id);
    if(copiar){await navigator.clipboard.writeText(url);if(btn){btn.textContent='Link copiado';window.bzFita&&bzFita(btn,'cola');setTimeout(()=>{btn.textContent=t0},1800)}return}
    const msg=formMsg(s,url);
    if(navigator.share)await navigator.share({text:msg}).catch(()=>{});else window.open('https://wa.me/?text='+encodeURIComponent(msg),'_blank')}
  catch(e){alert(e.message||'Não consegui gerar o link. Verifique a internet e tente de novo.')}finally{if(btn){btn.disabled=false;if(!copiar)btn.textContent=t0}}}
async function formCancelar(id,btn){if(!confirm('Cancelar o link do formulário técnico deste show? Quem já tem o link não vai mais conseguir abrir. Se precisar, é só mandar de novo: sai um link novo.'))return;btn.disabled=true;
  try{await api('form_cancelar',{id});await formEstado(id)}catch(e){alert(e.message||'Não consegui cancelar. Tente de novo.')}finally{btn.disabled=false}}
