const C='bzd-v114',SH='bzd-share',FT='bzd-fontes';
/* instalação: guarda as páginas e os arquivos com ?v=N que elas usam, para o app abrir sem esperar a internet */
self.addEventListener('install',e=>{e.waitUntil((async()=>{const c=await caches.open(C);const nc=u=>new Request(u,{cache:'no-cache'});await c.addAll(['./','index.html','agenda.html','../manifest.webmanifest','icon-192.png','logo.png','acoes.html'].map(nc));for(const p of ['index.html','agenda.html','acoes.html']){try{const t=await (await c.match(p)).text();const us=[...new Set([...t.matchAll(/(?:src|href)="([^"?:#]+\?v=[\w.]+)"/g)].map(m=>m[1]))];await Promise.all(us.map(u=>c.add(nc(u)).catch(()=>{})))}catch(x){}}})());self.skipWaiting()});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C&&x!==SH&&x!==FT).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
async function inflate(u8,m){if(m===0)return new TextDecoder().decode(u8);return await new Response(new Blob([u8]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text()}
async function unzip(buf){const dv=new DataView(buf),u=new Uint8Array(buf);let e=buf.byteLength-22;while(e>=0&&dv.getUint32(e,true)!==0x06054b50)e--;if(e<0)return '';
  const n=dv.getUint16(e+10,true);let o=dv.getUint32(e+16,true),out=[];
  for(let i=0;i<n;i++){if(dv.getUint32(o,true)!==0x02014b50)break;const m=dv.getUint16(o+10,true),cs=dv.getUint32(o+20,true),nl=dv.getUint16(o+28,true),xl=dv.getUint16(o+30,true),cl=dv.getUint16(o+32,true),lo=dv.getUint32(o+42,true);
    const name=new TextDecoder().decode(u.subarray(o+46,o+46+nl));o+=46+nl+xl+cl;
    if(/\.txt$/i.test(name)){const st=lo+30+dv.getUint16(lo+26,true)+dv.getUint16(lo+28,true);out.push(await inflate(u.subarray(st,st+cs),m))}}
  return out.join('\n')}
async function compartilhar(req){let t=[],ni=0;const c=await caches.open(SH);for(let i=0;i<4;i++)await c.delete('img'+i);try{const f=await req.formData();['title','text','url'].forEach(k=>{const v=f.get(k);if(v)t.push(v)});
  for(const a of f.getAll('arq')){if(!a||!a.size)continue;if(/^image\//.test(a.type||'')){if(ni<4){await c.put('img'+ni,new Response(a,{headers:{'Content-Type':a.type}}));ni++}continue}const b=await a.arrayBuffer(),h=new Uint8Array(b,0,4);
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
  /* páginas: tenta a versão nova por até 1,8 s; se a internet demorar, abre a guardada e atualiza por trás */
  if(doc){const net=rede(req);e.waitUntil(net.then(()=>{},()=>{}));e.respondWith(new Promise(ok=>{let feito=0;const vai=r=>{if(!feito&&r){feito=1;ok(r)}};
    net.then(vai,()=>caches.match(req,{ignoreSearch:true}).then(r=>vai(r||Response.error())));
    setTimeout(()=>caches.match(req,{ignoreSearch:true}).then(r=>{if(r)vai(r)}),1800)}));return}
  /* o resto (ícones, logo): o guardado na hora e atualiza por trás */
  e.respondWith(caches.match(req,{ignoreSearch:true}).then(r=>{const net=rede(req);e.waitUntil(net.then(()=>{},()=>{}));return r||net}))});
// Aviso das atrasadas (notificação do próprio app): o servidor manda só um "toque"; aqui buscamos o texto e mostramos
const BZA='https://axbpgfktzmjtlntdhape.supabase.co/functions/v1/bzd-acoes';
/* aviso do app: o servidor manda só um "toque"; o texto vem de push_aviso (até dois avisos: o do dia e o resumo da semana) */
self.addEventListener('push',e=>{e.waitUntil((async()=>{let l=[{titulo:'BZD',texto:'Abra as Ações para ver o que está com você.',url:'acoes.html'}];try{const s=await self.registration.pushManager.getSubscription();if(s){const j=await (await fetch(BZA,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({acao:'push_aviso',endpoint:s.endpoint})})).json();if(j&&j.lista&&j.lista.length)l=j.lista;else if(j&&j.titulo)l=[j]}}catch(x){}for(const a of l){const um=!a.tipo&&a.ids&&a.ids.length===1;await self.registration.showNotification(a.titulo,{body:a.texto,icon:'icon-192.png',badge:'icon-192.png',tag:a.tipo==='semanal'?'bzd-semana':a.tipo==='concluida'?'bzd-concluida':'bzd-atrasadas',renotify:true,data:{url:a.url||'acoes.html',id:um?a.ids[0]:null},actions:um?[{action:'feito',title:'✓ Feito'},{action:'adiar',title:'Adiar para amanhã'}]:[]})}})())});
self.addEventListener('notificationclick',e=>{e.notification.close();const d=e.notification.data||{};
if((e.action==='adiar'||e.action==='feito')&&d.id){const fe=e.action==='feito';e.waitUntil((async()=>{let t=fe?'Não consegui concluir':'Não consegui adiar',b=fe?'Abra as Ações para concluir.':'Abra as Ações para mudar o prazo.';try{const s=await self.registration.pushManager.getSubscription();const j=await (await fetch(BZA,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({acao:fe?'push_feito':'push_adiar',endpoint:s&&s.endpoint,acao_id:d.id})})).json();if(j&&j.ok){t=fe?(j.nada?'Esta ação já estava concluída':'Ação concluída ✓'):(j.nada?'Esta ação já não está atrasada':'Prazo adiado para amanhã');b=(j.acao||'')+(fe||j.nada?'':' · amanhã o aviso lembra de novo.')}else if(j&&j.erro)b=j.erro}catch(x){}const ok=fe&&/^Ação concluída/.test(t);await self.registration.showNotification(t,{body:ok?b+' · toque para anotar o que foi feito':b,icon:'icon-192.png',badge:'icon-192.png',tag:'bzd-atrasadas',silent:true,data:{url:ok?'acoes.html#nota-'+d.id:'acoes.html#comvoce'},actions:ok?[{action:'nota',title:'Anotar o que foi feito'}]:[]})})());return}
const u=new URL(d.url||'acoes.html',self.registration.scope).href;e.waitUntil(clients.matchAll({type:'window',includeUncontrolled:true}).then(l=>{for(const c of l){if(c.url.startsWith(self.registration.scope)&&'navigate' in c)return c.navigate(u).then(x=>(x||c).focus()).catch(()=>clients.openWindow(u))}return clients.openWindow(u)}))});
