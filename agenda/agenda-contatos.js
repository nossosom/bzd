// Agenda: tela de contatos
// Parte da tela agenda.html (etapa 6: telas em módulos). Script comum: as partes dividem as mesmas variáveis globais
// e são carregadas na ordem em que aparecem na página.
let CONT=null,AREA='';
const UFS='AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO'.split(' ');
const UFN={AC:'Acre',AL:'Alagoas',AP:'Amapá',AM:'Amazonas',BA:'Bahia',CE:'Ceará',DF:'Distrito Federal',ES:'Espírito Santo',GO:'Goiás',MA:'Maranhão',MT:'Mato Grosso',MS:'Mato Grosso do Sul',MG:'Minas Gerais',PA:'Pará',PB:'Paraíba',PR:'Paraná',PE:'Pernambuco',PI:'Piauí',RJ:'Rio de Janeiro',RN:'Rio Grande do Norte',RS:'Rio Grande do Sul',RO:'Rondônia',RR:'Roraima',SC:'Santa Catarina',SP:'São Paulo',SE:'Sergipe',TO:'Tocantins'};
const nrm=t=>String(t||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').trim();
const DDD={11:'SP',12:'SP',13:'SP',14:'SP',15:'SP',16:'SP',17:'SP',18:'SP',19:'SP',21:'RJ',22:'RJ',24:'RJ',27:'ES',28:'ES',31:'MG',32:'MG',33:'MG',34:'MG',35:'MG',37:'MG',38:'MG',41:'PR',42:'PR',43:'PR',44:'PR',45:'PR',46:'PR',47:'SC',48:'SC',49:'SC',51:'RS',53:'RS',54:'RS',55:'RS',61:'DF',62:'GO',64:'GO',63:'TO',65:'MT',66:'MT',67:'MS',68:'AC',69:'RO',71:'BA',73:'BA',74:'BA',75:'BA',77:'BA',79:'SE',81:'PE',87:'PE',82:'AL',83:'PB',84:'RN',85:'CE',88:'CE',86:'PI',89:'PI',91:'PA',93:'PA',94:'PA',92:'AM',97:'AM',95:'RR',96:'AP',98:'MA',99:'MA'};
function ufDe(c){const e=String(c.estado||'').toUpperCase();if(UFS.includes(e))return e;const ci=String(c.cidade||'').trim();
  const m=ci.match(/[\/\-–,(]\s*([A-Za-z]{2})\)?\s*$/)||ci.match(/^([A-Za-z]{2})$/);if(m&&UFS.includes(m[1].toUpperCase()))return m[1].toUpperCase();
  const nm=nrm(ci);for(const u of UFS)if(nrm(UFN[u])===nm)return u;
  const n=telBR(c.telefone);if(n&&DDD[n.slice(2,4)])return DDD[n.slice(2,4)];return ''}
function cidDe(c){const ci=String(c.cidade||'').trim();if(!ci||/^sem cidade/i.test(ci)||/^[A-Za-z]{2}$/.test(ci)||UFS.some(u=>nrm(UFN[u])===nrm(ci)))return 'Cidade não informada';return ci.replace(/\s*[\/\-–,]\s*[A-Za-z]{2}\s*$/,'').trim()}
function telBR(t){let n=String(t||'').replace(/\D/g,'');if(n.length===10||n.length===11)n='55'+n;return n.length>=12?n:''}
function botoes(tel){const n=telBR(tel);return n?`<div class="acts"><a href="tel:+${n}" onclick="event.stopPropagation()">📞 Ligar</a><a class="wa2" href="https://wa.me/${n}" target="_blank" onclick="event.stopPropagation()">💬 WhatsApp</a></div>`:''}
async function carregarContatos(){
  try{let l=(await api('contatos',{q:'',limite:8000})).contatos||[];
    if(l.length===50){const qs=['a','e','i','o','u','r','s','n','l','m','t','c','d','b','p','g','v','j','f','h',...UFS.map(u=>'/'+u)];
      const R=await Promise.all(qs.map(q=>api('contatos',{q,limite:3000}).then(j=>j.contatos||[]).catch(()=>[])));const M={};[l,...R].flat().forEach(x=>M[x.id]=x);l=Object.values(M)}
    CONT=l;ls('bzd_cont',JSON.stringify(l))}catch(e){semSinal(e);CONT=JSON.parse(ls('bzd_cont')||'[]')}
  return CONT}
const AREAS=[['','Todas'],['som','Som'],['luz','Luz'],['palco','Palco'],['backline','Backline'],['produ','Produção'],['roadie','Roadie'],['log','Logística'],['equip','Equipamento'],['camar','Camarim']];
async function contatos(){$('chips').innerHTML=AREAS.map(([k,t])=>`<button data-a="${k}" class="${k===AREA?'on':''}">${t}</button>`).join('');
  $('chips').querySelectorAll('button').forEach(b=>b.onclick=()=>{AREA=b.dataset.a;contatos()});
  if(!CONT){CONT=JSON.parse(ls('bzd_cont')||'null');if(CONT)rMapa();else $('lc').innerHTML='<div class="sub">Carregando…</div>';await carregarContatos()}rMapa()}
const ABERTOS=new Set();
function tipoDe(c){const t=nrm(c.tipo);return t.startsWith('agenda')?'ag':t.startsWith('equipe')?'eq':'tec'}
function rMapa(){if(!CONT)return;const q=nrm($('busca').value),fu=$('fUf').value,ft=$('fTipo').value;
  const base=CONT.filter(c=>!(!c.telefone&&(/sem nome salvo/i.test(c.nome)||/^sem cidade/i.test(c.cidade||''))));
  const cnt={};base.forEach(c=>{const u=ufDe(c)||'ZZ';cnt[u]=(cnt[u]||0)+1});
  $('fUf').innerHTML='<option value="">Todos os estados</option>'+Object.keys(cnt).sort((a,b)=>cnt[b]-cnt[a]).map(u=>`<option value="${u}" ${u===fu?'selected':''}>${u==='ZZ'?'Sem estado':u+' · '+(UFN[u]||'')} (${cnt[u]})</option>`).join('');
  const l=base.filter(c=>{const u=ufDe(c)||'ZZ';if(fu&&u!==fu)return false;if(ft&&tipoDe(c)!==ft)return false;
    if(AREA&&!nrm([c.area,c.funcao,c.tipo,c.notas].join(' ')).includes(AREA))return false;
    const blob=nrm([c.nome,c.funcao,c.area,c.empresa,c.cidade,c.notas,c.tipo,c.shows].join(' '));return !q||q.split(/\s+/).every(w=>blob.includes(w))});
  const G={};l.forEach(c=>{const u=ufDe(c)||'ZZ',ci=cidDe(c)||'Cidade não informada';(G[u]=G[u]||{})[ci]=(G[u][ci]||[]).concat(c)});
  const ufs=Object.keys(G).sort((a,b)=>a==='ZZ'?1:b==='ZZ'?-1:Object.values(G[b]).flat().length-Object.values(G[a]).flat().length);
  const abreTudo=!!q&&l.length<=15;
  const ADM=pode('contatos',2);$('bNovoCt').classList.toggle('hide',!ADM);
  const pc=c=>`<div class="pc">${ADM&&c.telefone?`<button class="mini" title="Salvar no meu celular" style="float:right;margin:0 0 4px 6px;padding:4px 9px" onclick="vcf(${Number(c.id)})">📲</button>`:''}<div${ADM?` class="tap"${rsTap(1,`formCt(${Number(c.id)})`,'Editar contato '+c.nome)}`:''}><div class="nm">${esc(String(c.nome).replace(/\s*\(sem nome salvo\)/i,''))}</div><div class="sub">${[c.funcao,c.empresa].filter(Boolean).map(esc).join(' · ')}</div>${c.telefone?`<div class="sub">${esc(c.telefone)}</div>`:''}${c.notas?`<div class="sub" style="margin-top:4px">${esc(c.notas)}</div>`:''}</div>${c.shows?`<div class="sub" style="margin-top:4px">🎤 <b>Shows:</b> ${esc(c.shows)}</div>`:''}${botoes(c.telefone)}<button class="mini ctHb" type="button" aria-expanded="false" onclick="ctHist(this,${Number(c.id)})">🗂️ Histórico com a banda</button><div class="ctH hide"></div></div>`;
  const filtros=!!(q||fu||ft||AREA);
  $('lc').innerHTML=`<div class="sub" style="margin:0 2px 10px;display:flex;align-items:center;gap:8px">${l.length} contato${l.length===1?'':'s'}${filtros?(l.length===1?' encontrado':' encontrados'):' · toque no estado para abrir'}${filtros?'<button class="mini" style="margin:0 0 0 auto" onclick="limparMapa()">Limpar filtros</button>':''}</div>`+ufs.map(u=>{const cs=G[u],n=Object.values(cs).flat().length,ab=abreTudo||!!fu||ABERTOS.has(u);
    return `<details class="uf" data-k="${u}" ${ab?'open':''}><summary>${u==='ZZ'?'Sem estado':esc(u)} <small class="sub" style="font:500 13px Arquivo">${u==='ZZ'?'':esc(UFN[u]||'')}</small><span class="n">${n}</span></summary>`+
    Object.keys(cs).sort((a,b)=>cs[b].length-cs[a].length).map(ci=>{const k=u+'|'+ci,ac=abreTudo||Object.keys(cs).length===1||ABERTOS.has(k);return `<details class="ci" data-k="${esc(k)}" ${ac?'open':''}><summary>${esc(ci)}<span class="n">${cs[ci].length}</span></summary>${cs[ci].map(pc).join('')}</details>`}).join('')+'</details>'}).join('')||'<div class="sub">Nada encontrado.</div>';
  $('lc').querySelectorAll('details').forEach(d=>d.querySelector('summary').addEventListener('click',()=>setTimeout(()=>{d.open?ABERTOS.add(d.dataset.k):ABERTOS.delete(d.dataset.k)},0)))}
/* histórico do contato: os shows em que a pessoa entrou como contato do evento (segue o que cada perfil já vê na agenda) */
function ctHist(b,id){const box=b.nextElementSibling;const ab=box.classList.toggle('hide');b.setAttribute('aria-expanded',String(!ab));if(ab)return;
  if(!pode('agenda',1)){box.innerHTML='<div class="sub">Seu perfil não vê a agenda, então não dá para mostrar os shows.</div>';return}
  const hj=new Date().toISOString().slice(0,10),L=[];
  (SHOWS||[]).forEach(s=>{if(String(s.status||'').toUpperCase()==='EXCLUIDO')return;const pp=CEV.filter(([k])=>cevIds(s.contatos_evento,k).some(v=>String(v)===String(id))).map(x=>x[1]);if(pp.length)L.push({s,pp})});
  L.sort((x,y)=>y.s.data.localeCompare(x.s.data));
  const fut=L.filter(x=>x.s.data>=hj).reverse(),pas=L.filter(x=>x.s.data<hj);
  const li=x=>`<button type="button" class="ctHs" onclick="abrirShow('${esc(x.s.id)}')"><span class="d">${x.s.data.split('-').reverse().join('/').replace(/\/(\d\d)(\d\d)$/,'/$2')}</span><span class="t">${esc(x.s.titulo||'')}<small>${esc(x.pp.join(' · '))}</small></span></button>`;
  box.innerHTML=L.length?`<div class="ctHt">${L.length===1?'1 show':L.length+' shows'} com a banda</div>${fut.length?'<div class="ctHg">Próximos</div>'+fut.map(li).join(''):''}${pas.length?'<div class="ctHg">Já fez</div>'+pas.map(li).join(''):''}`
    :'<div class="sub">Ainda não está como contato de nenhum show. Para ligar, abra o show e use os contatos do evento.</div>';
  if(window.bzFita)try{bzFita(box,'cola')}catch(e){}}
function formCt(id){const c=id?CONT.find(x=>x.id===id)||{}:{};const f=$('ctForm');const A=['Som','Luz','Palco','Backline','Produção','Camarim','Roadie','Logística','Equipamento','Outros'];
  f.innerHTML=`<div class="tt">${id?'Editar contato':'Novo contato'}</div>
  <button class="btn sec" style="margin:8px 0" onclick="ctCelular()">📱 Buscar na agenda do celular</button>
  <label for="cfN">Nome *</label><input id="cfN" value="${esc(String(c.nome||'').replace(/\s*\(sem nome salvo\)/i,''))}">
  <label for="cfT">Telefone</label><input id="cfT" inputmode="tel" placeholder="(61) 99999-9999" value="${esc(c.telefone||'')}">
  <label for="cfF">Função</label><input id="cfF" placeholder="Técnico(a) de PA, iluminador(a), produtor(a), camarim…" value="${esc(c.funcao||'')}">
  <label for="cfA">Área</label><select id="cfA"><option value="">—</option>${A.map(a=>`<option ${nrm(c.area)===nrm(a)?'selected':''}>${a}</option>`).join('')}${c.area&&!A.some(a=>nrm(a)===nrm(c.area))?`<option selected>${esc(c.area)}</option>`:''}</select>
  <label for="cfE">Empresa / casa / evento</label><input id="cfE" value="${esc(c.empresa||'')}">
  <label for="cfC">Cidade/UF</label><input id="cfC" placeholder="Brasília/DF" value="${esc(c.cidade||'')}">
  <label for="cfO">Notas</label><textarea id="cfO" style="min-height:80px">${esc(c.notas||'')}</textarea>
  <button class="btn" id="cfS" onclick="salvarCt(${id||0})">Salvar</button><button class="btn sec" onclick="$('ctForm').classList.add('hide')">Cancelar</button><div id="cfM"></div>`;
  f.classList.remove('hide');scrollTo(0,0);$('cfN').focus()}
async function salvarCt(id){const ant=id?CONT.find(x=>x.id===id)||{}:{};const c={...ant,id:id||undefined,nome:$('cfN').value.trim(),telefone:$('cfT').value.trim(),funcao:$('cfF').value.trim(),area:$('cfA').value,empresa:$('cfE').value.trim(),cidade:$('cfC').value.trim(),notas:$('cfO').value.trim()};
  if(!c.nome)return aviso('cfM','Informe o nome.','er');$('cfS').innerHTML='<span class="spin"></span> Conferindo…';
  let c2;try{c2=await iaCont(ant,c)}catch(e){c2=c}if(!c2){$('cfS').textContent='Salvar';return}$('cfS').innerHTML='<span class="spin"></span> Salvando…';
  try{const r=await api('salvar_contato',{contato:c2});const i=CONT.findIndex(x=>x.id===r.contato.id);if(i>=0)CONT[i]=r.contato;else CONT.push(r.contato);ls('bzd_cont',JSON.stringify(CONT));
    $('ctForm').classList.add('hide');$('busca').value=r.contato.nome;rMapa();}
  catch(e){$('cfS').textContent='Salvar';aviso('cfM',e instanceof TypeError?'Sem internet agora. Tente de novo quando o sinal voltar.':e.message,'er')}}
async function vcf(id){const c=(CONT||[]).find(x=>x.id===id);if(c)return vcfDe(c)}
function vcfEv(id,k,cid){const s=SHOWS.find(x=>x.id===id);const c=s&&cevCt(s,k,cid);if(c)vcfDe(c,s)}
/* salva o contato na agenda do celular: Android baixa o .vcf (abre Contatos); iPhone abre a ficha com "Criar contato" */
async function vcfDe(c,s){const n=telBR(c.telefone);const nome=String(c.nome).replace(/\s*\(sem nome salvo\)/i,'').trim();
  const q=t=>String(t||'').replace(/\\/g,'\\\\').replace(/\n/g,'\\n').replace(/([,;])/g,'\\$1');
  const v=['BEGIN:VCARD','VERSION:3.0','FN:'+q(nome),'N:'+q(nome)+';;;;',n?'TEL;TYPE=CELL:+'+n:'',c.empresa?'ORG:'+q(c.empresa):'',c.funcao?'TITLE:'+q(c.funcao):'',
    'NOTE:'+q([c.area,c.cidade,c.notas,s?'Show '+(s.titulo||'')+' '+rDt(s.data):'','BZD'].filter(Boolean).join(' · ')),'CATEGORIES:BZD','END:VCARD'].filter(Boolean).join('\r\n');
  const f=new File([v],nome.replace(/[^\w\- ]+/g,'').trim().slice(0,40)+'.vcf',{type:'text/vcard'});
  const ios=/iP(hone|ad|od)/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1),andr=/Android/i.test(navigator.userAgent);
  if(!andr&&!ios)try{if(navigator.canShare&&navigator.canShare({files:[f]})){await navigator.share({files:[f],title:nome});return}}catch(e){if(e&&e.name==='AbortError')return}
  const a=document.createElement('a');a.href=URL.createObjectURL(f);if(!ios)a.download=f.name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},2000)}
function limparMapa(){$('busca').value='';$('fUf').value='';$('fTipo').value='';AREA='';contatos()}
function fonesDe(t){const out=[],vis=new Set();const re=/(?:\+?55\s?)?\(?\b(\d{2})\)?\s?(9?\d{4})[-\s.]?(\d{4})\b/g;let m;
  while((m=re.exec(t))){const num='55'+m[1]+m[2]+m[3];if(vis.has(num))continue;vis.add(num);
    const linha=t.slice(t.lastIndexOf('\n',m.index)+1,m.index);let nome=linha.split(/[|;•,]|:\s/).pop().replace(/[\-–:(]+\s*$/,'').replace(/^\s*(contatos?|tel(efone)?|whats(app)?|fone)\s*:?\s*/i,'').trim();
    if(nome.length>40)nome=nome.slice(-40);out.push({nome:nome||'Contato',num,txt:m[0].trim()})}return out}
