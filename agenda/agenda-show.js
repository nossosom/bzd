// Agenda: tela do show (Resumo e Técnica)
// Parte da tela agenda.html (etapa 6: telas em módulos). Script comum: as partes dividem as mesmas variáveis globais
// e são carregadas na ordem em que aparecem na página.
let SHTAB={id:null,p:'res'};
/* Show aberto (29/12, pedido do Artur: levar o bilhete do Início para o resto do app): no topo o mesmo bilhete amarelo
   (status, nome, cidade, Data/Horário/Endereço, endereço por extenso e os equipamentos da casa); embaixo uma lista só,
   sem caixa dentro de caixa. Tocar no item edita (só quem edita a agenda). */
function abrirShow(id){const s=SHOWS.find(x=>x.id===id);if(!s)return;$('t-show').dataset.id=id;const ed=pode('agenda',2);
  $('t-show').innerHTML=`<div class="shTop shBil"><button class="bk" onclick="aba('agenda')">‹ Agenda</button>${shBilhete(s,ed)}</div>
<div class="shPane" data-p="res">
  ${alResumo(s)}
  <div class="shL" id="shInfo">
  ${rsHorarios(s,ed)}${rsCasa(s,ed)}${rsTecnica(s,ed)}${rsEndereco(s)}${ctEvHtml(s)}${rsViagem(s)}${ckCard(s.id)}${arqCard(s.id)}
  </div>
  <div class="rsAcs">${pode('lancar')?`<button type="button" class="btn rsIA" onclick="iaDoShow('${esc(s.id)}')">✨ Mandar para a IA</button>`:''}<button type="button" class="btn sec rtBt" onclick="bzRoteiro('${esc(s.id)}')">💬 Mandar no WhatsApp</button></div>
  <div class="rsFim">
  <div class="bzFim" data-id="${esc(s.id)}"></div>
  ${pode('agenda',3)?`<button class="btn sec shDel" onclick="excluirShow('${esc(s.id)}')">🗑️ Excluir show</button>`:''}
  </div>
</div>`;
  aba('show');SHTAB={id,p:'res'};legShow(s);arqCarregar(s.id)}
/* viagem do show: shows seguidos fora de Brasília, até 2 dias entre um e outro (mesma regra da Agenda e do Início) */
function shViagem(s){const fora=x=>ehShow(x)&&(c=>!!c&&!/bras[ií]lia/i.test(c))(cidadeDe(x));if(!fora(s))return null;
  const L=SHOWS.filter(ehShow).slice().sort((a,b)=>ordKey(a).localeCompare(ordKey(b)));let i=L.indexOf(s);if(i<0)return null;
  let a=i,b=i;while(a>0&&fora(L[a-1])&&entre(L[a-1].data,L[a].data)<=2)a--;while(b<L.length-1&&fora(L[b+1])&&entre(L[b].data,L[b+1].data)<=2)b++;
  return b>a?{n:b-a+1,pos:i-a+1,ult:L[b]}:null}
function shQuando(d){const h=new Date(Date.now()-3*36e5).toISOString().slice(0,10),n=entre(h,d);return n===0?'Hoje':n===1?'Amanhã':n>1?'Em '+n+' dias':n===-1?'Foi ontem':'Foi há '+(-n)+' dias'}
function shBilhete(s,ed){const T=BZD.textoShow,id=esc(s.id),lg=T.lugar(s),nm=T.nome(s),v=shViagem(s),E=eqEf(s),o=E.o;
  const bas=Object.keys(BZD_CAT.porNome({corpo:'SIM',multicabo:'SIM',mesa:'SIM'}));
  const ext=Object.keys(o).filter(k=>o[k]&&o[k]!=='NÃO'&&!bas.includes(k)).map(k=>o[k]==='SIM'?k:k+' '+o[k]);
  const hr=s.inicio?hF(s.inicio)+(s.fim?'–'+hF(s.fim):''):'';
  const loc=lg.local,lt=loc?esc(loc):'Endereço a confirmar'+(lg.cidade?' · '+esc(lg.cidade):'');
  const or=(s.origem==='app'?`<span class="bilOr" title="Criado no app: a Mídia Sonora não mexe neste show">criado no app</span>`:'')+(s.horario_manual?`<span class="bilOr" title="Horário mudado no app: a Mídia Sonora não muda o horário">horário do app</span>`:'');
  const vc=v?cidadeDe(v.ult):'';
  return BZD.bilhete({st:s.status||'A CONFIRMAR',rot:v?`Show ${v.pos} de ${v.n} da viagem`:shQuando(s.data),nome:nm.nome||s.titulo,casa:BZD.casaDifere(s)?BZD.casaNome(s):'',
    data:s.data,hr,cid:nm.cidade||lg.cidade,vg:v&&v.pos<v.n&&vc?{n:v.n-v.pos+1,ate:v.ult.data,cid:vc}:null,loc,wz:'a',extra:or,
    locLinha:`<span class="lc shLoc"><span class="tx${ed?' tap':''}"${rsTap(ed,`rsEd('${id}','loc')`,'Editar endereço')}>${lt}</span></span>`,
    eq3:BZD_CAT.porChave(o),ext,extTodos:true,
    tap:{st:` data-id="${id}"`,nome:ed?rsTap(1,`editar('${id}',0,1)`,'Editar nome, data e status do show'):'',
      hor:ed?rsTap(1,`rsEd('${id}','hor','rsI')`,'Editar horários'):'',sel:ed?rsTap(1,`editar('${id}',1)`,'Editar equipamentos do contratante'):''}})}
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
function rsCasa(s,ed){const id=esc(s.id),ci=window.bzCasaInfo?bzCasaInfo(s):null,nome=BZD.casaNome(s)||(ci?ci.nome:'');
  const sub=ci?(ci.n===1?'1 show da banda aqui':ci.n+' shows da banda aqui')+(ci.ultimo?' · último em '+ci.ultimo:' · primeira vez'):'';
  /* o nome já está no bilhete (no nome do show ou logo embaixo dele): aqui fica o histórico da casa e a ficha */
  return `<div class="rsR"><div class="rsK">Casa</div><div class="rsTx${ed?' tap':''}"${rsTap(ed,`rsEd('${id}','casa')`,'Editar o nome da casa de show')}>${nome?esc(sub||nome):`<span class="rsMu">Casa a definir${ed?'. Toque para pôr.':'.'}</span>`}</div>${ci?`<button type="button" class="rsLk" onclick="aba('contatos');bzAbrirCasa(${esc(JSON.stringify(ci.k))});scrollTo(0,0)">ficha da casa ›</button>`:''}</div>`}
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
function rsEndereco(s){
  return `<div class="rsR"><button type="button" class="rsLk" onclick="locTog()" aria-controls="locBox"><span id="locSeta">distância e trajetos</span> <span aria-hidden="true">›</span></button>
  <div id="locBox" class="hide"><div class="rsK">Deslocamento</div><div id="shLeg"><span class="sub">Calculando distância…</span></div>
  <div class="rsK">Trajetos</div><div id="shTraj"><div class="chips">${trajChips(s)}</div>
  <label for="tjDe">De</label><input id="tjDe" placeholder="Ex.: Aeroporto de Salvador, Minha localização…"><label for="tjPara">Para</label><input id="tjPara" placeholder="Ex.: hotel, local do show, endereço…">
  <button class="btn sec" onclick="calcTraj()">Calcular trajeto</button><div id="tjRes"></div></div></div></div>`}
/* os equipamentos que a casa tem ficam nos selos do bilhete; aqui o que a banda leva, as anotações e a ficha */
function rsTecnica(s,ed){const ci=window.bzCasaInfo?bzCasaInfo(s):null,o=eqEf(s).o,de=eqEf(s).de,M=mesasDe(o),id=esc(s.id);
  const tem=M.tem.concat(EQN.filter(n=>o[n]==='SIM'));
  const nao=M.nao.concat(EQN.filter(n=>o[n]==='NÃO').map(eqCurto));
  const N=rsNotas(s),fi=ci&&ci.daFicha?ci.daFicha:[],eqT=rsTap(ed,`editar('${id}',1)`,'Editar equipamentos do contratante'),txT=rsTap(ed,`rsEd('${id}','inf')`,'Editar informações técnicas');
  const vazio=!tem.length&&!nao.length&&!N.aqui.length&&!N.ant.length&&!fi.length;
  return `<div class="rsR"><div class="rsK">Informações técnicas</div>
  ${de?`<div class="rsMu rsDe">↺ Equipamentos do último show neste local (${rDt(de.data)}). Confira.</div>`:''}
  ${nao.length?`<div class="rsTx rsBx${ed?' tap':''}"${eqT}><small class="rsSm">A banda leva</small>${esc(nao.join(', '))}</div>`:''}
  ${N.aqui.length?`<div class="rsTx rsBx${ed?' tap':''}"${txT}>${N.aqui.map(x=>`<div>${esc(x)}</div>`).join('')}</div>`:''}
  ${N.ant.length?`<div class="rsTx rsAnt rsBx${ed?' tap':''}"${txT}><small>Do último show aqui</small>${N.ant.map(x=>`<div>${esc(x)}</div>`).join('')}</div>`:''}
  ${fi.length?`<div class="rsTx rsAnt"><small>Da ficha da casa</small>${fi.map(x=>`<div>${esc(x)}</div>`).join('')}</div>`:''}
  ${vazio?`<div class="rsMu rsBx${ed?' tap':''}"${eqT}>Nada informado ainda${ed?'. Toque para marcar os equipamentos.':'.'}</div>`:''}
  ${ci&&ci.guardar?`<button type="button" class="rsLk" onclick="bzFichaDoShow('${id}')">guardar na ficha da casa <span aria-hidden="true">›</span></button>`:''}</div>`}
function rsViagem(s){const ed=pode('agenda',2),id=esc(s.id),u=window.bzUfShow?bzUfShow(s):'',fora=!!u&&u!=='DF';
  if(!fora&&!s.hotel&&!s.transporte)return '';
  const lin=(rot,v,f)=>v||(ed&&fora)?`<div class="rsR"><div class="rsK">${rot}</div><div class="rsTx rsBx${ed?' tap':''}"${rsTap(ed,`rsEd('${id}','${f}')`,'Editar '+rot.toLowerCase())}>${v?esc(v):`<span class="rsMu">Toque para pôr o ${rot.toLowerCase()}.</span>`}</div></div>`:'';
  return `${fora?`<div class="rsR rsVia"><div class="rsK">Viagem</div><div class="rsViaV" data-id="${id}"><span class="rsMu">Carregando a viagem…</span></div></div>`:''}${lin('Hotel',s.hotel,'hot')}${lin('Transporte',s.transporte,'tra')}`}
/* tocar num item do Resumo: painel pequeno só com aquele campo; salvar grava o show inteiro como antes */
const RS_ED={casa:['Casa de show',s=>`<label for="rsC">Nome da casa de show</label><input id="rsC" maxlength="80" value="${esc(BZD.casaNome(s))}" placeholder="Ex.: Bahrein Comida de Boteco" enterkeyhint="done"><div class="sub rsDica">É o lugar. O nome do evento fica no topo do show e se edita tocando nele. A ficha da casa e o "último show na mesma casa" seguem este nome.</div>`,(s,o)=>{o.casa=$('rsC').value.trim().replace(/\s+/g,' ')}],
  hor:['Horários',s=>{const h=s.horarios||{},T=BZD.textoShow;return `<div class="rsDuo"><div><label for="rsI">Início do show</label><input id="rsI" placeholder="21h" value="${esc(s.inicio)}" enterkeyhint="next"></div><div><label for="rsF">Fim</label><input id="rsF" placeholder="23h" value="${esc(s.fim)}" enterkeyhint="next"></div></div><div class="rsHg">${T.CH.map(k=>`<div><label for="rsH_${k}">${esc(T.ROT[k])}</label><input id="rsH_${k}" placeholder="${k==='passagem'?'16h–17h':'18h'}" value="${esc(T.faixa(h[k]))}" enterkeyhint="next"></div>`).join('')}</div><div class="sub rsDica">Use 18h, 18h30 ou 16h–17h. Deixe em branco o que não tiver.</div>`},(s,o)=>{o.inicio=$('rsI').value.trim();o.fim=$('rsF').value.trim();const h={};BZD.textoShow.CH.forEach(k=>{const v=$('rsH_'+k).value.trim();if(v)h[k]=v});o.horarios=h}],
  loc:['Endereço',s=>`<label for="rsL">Endereço ou local</label><input id="rsL" value="${esc(s.local)}" placeholder="Rua, número, bairro, cidade" enterkeyhint="done">`,(s,o)=>{o.local=$('rsL').value.trim()}],
  hot:['Hotel',s=>`<label for="rsH">Hotel</label><input id="rsH" value="${esc(s.hotel||'')}" placeholder="Nome e endereço do hotel" enterkeyhint="done">`,(s,o)=>{o.hotel=$('rsH').value.trim()}],
  tra:['Transporte',s=>`<label for="rsT">Transporte</label><input id="rsT" value="${esc(s.transporte||'')}" placeholder="Van, voo, motorista, horário de saída…" enterkeyhint="done">`,(s,o)=>{o.transporte=$('rsT').value.trim()}],
  inf:['Informações técnicas',s=>`<label for="rsX">Informações do show</label><textarea id="rsX" class="rsXl">${esc(s.info||'')}</textarea><div class="sub rsDica">Os equipamentos do contratante (Sim e Não) se editam tocando neles.</div>`,(s,o)=>{o.info=$('rsX').value.trim()}]};
/* tocou numa plaquinha de horário: a folha abre já no campo dela (tocar na Montagem nunca cai no início do show) */
function rsCampo(e){const p=e&&e.target&&e.target.closest&&e.target.closest('[data-f]');return p?p.dataset.f:''}
function rsEd(id,k,foco){const s=SHOWS.find(x=>x.id===id),E=RS_ED[k];if(!s||!E||!pode('agenda',2))return;shBase(id);
  let d=$('cevSh');if(!d){d=document.createElement('div');d.id='cevSh';d.onclick=e=>{if(e.target===d)ctEvFechar()};document.body.appendChild(d)}
  d.innerHTML=`<div class="bx" role="dialog" aria-label="${esc(E[0])}"><div class="tt">${esc(E[0])}</div><div class="sub rsSubT">${esc(s.titulo)}</div>${E[1](s)}
  <div class="rsBot"><button class="btn sec" onclick="ctEvFechar()">Cancelar</button><button class="btn" id="rsSv" onclick="rsEdSalvar('${esc(id)}','${k}')">Salvar</button></div></div>`;
  d.style.display='flex';setTimeout(()=>{const fo=foco&&d.querySelector('#'+CSS.escape(foco)),f=fo||d.querySelector('input,textarea');if(f){f.focus();if(fo&&f.select&&f.tagName==='INPUT')f.select()}},60);
  d.querySelectorAll('input').forEach(i=>i.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();const t=[...d.querySelectorAll('input')],n=t[t.indexOf(i)+1];n?n.focus():rsEdSalvar(id,k)}}))}
async function rsEdSalvar(id,k){const s0=SHOWS.find(x=>x.id===id);if(!s0)return;let o={...s0};RS_ED[k][2](s0,o);normTit(o);
  const b=$('rsSv');if(b){b.disabled=true;b.innerHTML='<span class="spin"></span> Conferindo…'}
  try{const o2=await iaShow(s0,o);if(!o2){if(b){b.disabled=false;b.textContent='Salvar'}return}o=o2}catch(e){}
  if(b)b.innerHTML='<span class="spin"></span> Salvando…';
  try{await gravarShow(id,o,SH_ABERTO[id]);ctEvFechar();await carregar();abrirShow(id);brinde(RS_ED[k][0]+' salvo')}
  catch(e){if(b){b.disabled=false;b.textContent='Salvar'}alert(e instanceof TypeError?'Sem internet agora. Tente salvar quando o sinal voltar.':e.message)}}
/* show numa tela só, sem abas (21/12, pedido do Artur: "É só uma coisa só. Quanto menos, melhor"). shAba fica para
   quem pedia uma aba: só leva ao topo do show. */
function shFixo(){const h=document.querySelector('header');return h?h.getBoundingClientRect().height:0}
function shAba(){const tp=document.querySelector('#t-show .shTop');if(!tp)return;const y=tp.getBoundingClientRect().bottom+scrollY-shFixo();if(scrollY>y)scrollTo(0,y)}
function locTog(){const b=$('locBox');if(!b)return;const ab=b.classList.toggle('hide');const t=$('locSeta');if(t)t.textContent=ab?'distância e trajetos':'esconder distância e trajetos'}
async function excluirShow(id){const s=SHOWS.find(x=>x.id===id);if(!s)return;if(!confirm('Excluir o show "'+s.titulo+'" ('+s.data.split('-').reverse().join('/')+')? O show some da agenda de toda a equipe.'))return;try{await api('excluir_show',{id});SHOWS=SHOWS.filter(x=>x.id!==id);ls('bzd_cache',JSON.stringify(SHOWS));aba('agenda');render()}catch(e){alert(e instanceof TypeError?'Sem internet agora. Tente de novo quando o sinal voltar.':e.message)}}
