// Agenda: alertas de exceção do show
// Parte da tela agenda.html (etapa 6: telas em módulos). Script comum: as partes dividem as mesmas variáveis globais
// e são carregadas na ordem em que aparecem na página.
/* ===== Alertas de exceção do show (algo fora do normal: alguém não vai, troca de função…) ===== */
let ALEQ=(()=>{try{return JSON.parse(ls('bzd_eqn')||'[]')}catch(e){return []}})(),AL_ED=null;
const AL_NV={critico:['🚨','Crítico'],aviso:['⚠️','Aviso']};
/* alerta só vale até o dia do show; no dia seguinte some (o banco também limpa às 6h) */
function alPassou(s){return !!(s&&s.data&&s.data<new Date(Date.now()-108e5).toISOString().slice(0,10))}
function alLista(s){if(alPassou(s))return [];const l=(s&&Array.isArray(s.alertas)?s.alertas:[]).filter(a=>a&&a.texto);return l.slice().sort((a,b)=>(a.nivel==='critico'?0:1)-(b.nivel==='critico'?0:1))}
function alEu(a){return !!(EU&&EU.nome&&(a.quem||[]).includes(EU.nome))}
/* linha curta no card da agenda */
function alCard(s){const l=alLista(s);if(!l.length)return '';const a=l[0],eu=l.some(alEu);
  return `<div class="alc ${a.nivel==='critico'?'crit':'avi'}" role="note" aria-label="Alerta: ${esc(a.texto)}"><span class="ali" aria-hidden="true">${AL_NV[a.nivel==='critico'?'critico':'aviso'][0]}</span><span class="alx">${esc(a.texto)}</span>${l.length>1?`<span class="alm">+${l.length-1}</span>`:''}${eu?'<span class="alv">você</span>':''}</div>`}
/* faixa no topo da tela do show */
function alShow(s){const l=alLista(s),ed=pode('agenda',2)&&!alPassou(s);if(!l.length&&!ed)return '';
  const quem=a=>(a.quem||[]).length?`<div class="alq">Afeta: ${a.quem.map(n=>n===(EU&&EU.nome)?`<b class="alv">você (${esc(n)})</b>`:esc(n)).join(', ')}</div>`:'';
  const quando=a=>{try{return new Date(a.em).toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit'})}catch(e){return ''}};
  return `<div id="alBox" class="alBox">${l.map(a=>{const nv=a.nivel==='critico'?'critico':'aviso';return `<div class="alS ${nv==='critico'?'crit':'avi'}${ed?' tap':''}"${ed?rsTap(1,`alAbrir('${esc(s.id)}','${esc(a.id)}')`,'Editar alerta: '+a.texto):' role="note"'}><span class="ali" aria-hidden="true">${AL_NV[nv][0]}</span><div class="alb"><div class="aln">${AL_NV[nv][1]}</div><div class="alt">${esc(a.texto)}</div>${quem(a)}${a.por?`<div class="alp">por ${esc(String(a.por).split(' ')[0])}${quando(a)?' · '+quando(a):''}</div>`:''}</div></div>`}).join('')}
  ${ed?`<button class="alAdd" onclick="alAbrir('${esc(s.id)}')">+ Novo alerta</button>`:''}</div>`}
/* Resumo do show: os alertas numa linha só, que abre ao tocar (as caixas com quem é afetado ficam dentro) */
function alResumo(s,ab){const l=alLista(s);if(!l.length)return alShow(s);const a=l[0],cr=l.some(x=>x.nivel==='critico');
  return `<details id="alDt" class="alDt ${cr?'crit':'avi'}"${ab?' open':''}><summary><span class="ali" aria-hidden="true">${AL_NV[cr?'critico':'aviso'][0]}</span><span class="alx">${l.length>1?l.length+' alertas: ':''}${esc(a.texto)}</span>${l.some(alEu)?'<span class="alv">você</span>':''}<span class="alVer" aria-hidden="true"></span></summary>${alShow(s)}</details>`}
/* nas abas Técnica e Mural: só um aviso de que há alertas, que leva ao Resumo */
function shAlN(s){const n=alLista(s).length;return n?`<button type="button" class="shAlN" onclick="shAba('res');const d=$('alDt');if(d)d.open=true">${n===1?'1 alerta':n+' alertas'} no Resumo</button>`:''}
function alAbrir(id,aid){const s=SHOWS.find(x=>x.id===id);if(!s)return;const a=aid?alLista(s).find(x=>x.id===aid):null;AL_ED={id,aid:a?a.id:null,nivel:a?a.nivel:'aviso',quem:new Set(a?a.quem||[]:[])};
  let d=$('cevSh');if(!d){d=document.createElement('div');d.id='cevSh';d.onclick=e=>{if(e.target===d)ctEvFechar()};document.body.appendChild(d)}
  const nomes=[...new Set([...ALEQ,...AL_ED.quem])];
  d.innerHTML=`<div class="bx" role="dialog" aria-label="Alerta do show"><div class="tt">${a?'Editar alerta':'Novo alerta'}</div><div class="sub" style="margin-bottom:10px">${esc(s.titulo)}</div>
  <div class="alNv" role="radiogroup" aria-label="Nível">${['aviso','critico'].map(n=>`<button type="button" role="radio" data-nv="${n}" class="${n==='critico'?'crit':'avi'}" aria-checked="${AL_ED.nivel===n}" onclick="alNivel('${n}')">${AL_NV[n][0]} ${AL_NV[n][1]}</button>`).join('')}</div>
  <label for="alTx">O que vai ser diferente neste show?</label><textarea id="alTx" maxlength="500" placeholder="Ex.: O Raul não vai. O Artur faz PA e monitor." style="min-height:84px">${esc(a?a.texto:'')}</textarea>
  ${nomes.length?`<label>Quem é afetado <span class="sub">(opcional)</span></label><div class="alQs">${nomes.map(n=>`<button type="button" aria-pressed="${AL_ED.quem.has(n)}" data-n="${esc(n)}" onclick="alQuem(this)">${esc(n)}</button>`).join('')}</div>`:''}
  <div id="alM"></div><button class="btn" id="alOk" onclick="alSalvar()">${a?'Salvar alerta':'Adicionar alerta'}</button>
  ${a?`<button class="btn sec" style="color:var(--erc);border-color:var(--erc)" onclick="alSalvar(1)">Apagar alerta</button>`:''}
  <button class="btn sec" onclick="ctEvFechar()">Fechar</button></div>`;
  d.style.display='flex';if(!a)setTimeout(()=>{const t=$('alTx');if(t)t.focus()},60)}
function alNivel(n){if(!AL_ED)return;AL_ED.nivel=n;document.querySelectorAll('.alNv button').forEach(b=>b.setAttribute('aria-checked',b.dataset.nv===n))}
function alQuem(b){const n=b.dataset.n;if(AL_ED.quem.has(n))AL_ED.quem.delete(n);else AL_ED.quem.add(n);b.setAttribute('aria-pressed',AL_ED.quem.has(n))}
async function alSalvar(apagar){if(!AL_ED)return;const {id,aid}=AL_ED;const s=SHOWS.find(x=>x.id===id);let p={id};
  if(apagar){if(!confirm('Apagar este alerta do show?'))return;p.rem=aid}
  else{let texto=($('alTx').value||'').trim();if(!texto)return aviso('alM','Escreva o que vai ser diferente.','er');
    const ant=aid?((s.alertas||[]).find(x=>String(x.id)===String(aid))||{}).texto:'';
    if(typeof bzIA==='function'&&texto!==String(ant||'').trim()){const r=await bzIA({tipo:'alerta',campos:{texto},rotulos:{texto:'Alerta'},show_id:id});if(!r)return;texto=String(r.campos.texto||texto).trim()}
    const a={nivel:AL_ED.nivel,texto,quem:[...AL_ED.quem]};if(aid)p.upd={id:aid,...a};else p.add=a}
  const bt=$('alOk');if(bt)bt.disabled=true;$('alM').innerHTML='<div class="sub"><span class="spin"></span> Salvando…</div>';
  try{const r=await api('show_alertas',p);s.alertas=r.alertas;ls('bzd_cache',JSON.stringify(SHOWS));AL_ED=null;ctEvFechar();
    const bx=$('alDt')||$('alBox'),nA=$('t-show').querySelector('.shAlN');if(nA)nA.outerHTML=shAlN(s);if(bx)bx.outerHTML=alResumo(s,bx.open||bx.id==='alBox');else if($('t-show').dataset.id===id)abrirShow(id);render();brinde(apagar?'Alerta apagado':'Alerta salvo')}
  catch(e){if(bt)bt.disabled=false;aviso('alM',e.message==='Failed to fetch'?'Não consegui salvar. Verifique a internet e tente de novo.':e.message,'er')}}
/* texto do alerta para o WhatsApp */
function alZap(s){const l=alLista(s);if(!l.length)return '';return '\n\n'+l.map(a=>(a.nivel==='critico'?'🚨':'⚠️')+' *ATENÇÃO:* '+a.texto+((a.quem||[]).length?'\n   _Afeta: '+a.quem.join(', ')+'_':'')).join('\n')}
