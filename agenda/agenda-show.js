// Agenda: tela do show (Resumo e Técnica)
// Parte da tela agenda.html (etapa 6: telas em módulos). Script comum: as partes dividem as mesmas variáveis globais
// e são carregadas na ordem em que aparecem na página.
let SHTAB={id:null,p:'res'};
function abrirShow(id){const s=SHOWS.find(x=>x.id===id);if(!s)return;$('t-show').dataset.id=id;const d=new Date(s.data+'T12:00:00');
  const dia=d.toLocaleDateString('pt-BR',{weekday:'long',day:'2-digit',month:'long',year:'numeric'});
  $('t-show').innerHTML=`<div class="shTop"><button class="bk" onclick="aba('agenda')">‹ Voltar à agenda</button>
  <h2${pode('agenda',2)?` class="tap"${rsTap(1,`editar('${esc(s.id)}',0,1)`,'Editar nome, data e status do show')}`:''}>${esc(s.titulo)}</h2>${BZD.casaDifere(s)?`<div class="shCasa">📍 ${esc(BZD.casaNome(s))}</div>`:''}<div class="shDt">${esc(dia)}${s.inicio?` · ${esc(hF(s.inicio))}${s.fim?'–'+esc(hF(s.fim)):''}`:''} <span class="chip ${esc(s.status)}" data-id="${esc(s.id)}" style="margin:0 0 0 4px;vertical-align:middle">${esc(s.status||'A CONFIRMAR')}</span></div>${shLoc(s,pode('agenda',2))}${shAlN(s)}</div>
<div class="shBar"><div class="shTabs" role="tablist"><button type="button" role="tab" data-p="res" onclick="shAba('res')">Resumo</button><button type="button" role="tab" data-p="tec" onclick="shAba('tec')">Técnica</button><button type="button" role="tab" data-p="mur" onclick="shAba('mur')">Mural</button></div></div>
<div class="shPane" data-p="res">
  ${alResumo(s)}
  ${rsCasa(s)}
  ${rsViagem(s)}
  <div class="rsAcs"><button type="button" class="btn sec rtBt" onclick="bzRoteiro('${esc(s.id)}')">💬 Mandar no WhatsApp</button></div>
  <div class="rsFim">
  <div class="bzFim" data-id="${esc(s.id)}"></div>
  ${pode('agenda',3)?`<button class="btn sec" style="margin-top:18px;color:var(--atc);border-color:var(--atc)" onclick="excluirShow('${esc(s.id)}')">🗑️ Excluir show</button>`:''}
  </div>
</div>
<div class="shPane" data-p="tec" id="shTec">
  ${window.bzFichaCard?bzFichaCard(s):''}
  ${tecAnot(s)}
  ${ckCard(s.id)}
  ${ultimoCard(s)}
</div>
<div class="shPane" data-p="mur"><div class="card"><div id="muLista"><span class="sub">Carregando…</span></div><div id="shMural">${muCampo(s.id)}</div></div></div>`;
  aba('show');shAba(SHTAB.id===id?SHTAB.p:'res');SHTAB.id=id;legShow(s);muLimpaArq();muCarregar(s.id)}
/* Resumo do show: 1) horários, 2) informações técnicas, 3) endereço, 4) casa, 5) contatos do evento */
/* montagem estimada: 2 h antes do show, só quando ninguém escreveu a montagem (nada é gravado) */
/* Resumo do show (16/12, pedido do Artur): tudo da casa num bloco só (horários, endereço com Waze, técnica e contatos)
   e a viagem com localizador e cartão à vista. Tocar no item edita (só quem edita a agenda); sem botões "Editar X". */
/* tocável que edita: botão para o leitor de tela, lido pelo próprio conteúdo (o horário, o endereço), nunca por um rótulo
   que esconde o que está escrito. rot fica só como dica para quem passa o mouse. */
function rsTap(ok,js,rot){return ok?` role="button" tabindex="0" data-tap onclick="${esc(js)}" title="${esc(rot)}"`:''}
function rsNotas(s){const p=String(s.info||'').split(/—\s*Do último show aqui[^\n]*\n?/i);
  const ok=l=>{const x=l.replace(/^\[[^\]]*\]\s*/,'').replace(/^[-•*]\s*/,'').trim();if(!x)return '';
    if(/^(status|cidade|local|endere[çc]o|data|show|contatos?|contato t[ée]cnico da casa)\s*:/i.test(x))return '';
    if(/^(do mural\b|📋|—|equipamentos do contratante|o que a casa tem)/i.test(x))return '';
    if(/^(pratos|gerador)\s*:\s*(sim|n[ãa]o)\s*$/i.test(x))return '';
    if(BZD.textoShow.linhasHorario(x).length||fonesDe(x).length)return '';return x};
  const li=t=>{const v=new Set();return String(t||'').split('\n').map(ok).filter(x=>{const k=x.toLowerCase();if(!x||v.has(k))return false;v.add(k);return true})};
  return {aqui:li(p[0]),ant:li(p.slice(1).join('\n'))}}
function rsCasa(s){const ed=pode('agenda',2),id=esc(s.id),ci=window.bzCasaInfo?bzCasaInfo(s):null;
  const nome=BZD.casaNome(s)||(ci?ci.nome:'');
  const sub=ci?(ci.n===1?'1 show da banda aqui':ci.n+' shows da banda aqui')+(ci.ultimo?' · último em '+ci.ultimo:' · primeira vez'):'';
  return `<div class="sec">Casa de show</div><div class="card rsB" id="shInfo">
  <div class="rsR rsTopo"><div class="rsCn${ed?' tap':''}"${rsTap(ed,`rsEd('${id}','casa')`,'Editar o nome da casa de show')}>${nome?esc(nome):`<span class="rsMu">Casa a definir${ed?'. Toque para pôr.':'.'}</span>`}</div>${sub?`<div class="rsMu">${esc(sub)}</div>`:''}${ci?`<button type="button" class="rsLk" onclick="aba('contatos');bzAbrirCasa(${esc(JSON.stringify(ci.k))});scrollTo(0,0)">ficha da casa ›</button>`:''}</div>
  ${rsHorarios(s,ed)}${rsEndereco(s)}${rsTecnica(s,ed,ci)}${ctEvHtml(s)}</div>`}
/* "Montagem às 18h30", "Passagem de som: 17h" viram plaquinhas; o resto fica em linha */
const RS_PL=/^(montagem|passagem de som|soundcheck|chegada(?: da equipe| da banda)?|entrada|abertura(?: dos port[õo]es)?|jantar|almo[çc]o)\s*(?:[:\-–]|[àa]s|as)?\s*(\d{1,2}(?:[:hH]\d{2})?\s*h?)\s*$/i;
/* horários: show, chegada/montagem/passagem/abertura (campos do show) e o que sobrou de horário no texto.
   Linha do texto que dá outro horário de show aparece como aviso: a tela não escolhe qual vale. */
function rsHorarios(s,ed){const T=BZD.textoShow,cf=T.conflito(s),md=T.madrugada(s),mo=T.montagem(s),sh=s.inicio?esc(hF(s.inicio))+(s.fim?'–'+esc(hF(s.fim)):''):'';
  const pl=[];if(sh)pl.push(`<span class="rsHp" data-f="rsI"><small>Show</small><b>${sh}</b></span>`);
  T.campos(s).forEach(c=>pl.push(`<span class="rsHp" data-f="rsH_${esc(c.k)}"><small>${esc(c.rot)}</small><b>${esc(c.v)}</b></span>`));
  if(mo&&mo.est)pl.push(`<span class="rsHp est" data-f="rsH_montagem"><small>Montagem</small><b>${esc(mo.v)}</b><i>estimada</i></span>`);
  const L=T.linhasHorario(s.info).filter(x=>{if(cf&&x===cf.replace(/^\[[^\]]*\]\s*/,'').replace(/^[-•]\s*/,'').trim())return false;const m=x.match(RS_PL);if(!m)return true;const r=m[1].charAt(0).toUpperCase()+m[1].slice(1).toLowerCase();pl.push(`<span class="rsHp"><small>${esc(r)}</small><b>${esc(hF(m[2].replace(/\s/g,'')))}</b></span>`);return false});
  return `<div class="rsR"><div class="rsK">Horários</div><div class="rsBx${ed?' tap':''}"${rsTap(ed,`rsEd('${esc(s.id)}','hor',rsCampo(event))`,'Editar horários')}>${pl.length?`<div class="rsHs">${pl.join('')}</div>`:''}${md?`<div class="rsHl">${esc(md.charAt(0).toUpperCase()+md.slice(1))}</div>`:''}${L.map(x=>`<div class="rsHl">${esc(x)}</div>`).join('')}${cf?`<div class="rsHl rsCf">⚠ O texto do show diz outro horário: ${esc(cf)}</div>`:''}${!pl.length&&!L.length?`<div class="rsMu">Horário a definir${ed?'. Toque para pôr.':'.'}</div>`:''}</div></div>`}
/* começo do Resumo: endereço e Waze à vista, sem rolar (o endereço se edita na Casa de show) */
/* Waze só com endereço de verdade: "São Paulo/SP" sozinho leva ao centro da cidade */
function shLoc(s,ed){const lg=BZD.textoShow.lugar(s),loc=lg.local,qy=encodeURIComponent(loc);
  return `<div class="shLoc"><span class="tx${ed?' tap':''}"${rsTap(ed,`rsEd('${esc(s.id)}','loc')`,'Editar endereço')}>${loc?esc(loc):'Endereço a confirmar'+(lg.cidade?' · '+esc(lg.cidade):'')}</span>${loc?`<a class="rsWz" href="https://waze.com/ul?q=${qy}&navigate=yes" target="_blank" rel="noopener" aria-label="Abrir ${esc(loc||'o local')} no Waze"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2.5c5 0 9 3.6 9 8.1 0 3-1.8 5.6-4.5 7l-.2.1a2.3 2.3 0 0 1-4.4.6H10a2.3 2.3 0 0 1-4.5-.4A6.7 6.7 0 0 1 3 13.2c.6 0 1-.5 1-1.1v-1.4C4 6.2 7.6 2.5 12 2.5Zm-2.6 6a1 1 0 1 0 0 2 1 1 0 0 0 0-2Zm5.2 0a1 1 0 1 0 0 2 1 1 0 0 0 0-2Zm-5.5 4a.6.6 0 0 0-.5.9 4 4 0 0 0 6.8 0 .6.6 0 0 0-1-.6 2.8 2.8 0 0 1-4.8 0 .6.6 0 0 0-.5-.3Z"/></svg>Waze</a>`:''}</div>`}
function rsEndereco(s){
  return `<div class="rsR"><button type="button" class="rsLk" onclick="locTog()" aria-controls="locBox"><span id="locSeta">distância e trajetos</span> <span aria-hidden="true">›</span></button>
  <div id="locBox" class="hide" style="margin:6px 0 4px"><div class="rsK" style="margin-top:8px">Deslocamento</div><div id="shLeg"><span class="sub">Calculando distância…</span></div>
  <div class="rsK" style="margin-top:12px">Trajetos</div><div id="shTraj"><div class="chips" style="flex-wrap:wrap;margin-top:0">${trajChips(s)}</div>
  <label>De</label><input id="tjDe" placeholder="Ex.: Aeroporto de Salvador, Minha localização…"><label>Para</label><input id="tjPara" placeholder="Ex.: hotel, local do show, endereço…">
  <button class="btn sec" onclick="calcTraj()">Calcular trajeto</button><div id="tjRes"></div></div></div></div>`}
function rsTecnica(s,ed,ci){const o=eqEf(s).o,de=eqEf(s).de,M=mesasDe(o),id=esc(s.id);
  const tem=M.tem.map(esc).concat(EQN.filter(n=>o[n]==='SIM').map(esc));
  const nao=M.nao.concat(EQN.filter(n=>o[n]==='NÃO').map(eqCurto));
  const N=rsNotas(s),fi=ci&&ci.daFicha?ci.daFicha:[],eqT=rsTap(ed,`editar('${id}',1)`,'Editar equipamentos do contratante'),txT=rsTap(ed,`rsEd('${id}','inf')`,'Editar informações técnicas');
  const vazio=!tem.length&&!nao.length&&!N.aqui.length&&!N.ant.length&&!fi.length;
  return `<div class="rsR"><div class="rsK">Informações técnicas</div>
  ${de?`<div class="rsMu" style="color:var(--destL);margin-bottom:6px">↺ Do último show neste local (${rDt(de.data)}). Confira.</div>`:''}
  ${tem.length?`<div class="eqv rsEq${ed?' tap':''}"${eqT}>${tem.map(x=>`<span class="s">✓ ${x}</span>`).join('')}</div>`:''}
  ${nao.length?`<div class="rsMu rsBx${ed?' tap':''}"${eqT} style="margin-top:6px">A banda leva: ${esc(nao.join(', '))}</div>`:''}
  ${N.aqui.length?`<div class="rsTx rsBx${ed?' tap':''}"${txT}>${N.aqui.map(x=>`<div>${esc(x)}</div>`).join('')}</div>`:''}
  ${N.ant.length?`<div class="rsTx rsAnt rsBx${ed?' tap':''}"${txT}><small>Do último show aqui</small>${N.ant.map(x=>`<div>${esc(x)}</div>`).join('')}</div>`:''}
  ${fi.length?`<div class="rsTx rsAnt"><small>Da ficha da casa</small>${fi.map(x=>`<div>${esc(x)}</div>`).join('')}</div>`:''}
  ${vazio?`<div class="rsMu rsBx${ed?' tap':''}"${eqT}>Nada informado ainda${ed?'. Toque para marcar os equipamentos.':'.'}</div>`:''}
  ${ci&&ci.guardar?`<button type="button" class="rsLk" onclick="bzFichaDoShow('${id}')">guardar na ficha da casa <span aria-hidden="true">›</span></button>`:''}</div>`}
function rsViagem(s){const ed=pode('agenda',2),id=esc(s.id),u=window.bzUfShow?bzUfShow(s):'',fora=!!u&&u!=='DF';
  if(!fora&&!s.hotel&&!s.transporte)return '';
  const lin=(rot,v,f)=>v||(ed&&fora)?`<div class="rsR"><div class="rsK">${rot}</div><div class="rsTx rsBx${ed?' tap':''}"${rsTap(ed,`rsEd('${id}','${f}')`,'Editar '+rot.toLowerCase())}>${v?esc(v):`<span class="rsMu">Toque para pôr o ${rot.toLowerCase()}.</span>`}</div></div>`:'';
  return `<div class="sec">Viagem</div><div class="card rsB rsVia">${fora?`<div class="rsR rsViaV" data-id="${id}"><span class="rsMu">Carregando a viagem…</span></div>`:''}${lin('Hotel',s.hotel,'hot')}${lin('Transporte',s.transporte,'tra')}</div>`}
/* tocar num item do Resumo: painel pequeno só com aquele campo; salvar grava o show inteiro como antes */
const RS_ED={casa:['Casa de show',s=>`<label for="rsC">Nome da casa de show</label><input id="rsC" maxlength="80" value="${esc(BZD.casaNome(s))}" placeholder="Ex.: Bahrein Comida de Boteco" enterkeyhint="done"><div class="sub" style="font-size:13px;margin-top:6px">É o lugar. O nome do evento fica no topo do show e se edita tocando nele. A ficha da casa e o "último show na mesma casa" seguem este nome.</div>`,(s,o)=>{o.casa=$('rsC').value.trim().replace(/\s+/g,' ')}],
  hor:['Horários',s=>{const h=s.horarios||{},T=BZD.textoShow;return `<div style="display:flex;gap:8px"><div style="flex:1"><label for="rsI">Início do show</label><input id="rsI" placeholder="21h" value="${esc(s.inicio)}" enterkeyhint="next"></div><div style="flex:1"><label for="rsF">Fim</label><input id="rsF" placeholder="23h" value="${esc(s.fim)}" enterkeyhint="next"></div></div><div class="rsHg">${T.CH.map(k=>`<div><label for="rsH_${k}">${esc(T.ROT[k])}</label><input id="rsH_${k}" placeholder="${k==='passagem'?'16h–17h':'18h'}" value="${esc(T.faixa(h[k]))}" enterkeyhint="next"></div>`).join('')}</div><div class="sub" style="font-size:13px;margin-top:6px">Use 18h, 18h30 ou 16h–17h. Deixe em branco o que não tiver.</div>`},(s,o)=>{o.inicio=$('rsI').value.trim();o.fim=$('rsF').value.trim();const h={};BZD.textoShow.CH.forEach(k=>{const v=$('rsH_'+k).value.trim();if(v)h[k]=v});o.horarios=h}],
  loc:['Endereço',s=>`<label for="rsL">Endereço ou local</label><input id="rsL" value="${esc(s.local)}" placeholder="Rua, número, bairro, cidade" enterkeyhint="done">`,(s,o)=>{o.local=$('rsL').value.trim()}],
  hot:['Hotel',s=>`<label for="rsH">Hotel</label><input id="rsH" value="${esc(s.hotel||'')}" placeholder="Nome e endereço do hotel" enterkeyhint="done">`,(s,o)=>{o.hotel=$('rsH').value.trim()}],
  tra:['Transporte',s=>`<label for="rsT">Transporte</label><input id="rsT" value="${esc(s.transporte||'')}" placeholder="Van, voo, motorista, horário de saída…" enterkeyhint="done">`,(s,o)=>{o.transporte=$('rsT').value.trim()}],
  inf:['Informações técnicas',s=>`<label for="rsX">Informações do show</label><textarea id="rsX" style="min-height:220px">${esc(s.info||'')}</textarea><div class="sub" style="font-size:13px;margin-top:6px">Os equipamentos do contratante (Sim e Não) se editam tocando neles.</div>`,(s,o)=>{o.info=$('rsX').value.trim()}]};
/* tocou numa plaquinha de horário: a folha abre já no campo dela (tocar na Montagem nunca cai no início do show) */
function rsCampo(e){const p=e&&e.target&&e.target.closest&&e.target.closest('[data-f]');return p?p.dataset.f:''}
function rsEd(id,k,foco){const s=SHOWS.find(x=>x.id===id),E=RS_ED[k];if(!s||!E||!pode('agenda',2))return;shBase(id);
  let d=$('cevSh');if(!d){d=document.createElement('div');d.id='cevSh';d.onclick=e=>{if(e.target===d)ctEvFechar()};document.body.appendChild(d)}
  d.innerHTML=`<div class="bx" role="dialog" aria-label="${esc(E[0])}"><div class="tt">${esc(E[0])}</div><div class="sub" style="margin-bottom:4px">${esc(s.titulo)}</div>${E[1](s)}
  <div style="display:flex;gap:8px;margin-top:14px"><button class="btn sec" style="flex:1" onclick="ctEvFechar()">Cancelar</button><button class="btn" id="rsSv" style="flex:2" onclick="rsEdSalvar('${esc(id)}','${k}')">Salvar</button></div></div>`;
  d.style.display='flex';setTimeout(()=>{const fo=foco&&d.querySelector('#'+CSS.escape(foco)),f=fo||d.querySelector('input,textarea');if(f){f.focus();if(fo&&f.select&&f.tagName==='INPUT')f.select()}},60);
  d.querySelectorAll('input').forEach(i=>i.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();const t=[...d.querySelectorAll('input')],n=t[t.indexOf(i)+1];n?n.focus():rsEdSalvar(id,k)}}))}
async function rsEdSalvar(id,k){const s0=SHOWS.find(x=>x.id===id);if(!s0)return;let o={...s0};RS_ED[k][2](s0,o);normTit(o);
  const b=$('rsSv');if(b){b.disabled=true;b.innerHTML='<span class="spin"></span> Conferindo…'}
  try{const o2=await iaShow(s0,o);if(!o2){if(b){b.disabled=false;b.textContent='Salvar'}return}o=o2}catch(e){}
  if(b)b.innerHTML='<span class="spin"></span> Salvando…';
  try{await gravarShow(id,o,SH_ABERTO[id]);ctEvFechar();await carregar();abrirShow(id);brinde(RS_ED[k][0]+' salvo')}
  catch(e){if(b){b.disabled=false;b.textContent='Salvar'}alert(e instanceof TypeError?'Sem internet agora. Tente salvar quando o sinal voltar.':e.message)}}
/* aba Técnica: o texto inteiro do show, como foi escrito (o Resumo mostra só o que importa num golpe de vista) */
function tecAnot(s){const ed=pode('agenda',2),tx=String(s.info||'').trim();if(!tx&&!ed)return '';
  return `<div class="sec">Anotações do show</div><div class="card"><div class="txi rsBx${ed?' tap':''}"${rsTap(ed,`rsEd('${esc(s.id)}','inf')`,'Editar anotações do show')}>${tx?esc(tx):'<span class="sub">Nada escrito ainda. Toque para escrever.</span>'}</div>${s.atualizado_por?`<div class="sub" style="margin-top:8px;font-size:13px">Última mudança por ${esc(s.atualizado_por)}</div>`:''}</div>`}
/* altura do que fica preso no topo ao rolar o show: cabeçalho do app e as abas (o resto do topo do show rola junto) */
function shFixo(soCab){const h=document.querySelector('header'),b=document.querySelector('#t-show .shBar');return (h?h.getBoundingClientRect().height:0)+(!soCab&&b?b.offsetHeight:0)}
function shAba(p){const t=$('t-show');if(!t)return;if(p==='con')p='res';if(p==='pas')p='mur';if(p==='mur'&&!pode('mural')&&!pode('agenda'))p='res';SHTAB.p=p;t.dataset.aba=p;t.querySelectorAll('.shPane').forEach(x=>x.classList.toggle('hide',x.dataset.p!==p));t.querySelectorAll('.shTabs button').forEach(b=>{const on=b.dataset.p===p;b.classList.toggle('on',on);b.setAttribute('aria-selected',on)});const tp=t.querySelector('.shTop');if(tp){const y=tp.getBoundingClientRect().bottom+scrollY-shFixo(1);if(scrollY>y)scrollTo(0,y)}if(p==='mur'&&window.muFim)muFim()}
function locTog(){const b=$('locBox');if(!b)return;const ab=b.classList.toggle('hide');const t=$('locSeta');if(t)t.textContent=ab?'distância e trajetos':'esconder distância e trajetos'}
async function excluirShow(id){const s=SHOWS.find(x=>x.id===id);if(!s)return;if(!confirm('Excluir o show "'+s.titulo+'" ('+s.data.split('-').reverse().join('/')+')? O show some da agenda de toda a equipe.'))return;try{await api('excluir_show',{id});SHOWS=SHOWS.filter(x=>x.id!==id);ls('bzd_cache',JSON.stringify(SHOWS));aba('agenda');render()}catch(e){alert(e instanceof TypeError?'Sem internet agora. Tente de novo quando o sinal voltar.':e.message)}}
