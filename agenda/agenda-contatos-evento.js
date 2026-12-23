// Agenda: contatos do evento e contato do celular
// Parte da tela agenda.html (etapa 6: telas em módulos). Script comum: as partes dividem as mesmas variáveis globais
// e são carregadas na ordem em que aparecem na página.
/* Contatos do evento: cada função guarda uma LISTA de ids ({produtor:[12,34]}); aceita o formato antigo (um id solto). */
function cevIds(ce,k){const v=(ce||{})[k];return (Array.isArray(v)?v:(v===undefined||v===null||v===''?[]:[v])).filter(x=>x!==null&&x!=='')}
function cevCt(s,k,cid){const det=(s.contatos_evento_det||{})[k];const l=Array.isArray(det)?det:det?[det]:[];return (CONT||[]).find(x=>String(x.id)===String(cid))||l.find(x=>String(x.id)===String(cid))||null}
function ctEvHtml(s){const ce=s.contatos_evento||{},ed=pode('agenda',2),id=s.id;
  if(!CONT&&(ed||pode('contatos',1))&&CEV.some(([k])=>cevIds(ce,k).length)){carregarContatos().then(()=>{const el=$('ctEv');const x=SHOWS.find(y=>y.id===s.id);if(el&&x)el.outerHTML=ctEvHtml(x)});}
  const P=[],vis=new Set();
  CEV.forEach(([k,rot])=>cevIds(ce,k).forEach(cid=>{const c=cevCt(s,k,cid),w=c?ctTel(c.telefone):'';if(w)vis.add(w);
    P.push({nome:c?c.nome:(CONT||!pode('contatos',1)?rot.replace(/\(a\)/g,''):'Carregando…'),papel:rot.replace(/\(a\)/g,''),ref:c?[c.funcao,c.empresa].filter(Boolean).join(' · '):'',w,
      edit:ed?`ctEvAbrir(${JSON.stringify(id)},${JSON.stringify(k)},${JSON.stringify(cid)})`:'',fm:ed&&FORM_K.includes(k)&&c?`formMandar(${JSON.stringify(id)},${JSON.stringify(k)},${JSON.stringify(cid)},this)`:'',vcf:w?`vcfEv(${JSON.stringify(id)},${JSON.stringify(k)},${JSON.stringify(cid)})`:''})}));
  const ci=window.bzCasaInfo?bzCasaInfo(s):null;
  (ci&&ci.tecnicos||[]).forEach(c=>{const w=ctTel(c.tel);if(w&&vis.has(w))return;if(w)vis.add(w);P.push({nome:c.nome,papel:'Técnico da casa',w})});
  fonesDe(s.info||'').forEach(f=>{const w=ctTel(f.num);if(w&&vis.has(w))return;if(w)vis.add(w);P.push({nome:f.nome||f.num,papel:'Anotado no show',w})});
  if(!P.length&&!ed)return '';
  /* cada contato: nome em cima e botões com nome embaixo (Ligar, WhatsApp, Formulário) e "salvar no celular" ao lado do nome, em vez de quatro ícones */
  const pes=p=>{const bt=(p.w?`<a class="rsBt" href="tel:+${p.w}" aria-label="Ligar para ${esc(p.nome)}">📞 Ligar</a><a class="rsBt" href="https://wa.me/${p.w}" target="_blank" rel="noopener" aria-label="WhatsApp de ${esc(p.nome)}">💬 WhatsApp</a>`:'')+(p.fm?`<button type="button" class="rsBt rsFm" onclick="${esc(p.fm)}" aria-label="Mandar o formulário técnico para ${esc(p.nome)}">📋 Formulário</button>`:'');const sv=p.vcf?`<button type="button" class="rsLk rsSv" onclick="${esc(p.vcf)}" aria-label="Salvar ${esc(p.nome)} nos contatos do celular">salvar no celular</button>`:'';
    return `<div class="rsP rsPc"><div class="nm${p.edit?' tap':''}"${rsTap(!!p.edit,p.edit,'Editar ou trocar '+p.nome)}><b>${esc(p.nome)}</b><span>${esc([p.papel,p.ref].filter(Boolean).join(' · '))}</span></div>${sv}${bt?`<div class="rsBts">${bt}</div>`:''}</div>`};
  return `<div class="rsR" id="ctEv">${ed?`<button type="button" class="rsK rsKb" onclick="ctEvPapel(${esc(JSON.stringify(id))})" aria-label="Pôr ou trocar contatos do evento">Contatos do evento <span class="pl" aria-hidden="true">＋</span></button>`:'<div class="rsK">Contatos do evento</div>'}
  ${P.length?P.map(pes).join(''):'<div class="rsMu">Nenhum contato ainda. Toque em Contatos do evento para pôr.</div>'}${ed?formLinha(s):''}</div>`}
/* título "Contatos do evento": escolhe a função e abre a busca de contatos */
function ctEvPapel(id){const s=SHOWS.find(x=>x.id===id);if(!s)return;const ce=s.contatos_evento||{};
  let d=$('cevSh');if(!d){d=document.createElement('div');d.id='cevSh';d.onclick=e=>{if(e.target===d)ctEvFechar()};document.body.appendChild(d)}
  d.innerHTML=`<div class="bx" role="dialog" aria-label="Contatos do evento"><div class="tt">Contatos do evento</div><div class="sub" style="margin-bottom:10px">Escolha a função. Para trocar alguém que já está, toque no nome dele no show.</div>
  <div class="rsRoles">${CEV.map(([k,rot])=>{const n=cevIds(ce,k).length;return `<button type="button" onclick="${esc(`ctEvAbrir(${JSON.stringify(id)},${JSON.stringify(k)})`)}">${esc(rot)}${n?` <span>${n}</span>`:''}</button>`}).join('')}</div>
  <button class="btn sec" style="margin-top:12px" onclick="ctEvFechar()">Fechar</button></div>`;d.style.display='flex'}
/* cid = contato que está sendo editado/trocado; sem cid = somar mais uma pessoa à função */
function ctEvAbrir(id,k,cid){const s=SHOWS.find(x=>x.id===id);if(!s)return;const ce=s.contatos_evento||{};const rot=(CEV.find(x=>x[0]===k)||[])[1];const c=cid!=null?cevCt(s,k,cid):null;CEV_ED={id,k,cid:c?cid:null};
  const ja=cevIds(ce,k).map(x=>cevCt(s,k,x)).filter(Boolean);
  let d=$('cevSh');if(!d){d=document.createElement('div');d.id='cevSh';d.onclick=e=>{if(e.target===d)ctEvFechar()};document.body.appendChild(d)}
  d.innerHTML=`<div class="bx"><div class="tt">${esc(rot)}</div>${c?`<div class="card tap" style="margin:8px 0"${rsTap(1,`ctEvForm(${JSON.stringify(c.id)})`,'Editar dados de '+c.nome)}><b>${esc(c.nome)}</b><div class="sub">${esc([c.funcao,c.empresa,c.telefone].filter(Boolean).join(' · '))}</div><div class="rsLk" style="margin-top:6px">toque para editar os dados</div></div><button class="mini" style="color:var(--atc);border-color:var(--atc)" onclick="ctEvSet('')">Tirar do evento</button><div class="sub" style="margin-top:6px">Trocar por outro contato:</div>`
    :`${ja.length?`<div class="sub" style="margin:4px 0 2px">Já neste evento: <b>${ja.map(x=>esc(x.nome)).join(', ')}</b>. Quem você escolher entra junto.</div>`:''}
  ${pode('contatos',2)?`<button class="btn" id="cevCel" style="margin:8px 0" onclick="ctEvCelular()">📱 Buscar na agenda do celular</button>`:''}`}
  <div id="cevM"></div>
  <input id="cevQ" placeholder="Buscar por nome, empresa, função ou telefone" oninput="ctEvBusca()" autocomplete="off"><div id="cevL"></div>
  <button class="btn sec" style="margin-top:8px" onclick="ctEvForm(null)">➕ Novo contato</button><div id="cevF"></div>
  <button class="btn sec" style="margin-top:10px" onclick="ctEvFechar()">Fechar</button></div>`;
  d.style.display='flex';ctEvBusca()}
function ctEvFechar(){const d=$('cevSh');if(d)d.style.display='none';CEV_ED=null}
function ctEvBusca(){if(!CEV_ED)return;const q=nrm(($('cevQ')||{}).value||'');const k=CEV_ED.k;const pref=k.startsWith('mot_')?'motor':k==='locadora'?'locad':k==='tecnico'?'tecn':k==='prod_camarim'?'camar':'produ';
  const s=SHOWS.find(x=>x.id===CEV_ED.id);const ja=new Set(cevIds(s&&s.contatos_evento,k).map(String));
  let l=(CONT||[]).filter(c=>c.nome&&!ja.has(String(c.id)));if(q){const qd=q.replace(/\D/g,'');l=l.filter(c=>nrm([c.nome,c.empresa,c.funcao,c.cidade].join(' ')).includes(q)||(qd.length>=4&&String(c.telefone||'').replace(/\D/g,'').includes(qd)))}
  else l=l.filter(c=>nrm(c.funcao+' '+c.area+' '+c.empresa).includes(pref));
  $('cevL').innerHTML=l.slice(0,8).map(c=>`<div class="cevo" role="button" tabindex="0" onclick='ctEvSet(${JSON.stringify(c.id)})'><b>${esc(c.nome)}</b><div class="sub">${esc([c.funcao,c.empresa,c.cidade].filter(Boolean).join(' · '))}</div></div>`).join('')||(q?'<div class="sub" style="padding:8px 0">Ninguém encontrado. Use “Novo contato”.</div>':'')}
/* grava no servidor só a mudança desta função (soma, tira ou troca um contato), sem sobrescrever o resto */
async function ctEvSet(cid){if(!CEV_ED)return;const {id,k}=CEV_ED,velho=CEV_ED.cid;const s=SHOWS.find(x=>x.id===id);
  const p={id,k};if(cid==='')p.rem=velho;else{if(velho!=null&&String(velho)===String(cid)){ctEvRedesenhar(s);ctEvFechar();return}p.add=cid;if(velho!=null)p.rem=velho}
  if(p.rem==null&&p.add==null)return ctEvFechar();
  $('cevM').innerHTML='<div class="sub"><span class="spin"></span> Salvando…</div>';
  try{const r=await api('show_contatos',p);s.contatos_evento=r.contatos_evento;ctEvRedesenhar(s);ctEvFechar()}catch(e){aviso('cevM',e.message,'er')}}
function ctEvRedesenhar(s){s.contatos_evento_det={};Object.keys(s.contatos_evento||{}).forEach(kk=>{const l=cevIds(s.contatos_evento,kk).map(v=>cevCt(s,kk,v)).filter(Boolean);if(l.length)s.contatos_evento_det[kk]=l});
  ls('bzd_cache',JSON.stringify(SHOWS));const el=$('ctEv');if(el)el.outerHTML=ctEvHtml(s)}
/* Agenda do celular. No Android novo o Chrome abre o app Contatos fora da aba e cancela a escolha (devolve lista vazia); não há conserto pela página.
   Então: na primeira falha o app guarda bzd_celmodo='compartilhar' e daí em diante o botão vai direto ao caminho que funciona, sem erro:
   abre o Telefone (tel:) na lista de contatos, a pessoa toca Compartilhar › BZD e o contato volta para o show e a função certos (bzd_celpend, 30 min).
   Também aceita um arquivo .vcf e colar nome e telefone. */
function celPend(ctx){if(ctx===null)return ls('bzd_celpend',null);if(ctx)return ls('bzd_celpend',JSON.stringify({...ctx,ts:Date.now()}));try{const x=JSON.parse(ls('bzd_celpend')||'null');return x&&Date.now()-x.ts<30*60e3?x:null}catch(e){return null}}
function celPlaca(n){return `<span style="display:inline-block;min-width:22px;text-align:center;font:700 14px Plaqueta,ui-monospace,monospace;background:var(--dest);color:#0b0b0c;border-radius:4px;padding:2px 6px;margin-right:10px">${n}</span>`}
function celCaminho(el){const id='cp'+Date.now(),inst=matchMedia('(display-mode: standalone)').matches||navigator.standalone;
  $(el).innerHTML=`<div class="card celAj" style="margin-top:8px;border:1px solid var(--dest)"><div style="margin-bottom:10px"><span style="font:700 13px Painel,system-ui,sans-serif;letter-spacing:.12em;text-transform:uppercase;background:#0b0b0c;color:#ffd60a;border-radius:4px;padding:4px 9px">Trazer do celular</span></div>
  <a class="btn" href="tel:" onclick="ls('bzd_celtel','1')" style="display:block;text-align:center;text-decoration:none">📞 Abrir os contatos do celular</a>
  <div style="margin-top:10px;line-height:1.5"><div style="margin:6px 0">${celPlaca(1)}Na aba <b>Contatos</b>, toque na pessoa.</div><div style="margin:6px 0">${celPlaca(2)}Toque em <b>Compartilhar</b> (ou <b>⋮</b> › Compartilhar). Se perguntar, escolha <b>vCard</b>.</div><div style="margin:6px 0">${celPlaca(3)}Escolha <b>BZD</b>. O contato volta para esta função.</div></div>
  ${inst?'':'<div class="sub" style="margin-top:6px">O BZD só aparece no Compartilhar com o app instalado: no Chrome, ⋮ › Instalar app.</div>'}
  <label class="btn sec" style="display:block;text-align:center;margin-top:10px">📄 Escolher arquivo de contato (.vcf)<input type="file" accept=".vcf,text/vcard,text/x-vcard,text/directory" style="display:none" onchange="celArquivo(this)"></label>
  <details style="margin-top:8px"><summary>Ou cole o nome e o telefone</summary><textarea id="${id}" style="min-height:70px;margin-top:6px" placeholder="Dani Camarim&#10;(12) 99999-9999"></textarea><button class="btn sec" style="margin-top:6px" onclick="celColar('${id}')">Usar este contato</button></details>
  ${navigator.contacts&&navigator.contacts.select?`<div class="sub" style="margin-top:8px;text-align:center"><a href="#" onclick="ls('bzd_celmodo',null);return false" style="color:var(--tx2)">usar o seletor do Chrome da próxima vez</a></div>`:''}</div>`;const b=$(el).previousElementSibling;if(b&&b.id==='cevCel')b.style.display='none'}
function celUsar(c){const pd=celPend();if(pd&&pd.show&&!CEV_ED)return receberContatoCel(c,1);celPend(null);(pd&&pd.show?ctEvUsar:ctUsar)(c)}
function celColar(id){const c=lerContatoTexto($(id).value);if(!c||!c.telefone)return alert('Não achei um telefone no texto.');celUsar(c)}
async function celArquivo(inp){const f=inp.files&&inp.files[0];if(!f)return;const t=await f.text();const v=lerVcards(t);inp.value='';if(!v.length||!(v[0].telefone||v[0].nome))return alert('Não achei um contato nesse arquivo.');if(v.length>1)brinde('O arquivo tem '+v.length+' contatos; usei o primeiro');celUsar(v[0])}
async function agendaCel(el,ctx){celPend(ctx||{});
  if(!(navigator.contacts&&navigator.contacts.select)||ls('bzd_celmodo')==='compartilhar'){celCaminho(el);if(ls('bzd_celtel')==='1'&&/Android/i.test(navigator.userAgent))location.href='tel:';return null}
  aviso(el,'Abrindo a agenda do celular…','ok');let sumiu=false;const vis=()=>{if(document.hidden)sumiu=true};document.addEventListener('visibilitychange',vis);const t0=Date.now();
  try{const r=await navigator.contacts.select(['name','tel'],{multiple:false});
    if(!r||!r.length){if(sumiu||Date.now()-t0<1500){ls('bzd_celmodo','compartilhar');celCaminho(el)}else aviso(el,'','');return null}
    celPend(null);aviso(el,'','');const tels=[...new Set((r[0].tel||[]).map(t=>String(t).trim()).filter(Boolean))];return{nome:String((r[0].name||[])[0]||'').trim(),telefone:tels[0]||'',tels}}
  catch(e){ls('bzd_celmodo','compartilhar');celCaminho(el);return null}
  finally{document.removeEventListener('visibilitychange',vis)}}
/* lê vCard (2.1/3.0/4.0, com quoted-printable e linhas dobradas) ou texto solto com nome e telefone */
function qpDec(v){const b=[];v=v.replace(/=\r?\n/g,'');for(let i=0;i<v.length;i++){if(v[i]==='='&&/^[0-9A-F]{2}$/i.test(v.substr(i+1,2))){b.push(parseInt(v.substr(i+1,2),16));i+=2}else b.push(...new TextEncoder().encode(v[i]))}return new TextDecoder().decode(new Uint8Array(b))}
function lerVcards(t){const out=[];String(t||'').replace(/\r/g,'').split(/BEGIN:VCARD/i).slice(1).forEach(b=>{b=b.split(/END:VCARD/i)[0].replace(/\n[ \t]/g,'');
    const R=b.split('\n'),L=[];for(let i=0;i<R.length;i++){let l=R[i];if(/ENCODING=QUOTED-PRINTABLE/i.test(l.split(':')[0]))while(/=$/.test(l)&&i+1<R.length)l=l.slice(0,-1)+'=\n'+R[++i];L.push(l)}
    let fn='',n='',org='',tels=[];
    for(const l of L){const k=l.indexOf(':');if(k<0)continue;const h=l.slice(0,k),hu=h.toUpperCase().replace(/^ITEM\d+\./,'');let v=l.slice(k+1);if(/ENCODING=QUOTED-PRINTABLE/i.test(h))v=qpDec(v);v=v.replace(/\\([,;\\])/g,'$1').replace(/\\n/gi,' ').trim();
      if(/^FN([;:]|$)/.test(hu))fn=v;else if(/^N([;:]|$)/.test(hu)){const q=v.split(';');n=[q[1],q[2],q[0]].filter(Boolean).join(' ').trim()}else if(/^ORG([;:]|$)/.test(hu))org=v.replace(/;+/g,' ').trim();
      else if(/^TEL([;:]|$)/.test(hu)){const num=v.replace(/^tel:/i,'').trim();if(num.replace(/\D/g,'').length>=8)(/CELL|MOBILE|PREF/i.test(h)?tels.unshift(num):tels.push(num))}}
    tels=[...new Set(tels)];const nome=(fn||n||org).trim();if(nome||tels.length)out.push({nome,telefone:tels[0]||'',tels,empresa:fn&&org?org:''})});return out}
function lerContatoTexto(t){t=String(t||'');if(/BEGIN:VCARD/i.test(t))return lerVcards(t)[0]||null;
  const tels=[...new Set((t.match(/\+?\(?\d[\d\s().-]{7,}\d/g)||[]).map(x=>x.trim()).filter(x=>x.replace(/\D/g,'').length>=8))];
  const nome=(t.split('\n').map(x=>x.replace(/\+?\(?\d[\d\s().-]{7,}\d/g,'').replace(/^(nome|name|celular|telefone|tel|cel|mobile|fone)\s*[:\-]?\s*/i,'').replace(/[:\-–·|]+$/,'').trim()).find(x=>x&&/[a-zà-ú]/i.test(x)&&!/^https?:/i.test(x))||'').slice(0,80);
  return tels.length||nome?{nome,telefone:tels[0]||'',tels}:null}
/* chegou um contato pelo Compartilhar: volta para o show e a função de onde a pessoa saiu, ou abre um contato novo */
async function receberContatoCel(c,n){const pd=celPend();celPend(null);
  if(!pode('contatos',2)){alert('Recebi o contato '+(c.nome||c.telefone)+', mas só quem administra pode salvar contatos no app.');return}
  if(n>1)brinde('Recebi '+n+' contatos; usei o primeiro');
  if(pd&&pd.show){for(let i=0;i<20&&!SHOWS.find(x=>x.id===pd.show);i++)await new Promise(r=>setTimeout(r,300));
    if(SHOWS.find(x=>x.id===pd.show)){abrirShow(pd.show);ctEvAbrir(pd.show,pd.k);return ctEvUsar(c)}}
  aba('contatos');formCt(0);return ctUsar(c)}
function telKey(t){let d=String(t||'').replace(/\D/g,'');if(d.startsWith('55')&&d.length>=12)d=d.slice(2);d=d.replace(/^0+/,'');return d.length>=10?d.slice(0,2)+d.slice(-8):''}
function outrosTels(c,el,usar){$(el).innerHTML='<div class="sub" style="margin:6px 0">Qual número de '+esc(c.nome)+'?</div><div class="chips" style="flex-wrap:wrap">'+c.tels.map(t=>`<button data-t="${esc(t)}">${esc(t)}</button>`).join('')+'</div>';$(el).querySelectorAll('button').forEach(b=>b.onclick=()=>usar(b.dataset.t))}
function brinde(t){let d=$('brinde');if(!d){d=document.createElement('div');d.id='brinde';d.style.cssText='position:fixed;left:12px;right:12px;bottom:96px;z-index:10070;background:var(--okc);color:var(--destTx);font-weight:700;padding:14px;border-radius:14px;text-align:center';document.body.appendChild(d)}d.textContent=t;d.style.display='block';clearTimeout(window._br);window._br=setTimeout(()=>d.style.display='none',4000)}
async function ctEvGravar(nome,telefone){const k=CEV_ED.k;const rot=(CEV.find(x=>x[0]===k)||[])[1];$('cevM').innerHTML='<div class="sub"><span class="spin"></span> Salvando…</div>';
  try{const r=await api('salvar_contato',{contato:{nome,telefone,funcao:rot,empresa:''}});CONT.push(r.contato);ls('bzd_cont',JSON.stringify(CONT));await ctEvSet(r.contato.id);if(!CEV_ED)brinde('✓ '+nome+' adicionado: '+rot)}
  catch(e){ctEvForm(null);$('cevN').value=nome;$('cevT').value=telefone;aviso('cevM','Não salvou: '+(e instanceof TypeError?'sem internet.':e.message)+' Toque em Salvar contato para tentar de novo.','er')}}
async function ctEvCelular(){const c=await agendaCel('cevM',CEV_ED?{show:CEV_ED.id,k:CEV_ED.k}:{});if(c)await ctEvUsar(c)}
async function ctEvUsar(c){if(!CEV_ED)return brinde('A tela fechou antes de salvar');if(!CONT)await carregarContatos();
  const keys=new Set(c.tels.map(telKey).filter(Boolean));const ja=CONT.find(x=>keys.has(telKey(x.telefone)));
  if(ja){const rot=(CEV.find(x=>x[0]===CEV_ED.k)||[])[1];const sh=SHOWS.find(x=>x.id===CEV_ED.id);if(cevIds(sh&&sh.contatos_evento,CEV_ED.k).some(v=>String(v)===String(ja.id))){ctEvFechar();return brinde(ja.nome+' já está em '+rot)}await ctEvSet(ja.id);if(!CEV_ED)brinde('✓ '+ja.nome+' adicionado: '+rot);return}
  if(!c.nome){ctEvForm(null);$('cevT').value=c.telefone;return aviso('cevM','Digite o nome e toque em Salvar contato.','er')}
  if(c.tels.length>1){outrosTels(c,'cevM',n=>ctEvGravar(c.nome,n));return}
  await ctEvGravar(c.nome,c.telefone)}
async function ctCelular(){const c=await agendaCel('cfM',{});if(c)await ctUsar(c)}
async function ctUsar(c){if(!CONT)await carregarContatos();
  const keys=new Set(c.tels.map(telKey).filter(Boolean));const ja=CONT.find(x=>keys.has(telKey(x.telefone)));
  if(ja){$('ctForm').classList.add('hide');$('busca').value=ja.nome;rMapa();return brinde(ja.nome+' já está no app')}
  const gravar=async n=>{$('cfN').value=c.nome;$('cfT').value=n;if(!c.nome)return aviso('cfM','Digite o nome e toque em Salvar.','er');await salvarCt(0);if($('ctForm').classList.contains('hide'))brinde('✓ '+c.nome+' salvo no app')};
  if(c.tels.length>1)return outrosTels(c,'cfM',gravar);await gravar(c.telefone)}
function ctEvForm(cid){const c=cid!=null?(CONT||[]).find(x=>String(x.id)===String(cid))||{}:{};const k=CEV_ED.k;const rot=(CEV.find(x=>x[0]===k)||[])[1];
  $('cevF').innerHTML=`<div class="card" style="margin-top:8px"><div class="tt" style="font-size:15px">${cid!=null?'Editar contato':'Novo contato'}</div>
  <label for="cevN">Nome *</label><input id="cevN" value="${esc(c.nome||'')}"><label for="cevT">Telefone</label><input id="cevT" inputmode="tel" placeholder="(61) 99999-9999" value="${esc(c.telefone||'')}">
  <label for="cevFn">Função</label><input id="cevFn" value="${esc(c.funcao||(cid==null?rot:''))}"><label for="cevE">Empresa / referência</label><input id="cevE" value="${esc(c.empresa||'')}">
  <div class="sub" style="margin-top:6px">Nome e referência também atualizam o contato no seu celular (pelo telefone) na próxima sincronização.</div>
  <button class="btn" id="cevS" style="margin-top:8px" onclick='ctEvSalvarCt(${cid!=null?JSON.stringify(c.id):"null"})'>Salvar contato</button></div>`;$('cevN').focus()}
/* A IA confere o contato antes de salvar (nome, telefone, função, empresa, cidade, notas); manda só o que foi escrito ou mudou */
async function iaCont(ant,c){if(typeof bzIA!=='function')return c;const R={nome:'Nome',telefone:'Telefone',funcao:'Função',empresa:'Empresa / casa / evento',cidade:'Cidade/UF',notas:'Notas'},C={};
  for(const k of Object.keys(R))if(k in c&&String(c[k]||'').trim()&&String(c[k]||'').trim()!==String(ant[k]||'').trim())C[k]=String(c[k]).trim();
  if(!Object.keys(C).length)return c;for(const k of Object.keys(R))if(k in c&&!(k in C))C[k]=String(c[k]||'');
  const r=await bzIA({tipo:'contato',campos:C,rotulos:R});if(!r)return null;const o={...c};for(const k of Object.keys(r.campos))if(k in R&&k in c)o[k]=String(r.campos[k]).trim();if(!o.nome)o.nome=c.nome;return o}
async function ctEvSalvarCt(cid){const ant=cid!=null?(CONT||[]).find(x=>String(x.id)===String(cid))||{}:{};const c={...ant,id:cid??undefined,nome:$('cevN').value.trim(),telefone:$('cevT').value.trim(),funcao:$('cevFn').value.trim(),empresa:$('cevE').value.trim()};
  if(!c.nome)return aviso('cevM','Informe o nome.','er');const b=$('cevS');b.disabled=true;b.innerHTML='<span class="spin"></span> Conferindo…';
  let c2;try{c2=await iaCont(ant,c)}catch(e){c2=c}if(!c2){b.disabled=false;b.textContent='Salvar contato';return}b.innerHTML='<span class="spin"></span> Salvando…';
  try{const r=await api('salvar_contato',{contato:c2});CONT=CONT||[];const i=CONT.findIndex(x=>x.id===r.contato.id);if(i>=0)CONT[i]=r.contato;else CONT.push(r.contato);ls('bzd_cont',JSON.stringify(CONT));await ctEvSet(r.contato.id)}
  catch(e){b.disabled=false;b.textContent='Salvar contato';aviso('cevM',e.message,'er')}}
