const C='bzd-v156',SH='bzd-share',FT='bzd-fontes';
/* instalação: guarda as páginas e os arquivos com ?v=N que elas usam, para o app abrir sem esperar a internet */
self.addEventListener('install',e=>{e.waitUntil((async()=>{const c=await caches.open(C);const nc=u=>new Request(u,{cache:'no-cache'});await c.addAll(['./','index.html','agenda.html','../manifest.webmanifest','icon-192.png','badge-96.png','logo.png','acoes.html','midia.html','fontes/barlow-500.woff2','fontes/barlow-600.woff2','fontes/barlow-700.woff2','fontes/barlowc-600.woff2','fontes/barlowc-700.woff2','fontes/mono.woff2'].map(nc));for(const p of ['index.html','agenda.html','acoes.html','midia.html']){try{const t=await (await c.match(p)).text();const us=[...new Set([...t.matchAll(/(?:src|href)="([^"?:#]+\?v=[\w.]+)"/g)].map(m=>m[1]))];await Promise.all(us.map(u=>c.add(nc(u)).catch(()=>{})))}catch(x){}}})());self.skipWaiting()});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C&&x!==SH&&x!==FT).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
async function inflate(u8,m){if(m===0)return new TextDecoder().decode(u8);return await new Response(new Blob([u8]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text()}
async function unzip(buf){const dv=new DataView(buf),u=new Uint8Array(buf);let e=buf.byteLength-22;while(e>=0&&dv.getUint32(e,true)!==0x06054b50)e--;if(e<0)return '';
  const n=dv.getUint16(e+10,true);let o=dv.getUint32(e+16,true),out=[];
  for(let i=0;i<n;i++){if(dv.getUint32(o,true)!==0x02014b50)break;const m=dv.getUint16(o+10,true),cs=dv.getUint32(o+20,true),nl=dv.getUint16(o+28,true),xl=dv.getUint16(o+30,true),cl=dv.getUint16(o+32,true),lo=dv.getUint32(o+42,true);
    const name=new TextDecoder().decode(u.subarray(o+46,o+46+nl));o+=46+nl+xl+cl;
    if(/\.txt$/i.test(name)){const st=lo+30+dv.getUint16(lo+26,true)+dv.getUint16(lo+28,true);out.push(await inflate(u.subarray(st,st+cs),m))}}
  return out.join('\n')}
async function compartilhar(req){let t=[],ni=0,np=0;const c=await caches.open(SH);for(let i=0;i<4;i++){await c.delete('img'+i);await c.delete('pdf'+i)}try{const f=await req.formData();['title','text','url'].forEach(k=>{const v=f.get(k);if(v)t.push(v)});
  for(const a of f.getAll('arq')){if(!a||!a.size)continue;if(/^image\//.test(a.type||'')){if(ni<4){await c.put('img'+ni,new Response(a,{headers:{'Content-Type':a.type}}));ni++}continue}const b=await a.arrayBuffer(),h=new Uint8Array(b.slice(0,4));
    /* PDF (cartão de embarque, passagem): guarda o arquivo, não o texto */if(a.type==='application/pdf'||(h[0]===0x25&&h[1]===0x50&&h[2]===0x44&&h[3]===0x46)){if(np<4){await c.put('pdf'+np,new Response(b,{headers:{'Content-Type':'application/pdf'}}));np++}continue}
    if(h[0]===0x50&&h[1]===0x4b)t.push(await unzip(b));else t.push(new TextDecoder().decode(b))}}catch(e){t.push('')}
  await c.put('share.txt',new Response(t.join('\n')));return Response.redirect('agenda.html?shared=1',303)}
const guarda=(req,r)=>{if(r&&r.ok){const cp=r.clone();caches.open(C).then(c=>c.put(req,cp))}return r};
const rede=req=>fetch(req.url,{cache:'no-cache',credentials:'same-origin'}).then(r=>guarda(req,r));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)){e.respondWith(caches.open(FT).then(c=>c.match(e.request).then(r=>r||fetch(e.request).then(x=>{if(x.ok||x.type==='opaque')c.put(e.request,x.clone());return x}))));return}if(u.origin!==location.origin)return;
  if(e.request.method==='POST'&&u.pathname.endsWith('/compartilhar')){e.respondWith(compartilhar(e.request));return}
  if(e.request.method!=='GET')return;
  const req=e.request,doc=req.mode==='navigate'||req.destination==='document';
  /* arquivo com ?v=N nunca muda: do cache na hora */
  if(!doc&&/[?&]v=/.test(u.search)){e.respondWith(caches.match(req).then(r=>r||rede(req).catch(()=>caches.match(req,{ignoreSearch:true}))));return}
  /* páginas: abre a guardada na hora (sem esperar a internet) e busca a nova por trás; se mudou, avisa a página */
  if(doc){e.respondWith(caches.match(req,{ignoreSearch:true}).then(vel=>{
    const net=fetch(req.url,{cache:'no-cache',credentials:'same-origin'});
    if(!vel)return net.then(r=>guarda(req,r)).catch(()=>Response.error());
    e.waitUntil(net.then(async r=>{if(!r||!r.ok)return;const [a,b]=await Promise.all([vel.clone().text(),r.clone().text()]);const c=await caches.open(C);await c.put(req,r);
      if(a!==b){const cl=await self.clients.matchAll({type:'window'});cl.forEach(x=>x.postMessage({bzd:'nova'}))}}).catch(()=>{}));
    return vel}));return}
  /* o resto (ícones, logo): o guardado na hora e atualiza por trás */
  e.respondWith(caches.match(req,{ignoreSearch:true}).then(r=>{const net=rede(req);e.waitUntil(net.then(()=>{},()=>{}));return r||net}))});
/* a página pede para conferir se tem versão nova (ao abrir e ao voltar para o app): busca a página, guarda e avisa se mudou */
self.addEventListener('message',e=>{const d=e.data||{};if(d.bzd!=='checar'||!d.url)return;e.waitUntil((async()=>{const u=new URL(d.url);if(u.origin!==location.origin)return;self.registration.update().catch(()=>{});
  const k=u.origin+u.pathname,vel=await caches.match(k,{ignoreSearch:true});const r=await fetch(k,{cache:'no-cache',credentials:'same-origin'});if(!r||!r.ok)return;const b=await r.clone().text();
  if(vel&&(await vel.text())===b)return;const c=await caches.open(C);await c.delete(k,{ignoreSearch:true});await c.put(k,r);if(vel&&e.source)e.source.postMessage({bzd:'nova'})})().catch(()=>{}))});
// Aviso das atrasadas (notificação do próprio app): o servidor manda só um "toque"; aqui buscamos o texto e mostramos
const BZA='https://axbpgfktzmjtlntdhape.supabase.co/functions/v1/bzd-acoes';
/* aviso do app: o servidor manda só um "toque"; o texto vem de push_aviso (até dois avisos: o do dia e o resumo da semana) */
self.addEventListener('push',e=>{e.waitUntil((async()=>{let l=[{titulo:'BZD',texto:'Abra as Ações para ver o que está com você.',url:'acoes.html'}];try{const s=await self.registration.pushManager.getSubscription();if(s){const j=await (await fetch(BZA,{method:'POST',headers:{'Content-Type':'text/plain'},body:JSON.stringify({acao:'push_aviso',endpoint:s.endpoint})})).json();if(j&&j.lista&&j.lista.length)l=j.lista;else if(j&&j.titulo)l=[j]}}catch(x){}for(const a of l){const um=!a.tipo&&a.ids&&a.ids.length===1;await self.registration.showNotification(a.titulo,{body:a.texto,icon:'icon-192.png',badge:'badge-96.png',tag:a.tipo==='semanal'?'bzd-semana':a.tipo==='concluida'?'bzd-concluida':a.tipo==='conversa'?'bzd-conversa-'+String(a.url||'').replace(/\D/g,''):'bzd-atrasadas',renotify:true,data:{url:a.url||'acoes.html',id:um?a.ids[0]:null},actions:um?botoes(a.st):[]})}})())});
/* botões da ação única: no Android cabem 2; "Em andamento" some quando já está em andamento, e "Adiar" volta na confirmação dele */
const botoes=st=>{const l=[{action:'feito',title:'✓ Feito'}];if(st!=='Em andamento')l.push({action:'andamento',title:'Em andamento'});l.push({action:'adiar',title:'Adiar para amanhã'});return l.slice(0,Math.max(2,Notification.maxActions||2))};
self.addEventListener('notificationclick',e=>{e.notification.close();const d=e.notification.data||{};
if((e.action==='adiar'||e.action==='feito'||e.action==='andamento')&&d.id){const fe=e.action==='feito',an=e.action==='andamento';e.waitUntil((async()=>{let t=fe?'Não consegui concluir':an?'Não consegui marcar em andamento':'Não consegui adiar',b=fe?'Abra as Ações para concluir.':an?'Abra as Ações para mudar o status.':'Abra as Ações para mudar o prazo.',j=null;try{const s=await self.registration.pushManager.getSubscription();j=await (await fetch(BZA,{method:'POST',headers:{'Content-Type':'text/plain'},body:JSON.stringify({acao:fe?'push_feito':an?'push_andamento':'push_adiar',endpoint:s&&s.endpoint,acao_id:d.id})})).json();if(j&&j.ok){t=fe?(j.nada?'Esta ação já estava concluída':'Ação concluída ✓'):an?(j.nada==='Concluído'?'Esta ação já estava concluída':j.nada?'Esta ação já estava em andamento':'Ação em andamento ✓'):(j.nada?'Esta ação já não está atrasada':'Prazo adiado para amanhã');b=(j.acao||'')+(fe||an||j.nada?'':' · amanhã o aviso lembra de novo.')}else if(j&&j.erro)b=j.erro}catch(x){}const ok=fe&&/^Ação concluída/.test(t),oa=an&&j&&j.ok&&j.nada!=='Concluído';const ac=ok?[{action:'nota',title:'Anotar o que foi feito'}]:oa?[{action:'nota',title:'Anotar o que já fez'}].concat(j.atrasada?[{action:'adiar',title:'Adiar para amanhã'}]:[]):[];await self.registration.showNotification(t,{body:ok?b+' · toque para anotar o que foi feito':oa?b+' · toque para anotar o que já fez':b,icon:'icon-192.png',badge:'badge-96.png',tag:'bzd-atrasadas',silent:true,data:{url:ok||oa?'acoes.html#nota-'+d.id:'acoes.html#comvoce',id:oa&&j.atrasada?d.id:null},actions:ac})})());return}
const u=new URL(d.url||'acoes.html',self.registration.scope).href;e.waitUntil(clients.matchAll({type:'window',includeUncontrolled:true}).then(l=>{for(const c of l){if(c.url.startsWith(self.registration.scope)&&'navigate' in c)return c.navigate(u).then(x=>(x||c).focus()).catch(()=>clients.openWindow(u))}return clients.openWindow(u)}))});
