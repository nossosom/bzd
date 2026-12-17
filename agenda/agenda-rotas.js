// Agenda: WhatsApp do show, rotas e mapa
// Parte da tela agenda.html (etapa 6: telas em módulos). Script comum: as partes dividem as mesmas variáveis globais
// e são carregadas na ordem em que aparecem na página.
async function zapShow(id){const s=SHOWS.find(x=>x.id===id);if(!s)return;const d=new Date(s.data+'T12:00:00');
  const dia=d.toLocaleDateString('pt-BR',{weekday:'long',day:'2-digit',month:'long',year:'numeric'});
  const loc=(s.local&&!/indefinid/i.test(s.local))?s.local:'';const c=cidadeShow(s);let dist='';
  if(c){try{const o=origemDe(s);const r=await rota(o.c,c);if(r)dist=fmtR(r)+' (saindo de '+o.c+')'}catch(e){}}
  const q=encodeURIComponent(lugarShow(s));
  let t='*BENZADEUS · '+String(s.titulo).toUpperCase()+'*'+(BZD.casaDifere(s)?'\n🏠 '+BZD.casaNome(s):'')+'\n📅 '+dia+(s.inicio?' · '+s.inicio+(s.fim?' – '+s.fim:''):'');t+=alZap(s)+(alLista(s).length?'\n':'');
  t+='\n📍 '+(loc||c||'Local a confirmar')+'\nhttps://waze.com/ul?q='+q+'&navigate=yes';
  if(dist)t+='\n🚗 '+dist;if(s.hotel)t+='\n🏨 '+s.hotel;if(s.transporte)t+='\n🚐 '+s.transporte;if(s.status)t+='\n✅ '+s.status;
  const eqo=eqDe(s);const eqS=EQN.filter(n=>eqo[n]==='SIM'),eqN=EQN.filter(n=>eqo[n]==='NÃO');const emi=mesaInf(eqo['Mesa de som']);let eqt='';if(emi.sn==='SIM')eqt+='\n✅ Mesa de som'+(emi.mod?': '+emi.mod:'');eqGrupos(eqo).forEach(([g,l])=>{eqt+='\n✅ '+g+': '+l.join(', ')});if(eqt)t+='\n\n*Equipamentos do contratante*'+eqt;
  const tec=String(s.info||'').split('\n').map(l=>l.replace(/^\s*\[[^\]]*\]\s*/,'').trimEnd()).filter(l=>!/^\s*(status|cidade|local|contato|contatos|obs|observa|telefone|fone|whats|produ[cç][aã]o|produtor|produtora|contratante|respons|hotel|transporte|data|hor[aá]rio|cach[eê]|pagamento|valor|grupo|fornecedor)\b[^:]*:/i.test(l)&&!/^\s*\(?\s*lan[cç]ad[oa]\b/i.test(l)&&!/^\s*[-•]?\s*[A-ZÀ-Ý][a-zà-ÿ]+(\s+(d[aeo]s?|e|[A-ZÀ-Ý][a-zà-ÿ]+)){1,4}\s*$/.test(l)&&!/https?:\/\/|wa\.me|\+?\d{2}\s?\(?\d{2}\)?\s?9?\d{4}[-\s.]?\d{4}|@/i.test(l)).filter(function(l){const k=l.trim().toLowerCase();if(!k)return true;this[k]=(this[k]||0)+1;return this[k]===1},{}).join('\n').replace(/\n{3,}/g,'\n\n').trim();
  if(tec)t+='\n\n*Informações técnicas*\n'+tec;
  const eqI=[];if(emi.sn==='SIM')eqI.push('Mesa de som'+(emi.mod?': '+emi.mod:''));eqGrupos(eqo).forEach(([g,l])=>eqI.push(g+': '+l.join(', ')));
  const wz='https://waze.com/ul?q='+q+'&navigate=yes';
  if(typeof bzEnviarShow==='function')return bzEnviarShow({s,dia,loc:loc||c||'Local a confirmar',dist,eq:eqI,tec,al:alLista(s).map(a=>(a.nivel==='critico'?'CRÍTICO: ':'')+a.texto+((a.quem||[]).length?' (afeta: '+a.quem.join(', ')+')':''))},'*BENZADEUS · '+String(s.titulo).toUpperCase()+'*'+alZap(s)+'\n📍 Waze: '+wz,t);
  location.href='https://wa.me/?text='+encodeURIComponent(t)}
function cidadeShow(s){const t=[s.titulo,s.local].join(' | ');const m=[...t.matchAll(/([A-Za-zÀ-ÿ'. \-]{2,40})\/\s?([A-Z]{2})\b/g)];if(!m.length)return '';const x=m[0];return x[1].split(/[-|,]/).pop().trim()+'/'+x[2]}
const GEO=JSON.parse(ls('bzd_geo')||'{}'),ROT=JSON.parse(ls('bzd_rot')||'{}');let _gq=Promise.resolve();
function geo(c){if(!c)return Promise.resolve(null);if(GEO[c]!==undefined)return Promise.resolve(GEO[c]);
  _gq=_gq.then(async()=>{if(GEO[c]!==undefined)return;try{const[ci,uf]=c.split('/');const u='https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=br&city='+encodeURIComponent(ci)+'&state='+encodeURIComponent(UFN[uf]||uf);
    const j=await (await fetch(u)).json();GEO[c]=j&&j[0]?[+j[0].lat,+j[0].lon]:null;ls('bzd_geo',JSON.stringify(GEO))}catch(e){}await new Promise(r=>setTimeout(r,1100))});
  return _gq.then(()=>GEO[c]===undefined?null:GEO[c])}
function hav(A,B){const t=x=>x*Math.PI/180;const d=Math.sin(t(B[0]-A[0])/2)**2+Math.cos(t(A[0]))*Math.cos(t(B[0]))*Math.sin(t(B[1]-A[1])/2)**2;return 2*6371*Math.asin(Math.sqrt(d))}
async function rota(a,b){if(!a||!b)return null;if(nrm(a)===nrm(b))return {km:0,h:0,mesma:true};const k=a+'>'+b;if(ROT[k])return ROT[k];const A=await geo(a),B=await geo(b);if(!A||!B)return null;
  let r={km:Math.round(hav(A,B)*1.25),h:null,est:true};
  try{const j=await (await fetch('https://router.project-osrm.org/route/v1/driving/'+A[1]+','+A[0]+';'+B[1]+','+B[0]+'?overview=false')).json();if(j.routes&&j.routes[0])r={km:Math.round(j.routes[0].distance/1000),h:j.routes[0].duration/3600,est:false}}catch(e){}
  if(!r.est){ROT[k]=r;ls('bzd_rot',JSON.stringify(ROT))}return r}
function fmtR(r){if(!r)return 'distância indisponível agora';if(r.mesma)return 'mesma cidade';const h=r.h?Math.floor(r.h)+'h'+String(Math.round(r.h%1*60)).padStart(2,'0'):'';return r.km.toLocaleString('pt-BR')+' km'+(h?' · '+h+' de carro':'')+(r.est?' (aprox.)':'')+(r.km>700?' · ✈️ provável voo':'')}
function origemDe(s){const ant=SHOWS.filter(x=>x.data<s.data&&cidadeShow(x)).sort((a,b)=>a.data<b.data?-1:1).pop();if(ant&&(new Date(s.data)-new Date(ant.data))/864e5<=2)return {c:cidadeShow(ant),s:ant};return {c:'Brasília/DF',s:null}}
function dirUrl(a,b){return 'https://www.google.com/maps/dir/?api=1&travelmode=driving&origin='+encodeURIComponent(a)+'&destination='+encodeURIComponent(b)}
async function legShow(s){const el=$('shLeg');const c=cidadeShow(s);if(!c){el.innerHTML='<span class="sub">Cidade do show não identificada.</span>';return}const o=origemDe(s);const r=await rota(o.c,c);if(!$('shLeg'))return;
  $('shLeg').innerHTML=`<div class="sub">Saindo de <b style="color:var(--tx1)">${esc(o.c)}</b>${o.s?' (show de '+o.s.data.split('-').reverse().slice(0,2).join('/')+')':' (base)'}</div><div style="font-size:18px;font-weight:700;margin-top:4px">${esc(fmtR(r))}</div>${r&&!r.mesma?`<div class="acts"><a class="wz" href="https://waze.com/ul?q=${encodeURIComponent(c)}&navigate=yes" target="_blank">🚗 Waze</a></div>`:''}`}
const MINHA='Minha localização';let SHT=null;
function lugarShow(s){const c=cidadeShow(s);const l=String(s.local||'').trim();return l&&!/indefinid/i.test(l)&&nrm(l)!==nrm(c)?l+(c&&!nrm(l).includes(nrm(c.split('/')[0]))?', '+c:''):c||s.titulo}
function aeroDe(s){const c=cidadeShow(s),u=window.bzUfShow?bzUfShow(s):'';if(!u||u==='DF')return '';return c?'Aeroporto de '+c.split('/')[0]+', '+c.split('/')[1]:''}
function trajChips(s){SHT=s;const L=lugarShow(s),A=aeroDe(s),H=s.hotel||'';const op=[['📍 Daqui → Show',MINHA,L]];if(A)op.push(['✈️ Aeroporto → Show',A,L]);if(H){op.push(['🎤 Show → Hotel',L,H],['🏨 Hotel → Show',H,L]);if(A)op.push(['✈️ Aeroporto → Hotel',A,H])}
  return op.map(o=>`<button onclick="calcTraj(${esc(JSON.stringify(o[1]))},${esc(JSON.stringify(o[2]))})">${o[0]}</button>`).join('')}
function posAtual(){return new Promise((ok,er)=>{if(!navigator.geolocation)return er(new Error('Seu celular não liberou a localização.'));navigator.geolocation.getCurrentPosition(p=>ok([p.coords.latitude,p.coords.longitude]),e=>er(new Error(e.code===1?'Permita a localização para o app BZD nas configurações do navegador.':'Não consegui pegar sua localização agora.')),{enableHighAccuracy:true,timeout:15000,maximumAge:120000})})}
async function geoQ(q){if(!q)return null;const k='q:'+nrm(q);if(GEO[k]!==undefined)return GEO[k];
  _gq=_gq.then(async()=>{if(GEO[k]!==undefined)return;try{let j=await (await fetch('https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=br&q='+encodeURIComponent(q))).json();
    if((!j||!j[0])&&q.includes(',')){await new Promise(r=>setTimeout(r,1100));j=await (await fetch('https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=br&q='+encodeURIComponent(q.split(',').slice(-2).join(',')))).json()}
    GEO[k]=j&&j[0]?[+j[0].lat,+j[0].lon]:null;ls('bzd_geo',JSON.stringify(GEO))}catch(e){}await new Promise(r=>setTimeout(r,1100))});
  await _gq;return GEO[k]===undefined?null:GEO[k]}
async function rotaPts(A,B){const d=hav(A,B);if(d<0.15)return {km:0,h:0,perto:true};try{const j=await (await fetch('https://router.project-osrm.org/route/v1/driving/'+A[1]+','+A[0]+';'+B[1]+','+B[0]+'?overview=false')).json();if(j.routes&&j.routes[0])return {km:Math.round(j.routes[0].distance/100)/10,h:j.routes[0].duration/3600}}catch(e){}return {km:Math.round(d*12.5)/10,h:null,est:true}}
function fmtT(r){if(r.perto)return 'você já está no local';const h=r.h==null?'':r.h<1?Math.max(1,Math.round(r.h*60))+' min':Math.floor(r.h)+'h'+String(Math.round(r.h%1*60)).padStart(2,'0');return (r.km<10?String(r.km).replace('.',','):Math.round(r.km).toLocaleString('pt-BR'))+' km'+(h?' · '+h+' de carro':'')+(r.est?' (aprox.)':'')}
function mapsDir(de,para,A){const o=de===MINHA?'':'&origin='+encodeURIComponent(A&&de===MINHA?A.join(','):de);return 'https://www.google.com/maps/dir/?api=1&travelmode=driving'+o+'&destination='+encodeURIComponent(para)}
async function trajeto(de,para){let A,B,err='';try{A=de===MINHA?await posAtual():await geoQ(de);B=para===MINHA?await posAtual():await geoQ(para)}catch(e){err=e.message}
  const link=`<a class="wz" href="https://waze.com/ul?q=${encodeURIComponent(para)}&navigate=yes" target="_blank">🚗 Waze</a>`;
  if(err||!A||!B)return `<div class="pc"><div class="nm">${esc(de)} → ${esc(para)}</div><div class="sub">${esc(err||'Não achei um dos endereços no mapa, mas o Waze resolve:')}</div><div class="acts">${link}</div></div>`;
  const r=await rotaPts(A,B);return `<div class="pc"><div class="nm">${esc(de)} → ${esc(para)}</div><div style="font-size:18px;font-weight:700;margin-top:2px">${esc(fmtT(r))}</div><div class="acts">${link}</div></div>`}
async function calcTraj(de,para){if(de!==undefined){$('tjDe').value=de;$('tjPara').value=para}de=$('tjDe').value.trim();para=$('tjPara').value.trim();if(!de||!para)return;
  if(SHT){const c=cidadeShow(SHT);const fix=t=>/^(hotel|show|local|aeroporto)$/i.test(t)?({hotel:SHT.hotel||'',show:lugarShow(SHT),local:lugarShow(SHT),aeroporto:aeroDe(SHT)})[t.toLowerCase()]:(t!==MINHA&&c&&!/,|\//.test(t)?t+', '+c:t);de=fix(de)||de;para=fix(para)||para}
  const id='tj'+Date.now();$('tjRes').insertAdjacentHTML('afterbegin',`<div id="${id}" class="card" style="padding:0;margin-top:10px"><div class="pc"><span class="sub"><span class="spin" style="border-color:var(--destL);border-right-color:transparent"></span> Calculando ${esc(de)} → ${esc(para)}…</span></div></div>`);
  const h=await trajeto(de,para);const el=document.getElementById(id);if(el)el.innerHTML=h}
async function daquiProximo(){const hoje=new Date(Date.now()-3*36e5).toISOString().slice(0,10);const s=SHOWS.find(x=>x.data>=hoje&&cidadeShow(x));if(!s)return;$('dqRes').innerHTML='<div class="card"><span class="sub">Pegando sua localização…</span></div>';
  $('dqRes').innerHTML=`<div class="card" style="padding:0"><div class="pc"><div class="sub">Próximo show: <b style="color:var(--tx1)">${s.data.split('-').reverse().slice(0,2).join('/')} · ${esc(s.titulo)}</b></div></div>${await trajeto(MINHA,lugarShow(s))}</div>`}
let _map=null;
function leaflet(){return window.L?Promise.resolve():new Promise((ok,er)=>{const l=document.createElement('link');l.rel='stylesheet';l.href='https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';document.head.appendChild(l);const sc=document.createElement('script');sc.src='https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';sc.onload=ok;sc.onerror=er;document.head.appendChild(sc)})}
async function mapaRota(){const hoje=new Date(Date.now()-3*36e5).toISOString().slice(0,10);const L0=SHOWS.filter(x=>x.data>=hoje&&cidadeShow(x)).slice(0,25);
  $('t-rota').innerHTML=`<button class="bk" onclick="aba('agenda')">‹ Voltar à agenda</button><h2>Próximos shows</h2><button class="btn sec" style="margin:4px 0 8px" onclick="daquiProximo()">📍 Daqui até o próximo show</button><div id="dqRes"></div><div class="sub">Distâncias de carro entre um show e outro. Quando passam mais de 2 dias sem show, a saída é de Brasília.</div><div id="mapa"></div><div class="card" style="padding:0" id="legs"><div class="leg"><span class="sub">Calculando…</span></div></div>`;
  try{await leaflet();if(_map){_map.remove();_map=null}_map=L.map('mapa',{zoomControl:true}).setView([-14.5,-47.9],4);L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:'© OpenStreetMap',maxZoom:18}).addTo(_map)}catch(e){$('mapa').innerHTML='<div class="sub" style="padding:14px">Mapa indisponível sem internet.</div>'}
  const pts=[],legs=[];let tot=0;
  for(let i=0;i<L0.length;i++){const s=L0[i],c=cidadeShow(s),o=origemDe(s);const r=await rota(o.c,c);const g=await geo(c);if(r&&!r.mesma)tot+=r.km;
    legs.push(`<div class="leg" onclick="abrirShow('${esc(s.id)}')" style="cursor:pointer"><span class="nn">${i+1}</span><div><b>${s.data.split('-').reverse().slice(0,2).join('/')} · ${esc(c)}</b><div class="sub" style="font-size:13px">${esc(s.titulo)}</div><div class="km">${o.s?'de '+esc(o.c):'de Brasília (base)'} → ${esc(fmtR(r))}</div></div></div>`);
    if($('legs'))$('legs').innerHTML=legs.join('')+(i<L0.length-1?'<div class="leg"><span class="sub">Calculando os próximos…</span></div>':'')+(i===L0.length-1?`<div class="leg"><span class="sub">Total na estrada: <b style="color:var(--tx1)">${tot.toLocaleString('pt-BR')} km</b> (sem contar voos prováveis)</span></div>`:'');
    if(window.L&&_map&&g){const o0=await geo(o.c);if(o0&&!o.s){L.marker(o0,{icon:L.divIcon({className:'',html:'<div class="pin b">B</div>',iconSize:[24,24]})}).addTo(_map)}
      if(o0)L.polyline([o0,g],{color:o.s?BZD.COR.dest:'#6ea8fe',weight:2,opacity:.7,dashArray:o.s?null:'4 6'}).addTo(_map);
      L.marker(g,{icon:L.divIcon({className:'',html:'<div class="pin">'+(i+1)+'</div>',iconSize:[24,24]})}).addTo(_map).bindPopup('<b>'+esc(s.titulo)+'</b><br>'+s.data.split('-').reverse().join('/'));pts.push(g);if(o0)pts.push(o0);
      try{_map.fitBounds(pts,{padding:[24,24],maxZoom:9})}catch(e){}}}
  if(!L0.length)$('legs').innerHTML='<div class="leg"><span class="sub">Nenhum show futuro com cidade.</span></div>'}
