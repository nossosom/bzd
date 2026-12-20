// Agenda: show novo, partida do app e relatório de equipamentos
// Parte da tela agenda.html (etapa 6: telas em módulos). Script comum: as partes dividem as mesmas variáveis globais
// e são carregadas na ordem em que aparecem na página.
async function novoShow(){const data=$('mData').value;let titulo=limpaTitulo($('mTit').value.trim());if(!data||!titulo)return aviso('nmsg','Preencha data e título.','er');
  if(typeof bzIA==='function'){const r=await bzIA({tipo:'show',campos:{titulo,local:$('mLoc').value.trim()},rotulos:{titulo:'Título',local:'Local (Waze)'},contexto:'Show novo do dia '+data});if(!r)return;titulo=limpaTitulo(String(r.campos.titulo||titulo).trim())||titulo;$('mLoc').value=String(r.campos.local||'').trim()}
  try{const {r}=await novoNaAgenda({data,titulo,local:$('mLoc').value.trim(),status:$('nSt').value});aviso('nmsg',r.ja_existia?'Já existe um show com esse nome nesse dia.':'Show criado.'+casaMsg(r),r.ja_existia?'er':'ok');$('mTit').value=$('mLoc').value='';carregar()}catch(e){aviso('nmsg',e.message,'er')}}

if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js');
const c0=ls('bzd_cod');let eu0=null;try{eu0=JSON.parse(ls('bzd_eu')||'null')}catch(x){}
/* abre na hora com o que está guardado e confere o código por trás (sinal ruim não segura a tela) */
if(c0&&eu0&&eu0.nome){COD=c0;EU=eu0;iniciar();api('login').then(n=>{const mud=JSON.stringify(n)!==JSON.stringify(eu0);EU=n;ls('bzd_eu',JSON.stringify(n));if(n.perm)ls('bzd_perm',JSON.stringify(n.perm));if(mud){$('quem').textContent=EU.nome;aplicaPerm();if(window.bzNavPerm)bzNavPerm(EU)}}).catch(e=>{if(!(e instanceof TypeError)&&e.name!=='AbortError'&&/c[oó]digo/i.test(e.message||'')){ls('bzd_cod',null);location.reload()}})}
else if(c0){COD=c0;EU={nome:'',papel:''};entrar(c0)}else{$('login').classList.remove('hide');/* link do convite: agenda.html#c=CÓDIGO já entra (o código fica só no aparelho; o # não vai para servidor nenhum) */const cv=location.hash.match(/^#c=(\d{4,6})$/);if(cv){history.replaceState(history.state,'',location.pathname+location.search);$('cod').value=cv[1];entrar()}else if(/[?&]shared=/.test(location.search))aviso('lmsg','Entre com seu código para o app guardar o que você compartilhou.','ok')}

// ===== Relatório de equipamentos + leitura automática das anotações =====
function rIni(){const d=new Date(),w=(d.getDay()+6)%7,a=new Date(d);a.setDate(d.getDate()-w);const b=new Date(a);b.setDate(a.getDate()+6);const f=x=>x.toLocaleDateString('sv-SE');if(!$('rDe').value)$('rDe').value=f(a);if(!$('rAte').value)$('rAte').value=f(b)}
function rShows(){rIni();const de=$('rDe').value,ate=$('rAte').value;return SHOWS.filter(s=>s.data>=de&&s.data<=ate&&!/ENSAIO|LEMBRETE|GRAVA|MEDIA|R[ÁA]DIO/i.test((s.status||'')+' '+(s.titulo||''))).sort((a,b)=>a.data<b.data?-1:1)}
function rDt(d){return d.slice(8,10)+'/'+d.slice(5,7)}
const rV=v=>v==='SIM'?'<b style="color:var(--okc)">SIM</b>':v==='NÃO'?'<b style="color:var(--atc)">NÃO</b>':'<span style="color:var(--tx2)">—</span>';
function relEq(){const L=rShows();if(!L.length)return $('rOut').innerHTML='<div class="sub bz-vazio" style="margin-top:10px">Nenhum show no período.</div>';let cb=0,mc=0,ms=0,nm=0,txt='Relatório BZD '+rDt($('rDe').value)+' a '+rDt($('rAte').value)+'\n';const lev=[];
  const rM=v=>!v?'<span style="color:var(--tx2)">—</span>':v==='NÃO'?'<b style="color:var(--atc)">NÃO</b>':v==='SIM'?'<b style="color:var(--okc)">SIM</b>':'<b style="color:var(--okc)">'+esc(v)+'</b>';
  const rows=L.map(s=>{const E=eqEf(s),o=E.o,c=o['Corpo de bateria']||'',m=o['Multicabo']||'',me=o['Mesa de som']||'';if(c==='SIM')cb++;if(m==='SIM')mc++;if(me&&me!=='NÃO')ms++;if(!c||!m||!me)nm++;
    const lv=[];if(c==='NÃO')lv.push('bateria (corpo)');if(m==='NÃO')lv.push('multicabo');if(me==='NÃO')lv.push('mesa de som');if(lv.length)lev.push({s:s,lv:lv});
    txt+='\n'+rDt(s.data)+' '+s.titulo+': corpo '+(c||'?')+' · multicabo '+(m||'?')+' · mesa '+(me||'?')+(E.de?' (do show de '+rDt(E.de.data)+')':'');
    return '<tr role="button" tabindex="0" onclick="abrirShow(\''+esc(s.id)+'\')"><td>'+rDt(s.data)+'</td><td>'+esc(s.titulo)+'<div class="sub" style="font-size:13px">'+esc(s.status||'A CONFIRMAR')+(E.de?' · ↺ do show de '+rDt(E.de.data):'')+'</div></td><td>'+rV(c)+'</td><td>'+rV(m)+'</td><td>'+rM(me)+'</td></tr>'}).join('');
  txt+='\n\nCom corpo: '+cb+' · Com multicabo: '+mc+' · Com mesa: '+ms+' · Falta marcar: '+nm;
  txt+='\n\nO QUE TIVEMOS QUE LEVAR:';
  if(lev.length)lev.forEach(x=>{txt+='\n'+rDt(x.s.data)+' '+x.s.titulo+': '+x.lv.join(', ')});else txt+='\nNada: o contratante forneceu tudo.';
  window.__rTxt=txt;window.__rDados={periodo:rDt($('rDe').value)+' a '+rDt($('rAte').value),cb,mc,ms,nm,shows:L.map(s=>{const o=eqEf(s).o;return{data:s.data,titulo:s.titulo,c:o['Corpo de bateria']||'',m:o['Multicabo']||'',me:o['Mesa de som']||''}}),levar:lev.map(x=>({data:x.s.data,titulo:x.s.titulo,itens:x.lv}))};
  const levH='<div class="sec" style="margin-top:14px">O que tivemos que levar</div>'+(lev.length?lev.map(x=>'<div class="card" role="button" tabindex="0" onclick="abrirShow(\''+esc(x.s.id)+'\')" style="cursor:pointer"><b>'+rDt(x.s.data)+'</b> '+esc(x.s.titulo)+'<div class="sub">Levamos: '+x.lv.join(', ')+'</div></div>').join(''):'<div class="sub">Nada: o contratante forneceu tudo.</div>');
  $('rOut').innerHTML='<table style="width:100%;border-collapse:collapse;margin-top:12px;font-size:13px"><tr style="color:var(--tx2);text-align:left"><th>Data</th><th>Show</th><th>Corpo bat.</th><th>Multicabo</th><th>Mesa</th></tr>'+rows+'</table><style>#rOut td{border-top:1px solid var(--linha);padding:7px 4px;vertical-align:top}</style><div class="sub" style="margin-top:8px">Com corpo: <b>'+cb+'</b> · Com multicabo: <b>'+mc+'</b> · Com mesa: <b>'+ms+'</b> · Falta marcar: <b>'+nm+'</b></div>'+levH+'<button class="btn" onclick="bzEnviarRel()">📤 Enviar no WhatsApp</button><button class="btn sec" onclick="navigator.clipboard.writeText(window.__rTxt).then(()=>aviso(\'rMsg\',\'Copiado. É só colar no WhatsApp.\',\'ok\'))">📄 Copiar texto</button><div id="rMsg"></div>'}
// Lê o texto do show e sugere SIM/NÃO só para o que ainda não está marcado
function eqSugere(info){return typeof eqInterp==='function'?eqInterp(String(info||'')):{}}
let AUTO=[];
function autoEq(){AUTO=[];for(const s of rShows()){const o=eqDe(s),g=eqSugere(s.info),novo={};for(const k in g)if(!o[k])novo[k]=g[k];if(Object.keys(novo).length)AUTO.push({s,novo})}
  if(!AUTO.length)return $('rOut').innerHTML='<div class="sub" style="margin-top:10px">Nada novo para marcar: os shows do período já estão marcados ou não têm essa informação nas anotações.</div>';
  $('rOut').innerHTML='<div class="sec">Vou marcar</div>'+AUTO.map(a=>`<div class="card" style="background:var(--sup2)"><b>${rDt(a.s.data)} ${esc(a.s.titulo)}</b><div class="sub">${Object.entries(a.novo).map(([k,v])=>esc(k)+': '+rV(v)).join(' · ')}</div></div>`).join('')+'<button class="btn" id="bAuto" onclick="autoSalvar()">✅ Confirmar e marcar</button><div id="rMsg"></div>'}
async function autoSalvar(){const b=$('bAuto');b.disabled=true;b.textContent='Salvando…';let n=0;try{for(const a of AUTO){const s={...a.s};s.equip=BZD_CAT.porChave({...eqDe(s),...a.novo});await gravarShow(s.id,s,a.s);n++}await carregar();relEq();aviso('rMsg',n+' show(s) marcados.','ok')}catch(e){b.disabled=false;b.textContent='✅ Confirmar e marcar';aviso('rMsg',e.message,'er')}}
