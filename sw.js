const C='bzd-v6';const F=['./','index.html','manifest.webmanifest','icon-192.png','icon-512.png','icon-180.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(F)));self.skipWaiting();});
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(u.origin!==location.origin)return;/* abrir o app: vai direto para agenda/ sem baixar a página de passagem */if(e.request.mode==='navigate'&&/\/bzd\/(index\.html)?$/.test(u.pathname)){e.respondWith(Response.redirect(new URL('agenda/'+u.search,u.href).href,302));return}if(e.request.method!=='GET')return;e.respondWith(fetch(e.request.url,{cache:'no-cache',credentials:'same-origin'}).catch(()=>caches.match(e.request)));});
