// Agenda: menu de status do show (toque no status da lista)
// Parte da tela agenda.html (etapa 6: telas em módulos), carregada no mesmo lugar onde o código ficava.
(function(){const ST=['CONFIRMADO','ON','NEGOCIANDO','RESERVADO','PARTICIPAÇÃO','A CONFIRMAR'];
function fecha(){const m=document.getElementById('stMenu');if(m)m.remove()}
function marcaAdm(){document.body.classList.toggle('adm',!!(typeof EU!=='undefined'&&EU&&pode('agenda',3)))}
document.addEventListener('bz-eu',marcaAdm);marcaAdm();
document.addEventListener('click',async function(e){const b=e.target.closest('#stMenu button');if(b){e.stopPropagation();const id=b.dataset.id,st=b.dataset.st;fecha();const s=SHOWS.find(x=>x.id===id);if(!s)return;const ant=s.status;
  s.status=st==='A CONFIRMAR'?'':st;document.querySelectorAll(':is(.chip,.st)[data-id="'+CSS.escape(id)+'"]').forEach(c=>{c.className=(c.classList.contains('st')?'st ':'chip ')+s.status;c.textContent=c.classList.contains('st')&&st!=='ON'?st.toLowerCase():st});
  try{await gravarShow(id,{...s},{...s,status:ant});await carregar();if(!$('t-show').classList.contains('hide'))abrirShow(id)}catch(x){s.status=ant;alert(x instanceof TypeError?'Sem internet agora. Tente de novo quando o sinal voltar.':x.message);carregar()}return}
  if(e.target.closest('#stMenu'))return;fecha();
  const c=e.target.closest('.chip[data-id],.st[data-id]');if(!c||!(typeof EU!=='undefined'&&EU&&pode('agenda',3)))return;e.stopPropagation();e.preventDefault();
  const id=c.dataset.id,s=SHOWS.find(x=>x.id===id);if(!s)return;const cur=s.status||'A CONFIRMAR';
  const m=document.createElement('div');m.id='stMenu';m.innerHTML=(cur!=='CONFIRMADO'?'<button class="cf" data-id="'+esc(id)+'" data-st="CONFIRMADO">✅ Confirmar show</button>':'')+ST.map(x=>'<button data-id="'+esc(id)+'" data-st="'+x+'" class="'+(x===cur?'on':'')+'">'+(x===cur?'● ':'')+x+'</button>').join('');
  document.body.appendChild(m);const r=c.getBoundingClientRect(),w=m.offsetWidth,h=m.offsetHeight;m.style.left=Math.max(8,Math.min(innerWidth-w-8,r.right-w))+'px';m.style.top=(r.bottom+h+8>innerHeight?Math.max(8,r.top-h-6):r.bottom+6)+'px'},true);
addEventListener('scroll',fecha,{passive:true})})();
