/* BZD — tema "case de estrada": ajustes de estrutura só visuais */
(function(){
  document.documentElement.classList.add(/agenda\.html/.test(location.pathname)?'pg-agenda':'pg-inicio');
  var I={
    agenda:'<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
    lancar:'<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
    inicio:'<svg viewBox="0 0 24 24"><path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/></svg>',
    contatos:'<svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><circle cx="17" cy="9" r="2.5"/><path d="M16 14.2a5 5 0 0 1 6 4.8"/></svg>',
    mais:'<svg viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h16"/></svg>',
    acoes:'<svg viewBox="0 0 24 24"><rect x="3.5" y="3.5" width="17" height="17" rx="3"/><path d="M8 12.5l2.8 2.8L16.5 9"/></svg>'
  };
  function icones(){
    document.querySelectorAll('#appNav a i, nav:not(#nav) button i').forEach(function(i){
      if(i.dataset.tm)return;var t=(i.parentNode.textContent||'').trim().toLowerCase();
      var k=/a[çc][õo]es/.test(t)?'acoes':/agenda/.test(t)?'agenda':/lan/.test(t)?'lancar':/in[ií]cio/.test(t)?'inicio':/contato/.test(t)?'contatos':/mais/.test(t)?'mais':'';
      if(k){i.innerHTML=I[k];i.dataset.tm=1;}
    });
  }
  /* Menu de baixo: Ações no lugar de Contatos (Contatos fica no Mais). Sem acesso a Ações, Contatos volta para o menu. */
  function lsJ(k){try{return JSON.parse(localStorage.getItem(k)||'null')}catch(e){return null}}
  function navPerm(eu){
    eu=eu||lsJ('bzd_eu');var pm=(eu&&eu.perm)||lsJ('bzd_perm')||{},adm=eu&&eu.papel==='admin';
    var D={agenda:2,lancar:1,acoes:1,contatos:1,checklist:2,rider:1,mais:0,equipe:0,midia:0};
    var ok=function(k){return !eu||adm||((pm[k]!=null?pm[k]:D[k])||0)>=1};
    var semAc=!ok('acoes');document.documentElement.classList.toggle('nav-sem-ac',semAc);
    var temM=adm||['mais','equipe','checklist','rider','acoes','contatos','midia'].some(function(k){return eu&&ok(k)});
    if(eu)['agenda','lancar'].forEach(function(k){document.querySelectorAll('#appNav a[data-k="'+k+'"]').forEach(function(a){if(!ok(k))a.style.display='none'})});
    var m2=document.getElementById('navMais2');if(m2&&temM&&eu)m2.style.display='';
    navBadge();
  }
  function navBadge(){
    var a=lsJ('bzd_ini_acoes'),n=a&&a.minhas||0;
    document.querySelectorAll('.navAc').forEach(function(b){
      var i=b.querySelector('i');if(!i)return;var e=i.querySelector('.navN');
      if(!n){if(e)e.remove();b.removeAttribute('aria-label');return}
      if(!e){e=document.createElement('b');e.className='navN';i.appendChild(e)}
      e.textContent=n>9?'9+':n;b.setAttribute('aria-label','Ações, '+n+' com você');
    });
  }
  window.bzNavPerm=navPerm;
  window.addEventListener('bz-login',function(e){var j=e.detail||{};navPerm(j.papel?j:null)});
  window.addEventListener('bz-acoes',function(){setTimeout(navBadge,0)});
  function fita(dt,passou){
    var m=String(dt||'').trim().match(/^(\S+)\s+(\d{1,2})/);if(!m)return null;
    var f=document.createElement('span');f.className='fita'+(passou?' passou':'');
    f.innerHTML='<b class="fl flz">'+flz(m[2])+'</b><i class="fl flz">'+flz(m[1].slice(0,3))+'</i>';return f;
  }
  /* Painel de embarque: cada letra numa plaquinha */
  function flz(t){return String(t==null?'':t).split('').map(function(c){return c===' '?'<span class="fc sp"> </span>':'<span class="fc">'+esc(c)+'</span>';}).join('');}
  window.bzFlap=flz;
  function plaquinhas(){
    document.querySelectorAll('.fl:not(.flz),.bz-pl-dt b:not(.flz),.bz-pl-dt i:not(.flz)').forEach(function(e){
      if(e.children.length)return;e.classList.add('fl','flz');e.innerHTML=flz(e.textContent.trim());});
  }
  /* as plaquinhas "rodam" antes de parar (uma vez por quadro; respeita reduzir movimento) */
  var mqR=window.matchMedia?matchMedia('(prefers-reduced-motion: reduce)'):{matches:false};
  var AZ='0123456789ABCDEFGHIJKLMNOPRSTUVZ';
  function roda(box){
    if(!box||box.dataset.rodou||mqR.matches)return;box.dataset.rodou=1;
    var cs=[].slice.call(box.querySelectorAll('.fl .fc:not(.sp)'));if(!cs.length)return;
    var fim=cs.map(function(c){return c.textContent;}),n=0;
    cs.forEach(function(c){c.classList.add('rd');});
    var t=setInterval(function(){n++;var vivo=0;
      cs.forEach(function(c,i){if(n>=3+i){if(c.classList.contains('rd')){c.textContent=fim[i];c.classList.remove('rd');}}else{vivo=1;c.textContent=AZ.charAt(Math.random()*AZ.length|0);}});
      if(!vivo)clearInterval(t);},55);
  }
  function esc(s){return BZD.esc(s)}
  function partir(t){var p=String(t||'').split(/\s+[–-]\s+/);var c=p.length>1?p.pop():'';return{nome:p.join(' – ')||t,cid:c};}
  function cards(){
    document.querySelectorAll('.card.sh:not(.bz)').forEach(function(c){
      var row=c.querySelector('.row');if(!row)return;
      var dt=row.querySelector('.dt'),tt=row.querySelector('.tt'),ch=row.querySelector('.chip'),sub=c.querySelector('.sub');
      var f=fita(dt&&dt.textContent,c.hasAttribute('style')&&/opacity/.test(c.getAttribute('style')));if(!f||!tt)return;
      var cs=tt.querySelector('.ttCasa'),casa=cs?cs.textContent.trim():'';if(cs)cs.remove();
      var p=partir(tt.textContent);
      var box=document.createElement('div');box.className='tx';box.style.minWidth='0';
      var subt=(sub&&sub.textContent.trim())||'';
      var HR=/^(?:até )?\d{1,2}(?::\d{2}|h(?:\d{2})?)?(?:[–-]\d{1,2}(?::\d{2}|h(?:\d{2})?)?)?(?=\s*·|\s*$)/;var hora=(subt.match(HR)||[''])[0];
      var loc=subt.replace(HR,'').replace(/^\s*·?\s*/,'');
      var N=function(x){return String(x||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');};
      var l2=N(loc.replace(new RegExp(',?\\s*'+p.cid.replace(/[.*+?^${}()|[\]\\\/]/g,'\\$&')+'$'),''));
      var nl=N(loc),pular=!nl||nl===N(p.cid)||nl.indexOf(N(p.nome))===0||(l2&&N(p.nome).indexOf(l2)===0);
      /* hora sempre no começo da linha, no mesmo formato (21:00 ou até 23:00); o fim fica dentro do show */
      var hh=hora.match(/^(até )?(\d{1,2})(?::(\d{2})|h(\d{2})?)?/),hf=hh?(hh[1]||'')+('0'+hh[2]).slice(-2)+':'+(hh[3]||hh[4]||'00'):'';
      if(casa&&nl.indexOf(N(casa))===0)pular=true;
      var extra=[casa,pular?'':loc,p.cid].filter(Boolean).filter(function(v,i,a){return a.map(N).indexOf(N(v))===i;}).map(esc).join(' · ');
      if(hf)extra='<b class="lnH">'+esc(hf)+'</b>'+(extra?' · '+extra:'');
      box.innerHTML='<div class="nm">'+esc(p.nome)+'</div>'+(extra?'<div class="lin">'+extra+'</div>':'');
      var eq=c.querySelector('.eqs');if(!eq){eq=document.createElement('div');eq.className='eqs';}
      if(ch)eq.insertBefore(ch,eq.firstChild);
      var ar=document.createElement('span');ar.className='ar';ar.setAttribute('aria-hidden','true');ar.textContent='›';
      c.insertBefore(ar,c.firstChild);c.insertBefore(box,c.firstChild);c.insertBefore(f,c.firstChild);
      c.appendChild(eq);
      c.classList.add('bz');
    });
  }
  /* próximo show: desenhado só dos campos que index-proximo-show.js põe no card (data-*), sem ler o texto de volta */
  function prox(){
    var el=document.getElementById('proxShow');if(!el||el.querySelector(':scope>.prox'))return;
    var d=el.dataset;if(!d.nome||!/^\d{4}-\d{2}-\d{2}$/.test(d.data||''))return;
    var meses=['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'],dias=['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'];
    var pd=d.data.split('-'),dt=new Date(+pd[0],+pd[1]-1,+pd[2]),ds=dias[dt.getDay()],mes=meses[dt.getMonth()];
    var hb=BZD.textoShow.hm(d.ini),hh=hb?('0'+hb.h).slice(-2)+':'+('0'+hb.m).slice(-2):'';
    var cr=d.aln==='critico',al=d.alt?'<span class="al '+(cr?'crit':'avi')+'" role="note" aria-label="'+esc((cr?'Alerta crítico: ':'Alerta: ')+d.alt)+'"><span aria-hidden="true">'+(cr?'🚨':'⚠️')+'</span><span class="alx">'+esc(d.alt)+'</span>'+(+d.alm>0?'<span class="alm">+'+(+d.alm)+'</span>':'')+(d.alv?'<span class="alv">você</span>':'')+'</span>':'';
    var falta=[d.eqf,d.cf].filter(Boolean).map(function(x){return '<span class="ef">⚠ '+esc(x)+'</span>';}).join(' · ');
    var rot='Próximo show · '+ds.toLowerCase()+', '+pd[2]+' de '+mes+(hh?' · '+BZD.textoShow.hora(d.ini):'');
    var cabP='<div class="pe-cab"><span><small>'+ds+'</small><span class="fl flz">'+flz(pd[2]+' '+mes.toUpperCase())+'</span></span>'+
      (hh?'<span><small>Hora</small><span class="fl flz am">'+flz(hh)+'</span></span>':'')+'</div>';
    var cid=[d.cid,d.mad].filter(Boolean).join(' · ');
    el.innerHTML='<div class="prox">'+cabP+
      '<div class="tx"><span class="rot">Próximo show</span><span class="nm">'+esc(d.nome)+'</span>'+(cid?'<span class="ct">'+esc(cid)+'</span>':'')+
      '<span class="eq"><span class="st '+esc(String(d.st||'').toUpperCase())+'">'+esc(d.st||'')+'</span>'+(falta?' · '+falta:'')+'</span>'+al+
      (d.loc?'<span class="lc">'+esc(d.loc)+'</span><span class="pxWz" role="link" tabindex="0" data-q="'+esc(d.loc)+'" aria-label="Abrir '+esc(d.loc)+' no Waze">Abrir no Waze</span>':'<span class="lc">Endereço a confirmar</span>')+'</div></div>';
    el.dataset.tm=el.innerHTML.length+'';el.setAttribute('aria-label',rot+' · '+d.nome+(cid?' · '+cid:''));
    roda(el.querySelector('.prox'));
  }
  /* Waze do card do próximo show: o card inteiro é link para o show, então o botão abre o Waze sem seguir o card */
  function pxWz(e){var w=e.target.closest&&e.target.closest('.pxWz');if(!w||(e.type==='keydown'&&e.key!=='Enter'&&e.key!==' '))return;e.preventDefault();e.stopPropagation();window.open('https://waze.com/ul?q='+encodeURIComponent(w.dataset.q||'')+'&navigate=yes','_blank','noopener');}
  document.addEventListener('click',pxWz,true);document.addEventListener('keydown',pxWz,true);
  function topo(){
    var t=document.querySelector('.shd .shTop:not(.bz)');if(!t)return;
    var h=t.querySelector('h2'),d=t.querySelector('.shDt');if(!h||!d)return;
    var ch=d.querySelector('.chip'),tx=d.textContent;if(ch)tx=tx.replace(ch.textContent,'').trim();var m=tx.match(/^(\S{3})\S*,\s*(\d{1,2})\s+de\s+([^·]+?)\s*(·.*)?$/i);if(!m)return;
    var f=document.createElement('span');f.className='fita grande';f.innerHTML='<b class="fl flz">'+flz(m[2])+'</b><i class="fl flz">'+flz(m[1])+'</i>';
    var p=partir(h.textContent);h.textContent=p.nome;
    if(p.cid){var c=document.createElement('div');c.className='ct';c.textContent=p.cid;h.after(c);}
    d.textContent=m[3].charAt(0).toUpperCase()+m[3].slice(1)+(m[4]?' '+m[4]:'');if(ch){d.appendChild(document.createTextNode(' '));d.appendChild(ch);}/* status com a cor dele, e quem edita ainda toca para trocar */
    t.insertBefore(f,h);t.classList.add('bz');roda(t);
  }
  function logo(){document.querySelectorAll('header img.lg, .brand img').forEach(function(i){if(!i.dataset.tm){i.src='logo.png';i.dataset.tm=1;}});}
  function inst(){var b=document.getElementById('instHome');if(b&&!b.dataset.tm){b.textContent='Instalar o app no celular';b.dataset.tm=1;}}
  function tudo(){try{icones();logo();cards();topo();prox();inst();plaquinhas();}catch(e){}}
  var ag=0;new MutationObserver(function(){if(ag)return;ag=1;requestAnimationFrame(function(){ag=0;tudo();});}).observe(document.documentElement,{childList:true,subtree:true});
  function ini(){tudo();try{navPerm()}catch(e){}}
  if(document.readyState!=='loading')ini();else document.addEventListener('DOMContentLoaded',ini);
})();

/* Transições de tela: abas deslizam, o show abre "puxando" a data em plaquinha e o nome da lista para o topo */
(function(){
  if(!document.startViewTransition)return;
  if(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  var cur=null,noCb=false,named=[],ultimo=null;
  function nomear(el,n){if(el){el.style.viewTransitionName=n;named.push(el);}}
  function limpar(){named.forEach(function(e){e.style.viewTransitionName='';});named=[];}
  function quadro(){return new Promise(function(r){var f=0;var ok=function(){if(!f){f=1;r();}};requestAnimationFrame(function(){requestAnimationFrame(ok);});setTimeout(ok,80);});}
  function cartao(id){return document.getElementById('c-'+id);}
  function vt(tipo,antes,fn,depois){
    if(noCb){fn();return;}
    if(cur){var p=cur;try{p.skipTransition();}catch(e){}p.updateCallbackDone.then(fn,fn);return;}
    document.documentElement.dataset.vt=tipo;
    try{antes&&antes();}catch(e){}
    var t;
    try{t=document.startViewTransition(async function(){limpar();noCb=true;try{fn();}finally{noCb=false;}await quadro();try{depois&&depois();}catch(e){}});}
    catch(e){limpar();fn();return;}
    cur=t;
    t.finished.catch(function(){}).then(function(){if(cur===t)cur=null;limpar();delete document.documentElement.dataset.vt;});
  }
  if(typeof window.abrirShow==='function'){
    var abrir0=window.abrirShow;
    window.abrirShow=function(id){var a=arguments,s=this;ultimo=id;
      vt('fwd',function(){var c=cartao(id);if(c){nomear(c.querySelector('.fita'),'bz-fita');nomear(c.querySelector('.nm'),'bz-tt');}},
        function(){abrir0.apply(s,a);},
        function(){nomear(document.querySelector('.shTop .fita'),'bz-fita');nomear(document.querySelector('.shTop h2'),'bz-tt');});
    };
  }
  if(typeof window.aba==='function'){
    var aba0=window.aba;
    window.aba=function(t){var a=arguments,s=this;
      var atual=(typeof ABA0!=='undefined')?ABA0:null;
      if(atual===t&&!cur){aba0.apply(s,a);return;}
      var volta=atual==='show'&&t==='agenda';
      vt(t==='show'?'fwd':(volta?'back':'tab'),
        function(){if(volta){nomear(document.querySelector('.shTop .fita'),'bz-fita');nomear(document.querySelector('.shTop h2'),'bz-tt');}},
        function(){aba0.apply(s,a);},
        function(){if(volta&&ultimo){var c=cartao(ultimo);if(c){nomear(c.querySelector('.fita'),'bz-fita');nomear(c.querySelector('.nm'),'bz-tt');}}});
    };
  }
})();

/* Movimento v2: cascata na primeira lista e vibração leve (Android) nos toques principais */
(function(){
  if(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  var feito=false;
  function cascata(){
    if(feito)return;
    var els=document.querySelectorAll('.card.sh.bz, .mes, .tiles>.tile');
    if(els.length<2)return;
    feito=true;var i=0;
    els.forEach(function(e){var r=e.getBoundingClientRect();if(r.top<innerHeight+40&&e.offsetParent){e.style.setProperty('--i',Math.min(i++,14));}});
    document.documentElement.classList.add('bz-intro');
    setTimeout(function(){document.documentElement.classList.remove('bz-intro');},1600);
  }
  var obs=new MutationObserver(function(){if(!feito)requestAnimationFrame(cascata);else obs.disconnect();});
  obs.observe(document.documentElement,{childList:true,subtree:true});
  setTimeout(function(){feito=true;obs.disconnect();},8000);
  function vib(ms){try{if(navigator.vibrate)navigator.vibrate(ms);}catch(e){}}
  document.addEventListener('click',function(e){
    var t=e.target.closest&&e.target.closest('nav button, nav a, .item, .btn:not(.sec), #stMenu button');
    if(t)vib(t.classList.contains('btn')?12:6);
  },true);
})();

/* Checklist: texto da etapa atual, barra de progresso e as etapas que faltam depois (Início e show) */
window.bzCkHtml=function(t){
  if(!t)return '';
  if(t.fim)return '<span class="ckTx ok">Tudo conferido, ida e volta ✓</span><span class="ckBar ok" role="img" aria-label="Tudo conferido"><i style="width:100%"></i></span>';
  var L=['Ida · Origem','Ida · Destino','Volta · Origem','Volta · Destino'],k=L.indexOf(t.lbl),rest=k<0?[]:L.slice(k+1);
  var pct=t.total?Math.round(t.done/t.total*100):0;
  var tx=(t.done===0&&k===0)?'Ida · Origem: ainda não começou · '+t.total+' itens':t.lbl+': faltam <b>'+t.falta+'</b> de '+t.total;
  return '<span class="ckTx">'+tx+'</span><span class="ckBar" role="img" aria-label="'+pct+'% conferido nesta etapa"><i style="width:'+pct+'%"></i></span>'+
    (rest.length?'<span class="ckDep">Depois: '+(rest.length>1?rest.slice(0,-1).join(', ')+' e '+rest[rest.length-1]:rest[0])+'</span>':'');
};

/* Contagem animada até o próximo show (Início) */
(function(){
  var segs=null;
  function alvo(el){
    var d=el.dataset.data;if(!/^\d{4}-\d{2}-\d{2}$/.test(d||''))return null;
    var m=String(el.dataset.ini||'').match(/(\d{1,2})(?:\s*[:h]\s*(\d{2}))?/);
    var h=m?+m[1]:0,mi=m&&m[2]?+m[2]:0;
    var p=d.split('-');var t=new Date(+p[0],+p[1]-1,+p[2],h,mi,0);
    if(m&&h<6)t.setDate(t.getDate()+1);/* até 6h conta como a noite anterior, igual à Agenda */
    return {t:t,temHora:!!m};
  }
  function monta(box){
    var semH=!String((document.getElementById('proxShow')||{dataset:{}}).dataset.ini||'').trim();box.innerHTML='<span class="cdl">Faltam<b>'+(semH?'horário a definir':'até o próximo show')+'</b></span>'+
      ['dias','h','min','s'].map(function(u){return '<span class="sg"><b>0</b><i>'+u+'</i></span>';}).join('');
    segs=[].slice.call(box.querySelectorAll('.sg b'));
  }
  function tick(){
    var el=document.getElementById('proxShow');
    var box=document.getElementById('bzCd');
    if(!el||el.style.display==='none'||!el.dataset.data){if(box)box.hidden=true;return;}
    var a=alvo(el);if(!a)return;
    if(!box){box=document.createElement('div');box.id='bzCd';el.insertAdjacentElement('afterend',box);monta(box);}
    if(!segs)monta(box);
    box.hidden=false;
    var ms=a.t-new Date();
    if(!a.temHora){
      /* sem horário de início: nunca "acontecendo agora" (dia todo na agenda Google = horário faltando) */
      var hj=new Date();hj.setHours(0,0,0,0);var dd=Math.round((a.t-hj)/864e5);
      box.classList.remove('agora');box.classList.add('msg');
      var lb0=box.querySelector('.cdl'),bb0=lb0.querySelector('b');
      var mo=el.dataset.mont,t1=dd<=0?'':'Faltam',t2=dd<=0?'Show hoje · '+(mo?'montagem '+mo:'horário a definir'):'horário a definir';
      if(lb0.firstChild.nodeValue!==t1)lb0.firstChild.nodeValue=t1;if(bb0.firstChild.nodeValue!==t2)bb0.firstChild.nodeValue=t2;
      segs.forEach(function(b,i){b.parentNode.hidden=!(i===0&&dd>0);});
      if(dd>0){var tx0=String(dd);if(segs[0].firstChild.nodeValue!==tx0){segs[0].firstChild.nodeValue=tx0;segs[0].classList.remove('tk');void segs[0].offsetWidth;segs[0].classList.add('tk');}var u0=segs[0].nextSibling;var ut0=dd===1?'dia':'dias';if(u0.firstChild.nodeValue!==ut0)u0.firstChild.nodeValue=ut0;}
      return;
    }
    if(ms<=0){
      var ag=ms>-5*36e5;box.classList.toggle('agora',ag);box.classList.add('msg');
      var lb=box.querySelector('.cdl');if(lb.firstChild.nodeValue!=='')lb.firstChild.nodeValue='';
      var bb=lb.querySelector('b');var tx=ag?'Show acontecendo agora':'Show de hoje';if(bb.firstChild.nodeValue!==tx)bb.firstChild.nodeValue=tx;
      segs.forEach(function(s){s.parentNode.hidden=true;});return;
    }
    box.classList.remove('msg');
    /* a mais de um dia: só os dias; no dia do show: horas e minutos */
    var pd=String(el.dataset.data).split('-'),hj=new Date();hj.setHours(0,0,0,0);
    var dd=Math.round((new Date(+pd[0],+pd[1]-1,+pd[2])-hj)/864e5);
    var s=Math.floor(ms/1000),v=[dd,Math.floor(s/3600),Math.floor(s%3600/60),0];
    segs.forEach(function(b,i){
      var mostra=dd>0?i===0:(i===2||(i===1&&v[1]>0));
      b.parentNode.hidden=!mostra;
      var txt=i===0?String(v[i]).padStart(2,'0'):(i===1?String(v[i]):String(v[i]).padStart(2,'0'));
      if(b.firstChild.nodeValue!==txt){b.firstChild.nodeValue=txt;b.classList.remove('tk');void b.offsetWidth;b.classList.add('tk');}
    });
    var un=segs[0].nextSibling;var ut=v[0]===1?'dia':'dias';if(un.firstChild.nodeValue!==ut)un.firstChild.nodeValue=ut;
  }
  if(!document.getElementById('v-home'))return;
  setInterval(tick,1000);setTimeout(tick,300);
})();

/* Movimento v3: cascata ao abrir mês passado e contagem dos totais por mês */
(function(){
  if(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  document.addEventListener('toggle',function(e){var d=e.target;if(!d.classList||!d.classList.contains('mesP')||!d.open)return;var i=0;[].forEach.call(d.children,function(c){if(c.tagName!=='SUMMARY')c.style.setProperty('--i',Math.min(i++,12));});},true);
  var contado=false;
  function conta(){
    if(contado)return;var els=document.querySelectorAll('.mes .mq');if(!els.length)return;contado=true;
    var alvos=[].map.call(els,function(el){var n=el.firstChild;return n&&n.nodeType===3?{n:n,t:n.nodeValue}:null;}).filter(Boolean);
    var t0=performance.now(),dur=700;
    function passo(t){var p=Math.min(1,(t-t0)/dur),e=1-Math.pow(1-p,3);
      alvos.forEach(function(a){a.n.nodeValue=a.t.replace(/\d+/g,function(x){return String(Math.round(+x*e));});});
      if(p<1)requestAnimationFrame(passo);}
    requestAnimationFrame(passo);
  }
  var ob=new MutationObserver(function(){if(contado){ob.disconnect();return;}requestAnimationFrame(conta);});
  ob.observe(document.documentElement,{childList:true,subtree:true});
  setTimeout(function(){contado=true;ob.disconnect();},8000);
})();

/* Painel de embarque: uma linha amarela acende quando salva ou confirma, uma linha vermelha se apaga quando apaga ou desfaz
   (nomes antigos cola/rasga mantidos para quem chama bzFita).
   Curto (até 0,5 s), só transform e opacidade, respeita "reduzir movimento"; vibração curta no Android. */
(function(){
  var mq=window.matchMedia?matchMedia('(prefers-reduced-motion: reduce)'):{matches:false};
  var ult=0;
  function fx(el,tipo){
    if(!el||!el.getBoundingClientRect||!document.body)return;
    var agora=Date.now();if(agora-ult<250)return;ult=agora;
    try{if(navigator.vibrate&&!mq.matches)navigator.vibrate(tipo==='rasga'?[10,40,14]:14);}catch(e){}
    if(mq.matches)return;
    var r=el.getBoundingClientRect();if(r.width<8||r.bottom<0||r.top>innerHeight)return;
    var w=Math.round(Math.min(Math.max(r.width*.42,70),170));
    var d=document.createElement('div');d.className='bzFx bzFx-'+tipo;d.setAttribute('aria-hidden','true');
    d.style.left=Math.round(Math.max(4,Math.min(innerWidth-w-4,r.left+r.width/2-w/2)))+'px';
    d.style.top=Math.round(Math.max(2,r.top-8))+'px';d.style.width=w+'px';
    if(tipo==='rasga')d.innerHTML='<i></i><i></i>';
    document.body.appendChild(d);setTimeout(function(){d.remove();},560);
    var k='bzFxA-'+tipo;el.classList.remove('bzFxA-cola','bzFxA-rasga');void el.offsetWidth;el.classList.add(k);
    setTimeout(function(){el.classList.remove(k);},520);
  }
  window.bzFita=fx;
  var APAGA=/apagar|excluir|remover|tirar|desfazer|descartar|cancelar o|limpar/i;
  /* o que a pessoa tocou por último, para a fita rasgar em cima dele */
  var tocado=null;
  document.addEventListener('pointerdown',function(e){var t=e.target;tocado=t&&t.closest?(t.closest('.card,.hmRow,.hmLin,.item,.acC,.alc,.eqr,.ev,li,tr,[data-id]')||t):null;},true);
  var c0=window.confirm;
  window.confirm=function(m){var ok=c0.apply(window,arguments);if(ok&&APAGA.test(String(m||'')))fx(tocado,'rasga');return ok;};
  /* Desfazer */
  document.addEventListener('click',function(e){var b=e.target&&e.target.closest&&e.target.closest('button');if(!b)return;
    if(/^\s*desfazer/i.test(b.textContent||''))fx(b.closest('[role=status],.acToast,.msg')||b,'rasga');
    else if(b.closest('.item'))setTimeout(function(){var it=b.closest('.item');if(it&&it.classList.contains('ck'))fx(it.querySelector('.box')||it,'cola');},60);
  },true);
  document.addEventListener('click',function(e){var it=e.target&&e.target.closest&&e.target.closest('.item');if(!it||e.target.closest('button'))return;
    setTimeout(function(){if(it.isConnected&&it.classList.contains('ck'))fx(it.querySelector('.box')||it,'cola');},60);},true);
  /* mensagens de sucesso e o aviso das Ações */
  function olha(muts){
    for(var i=0;i<muts.length;i++){var m=muts[i];
      if(m.type==='attributes'){var t=m.target;if(t.id==='acToast'&&!t.hidden)fx(t,/voltou|desfe|apag|exclu|remov/i.test(t.textContent||'')?'rasga':'cola');continue;}
      for(var j=0;j<m.addedNodes.length;j++){var n=m.addedNodes[j];
        if(n.nodeType!==1||!n.classList)continue;if(n.classList.contains('msg')&&n.classList.contains('ok'))fx(n,'cola');else if(n.parentNode&&n.parentNode.id==='acToast'&&!n.parentNode.hidden&&n.tagName==='SPAN')fx(n.parentNode,/voltou|desfe|apag|exclu|remov/i.test(n.textContent||'')?'rasga':'cola');}
    }
  }
  function liga(){if(!document.body)return setTimeout(liga,50);new MutationObserver(olha).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden']});}
  liga();
})();

/* Imagens geradas (PNG/PDF) no padrão Painel de embarque: fundo preto, plaquinhas e rótulos em letra condensada.
   Mantém os nomes antigos (fita, rotulo) para quem já chama bzCanvas. */
(function () {
  var C = { painel:BZD.COR.fundo, sulco:BZD.COR.sup, fundo:BZD.COR.fundo, fita:BZD.COR.dest, marca:BZD.COR.destTx, caneta:BZD.COR.destTx, risco:BZD.COR.erc, led:BZD.COR.dest, verde:BZD.COR.okc, laranja:BZD.COR.atc, verm:BZD.COR.erc, giz:BZD.COR.tx1, poe:BZD.COR.tx2, linha:BZD.COR.linha, flap:BZD.COR.flap };
  function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function fundo(c, W, H) {
    c.fillStyle = C.fundo; c.fillRect(0, 0, W, H);
    c.fillStyle = C.fita; c.fillRect(0, 0, W, Math.max(4, Math.round(W / 180)));
  }
  /* placa: retângulo de canto pequeno; cor amarela = destaque, escura = plaquinha com a dobra no meio */
  function fita(c, x, y, w, h, rot, cor) {
    c.save(); var r = Math.min(8, h * .18);
    if (!cor || cor === C.fita) { c.fillStyle = C.fita; rr(c, x, y, w, h, r); c.fill(); }
    else { var g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, '#2a2a2f'); g.addColorStop(.5, '#2a2a2f'); g.addColorStop(.5, '#1a1a1d'); g.addColorStop(1, '#1a1a1d'); c.fillStyle = g; rr(c, x, y, w, h, r); c.fill();
      c.fillStyle = 'rgba(0,0,0,.75)'; c.fillRect(x, y + h / 2 - .5, w, 1); }
    c.restore();
  }
  function rotulo(c, txt, x, y, px, rot, cor, tinta) {
    txt = String(txt).toUpperCase();
    c.save(); c.font = '700 ' + px + 'px Painel, Arquivo, sans-serif'; var w = c.measureText(txt).width + px * .9, h = px * 1.45;
    var amarelo = !cor || cor === C.fita;
    fita(c, x, y, w, h, 0, amarelo ? C.fita : cor);
    c.fillStyle = tinta && tinta !== C.caneta && tinta !== C.marca ? tinta : (amarelo ? C.marca : C.giz); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(txt, x + w / 2, y + h / 2 + px * .04); c.restore(); return { w: w, h: h };
  }
  function pronto() { try { return Promise.all([document.fonts.load('700 40px Painel'), document.fonts.load('700 40px Plaqueta'), document.fonts.load('600 20px Arquivo')]); } catch (e) { return Promise.resolve(); } }
  window.bzCanvas = { cor: C, fundo: fundo, fita: fita, rotulo: rotulo, pronto: pronto };
})();

/* Avisos (alert) como plaqueta escura com faixa amarela na parte de baixo da tela, no padrão do app. confirm() continua nativo porque precisa esperar a resposta. */
(function () {
  if (window.bzAvisoFita) return; window.bzAvisoFita = 1;
  var st = document.createElement('style');
  st.textContent = '#bzNota{position:fixed;left:50%;bottom:calc(84px + env(safe-area-inset-bottom));z-index:2147483000;width:min(92vw,440px);box-sizing:border-box;transform:translateX(-50%);background:var(--sup);color:var(--tx1);border:1px solid var(--linha);border-left:4px solid var(--destL);border-radius:6px;padding:14px 52px 14px 14px;font:600 15px/1.4 Arquivo,system-ui,sans-serif;box-shadow:0 10px 24px rgba(0,0,0,.6);white-space:pre-line;overflow-wrap:anywhere}' +
    '#bzNota button{position:absolute;right:6px;top:50%;transform:translateY(-50%);min-width:44px;min-height:44px;border:0;background:none;color:inherit;font:700 20px/1 Painel,Arquivo,sans-serif;cursor:pointer}';
  (document.head || document.documentElement).appendChild(st);
  var tm;
  window.alert = function (m) {
    var n = document.getElementById('bzNota');
    if (!n) { n = document.createElement('div'); n.id = 'bzNota'; n.setAttribute('role', 'alert'); n.innerHTML = '<span></span><button type="button" aria-label="Fechar aviso">✕</button>'; n.lastChild.onclick = function () { fecha(); }; (document.body || document.documentElement).appendChild(n); }
    n.firstChild.textContent = String(m == null ? '' : m); n.hidden = false;
    if (window.bzFita) try { window.bzFita(n, 'cola'); } catch (e) {}
    clearTimeout(tm); tm = setTimeout(fecha, Math.max(4500, String(m || '').length * 70));
    function fecha() { clearTimeout(tm); var x = document.getElementById('bzNota'); if (!x) return; if (window.bzFita) { try { window.bzFita(x, 'rasga'); } catch (e) {} setTimeout(function () { x.remove(); }, 380); } else x.remove(); }
  };
})();

/* versão nova do app: a página abriu da cópia guardada e o aplicativo achou uma versão mais nova por trás.
   Atualiza sozinho quando ninguém está digitando; se houver algo escrito, mostra o aviso com o botão Atualizar.
   Confere ao abrir e toda vez que a pessoa volta para o app (Android deixa o app aberto em segundo plano por dias). */
(function () {
  if (!('serviceWorker' in navigator) || window.bzNovaV) return; window.bzNovaV = 1;
  var pend = false, ult = 0;
  /* só conta o que a pessoa escreveu e ainda não gravou: campo aberto com o valor de sempre (folha de horários, edição do show)
     não segura a versão nova, senão a cópia antiga continua gravando (Confra Sabin, 18/12/2026) */
  function mexido(x) {
    if (!x.offsetParent && x !== document.activeElement) return false;
    if (x.tagName === 'SELECT') return [].some.call(x.options, function (o) { return o.selected !== o.defaultSelected; });
    if (x.type === 'checkbox' || x.type === 'radio') return x.checked !== x.defaultChecked;
    if (/^(hidden|button|submit|file)$/.test(x.type)) return false;
    return x.value !== x.defaultValue;
  }
  function digitando() {
    return [].some.call(document.querySelectorAll('input,textarea,select'), mexido);
  }
  function recarrega() { try { var t = +sessionStorage.getItem('bzdRec') || 0; if (Date.now() - t < 30000) return false; sessionStorage.setItem('bzdRec', Date.now()); } catch (e) {} BZD.atualizar(); return true; }
  function aviso() {
    if (document.getElementById('bzNova')) return;
    var st = document.createElement('style');
    st.textContent = '#bzNova{position:fixed;left:50%;top:calc(10px + env(safe-area-inset-top));z-index:2147483001;transform:translateX(-50%);display:flex;align-items:center;gap:10px;background:var(--dest);color:var(--destTx);border-radius:6px;padding:8px 10px 8px 16px;font:600 14px/1.3 Arquivo,system-ui,sans-serif;box-shadow:0 8px 20px rgba(0,0,0,.5);max-width:92vw}#bzNova button{min-height:44px;border:0;border-radius:8px;background:var(--destTx);color:var(--destL);font:700 15px Painel,Arquivo,sans-serif;letter-spacing:.05em;text-transform:uppercase;border-radius:4px;padding:0 14px;cursor:pointer}';
    document.head.appendChild(st);
    var n = document.createElement('div'); n.id = 'bzNova'; n.setAttribute('role', 'status');
    n.innerHTML = '<span>Tem versão nova do app.</span><button type="button">Atualizar</button>';
    n.querySelector('button').onclick = function () { BZD.atualizar(); };
    document.body.appendChild(n);
    if (window.bzFita) try { window.bzFita(n, 'cola'); } catch (e) {}
  }
  function nova() { pend = true; if (document.visibilityState === 'visible' && !digitando() && recarrega()) return; aviso(); }
  function checa() {
    var c = navigator.serviceWorker.controller; if (!c || Date.now() - ult < 60000) return; ult = Date.now();
    try { c.postMessage({ bzd: 'checar', url: location.href }); } catch (e) {}
  }
  navigator.serviceWorker.addEventListener('message', function (ev) { if (ev.data && ev.data.bzd === 'nova') nova(); });
  document.addEventListener('visibilitychange', function () { if (document.visibilityState !== 'visible') return; if (pend && !digitando() && recarrega()) return; checa(); });
  setTimeout(checa, 4000);
})();

/* Modo dia e noite (15/12/2026). Padrão: igual ao celular. Mais > Aparência troca à mão e guarda em bzd_modo.
   Cada página já põe html[data-modo] no <head> antes de desenhar, para não piscar. */
(function () {
  var K = 'bzd_modo', H = document.documentElement;
  function le() { try { var m = localStorage.getItem(K); return m === 'dia' || m === 'noite' ? m : 'auto'; } catch (e) { return 'auto'; } }
  function aplica(m) { if (m === 'auto') delete H.dataset.modo; else H.dataset.modo = m; }
  aplica(le());
  window.bzModo = function (m) {
    if (m !== 'dia' && m !== 'noite') m = 'auto';
    try { if (m === 'auto') localStorage.removeItem(K); else localStorage.setItem(K, m); } catch (e) {}
    aplica(m); marca();
  };
  var NOMES = [['auto', 'Igual ao celular'], ['dia', 'Dia'], ['noite', 'Noite']];
  function marca() {
    var m = le();
    document.querySelectorAll('.bzModoC button[data-m]').forEach(function (b) {
      var on = b.dataset.m === m; b.classList.toggle('on', on); b.setAttribute('aria-checked', on ? 'true' : 'false');
    });
  }
  function poe() {
    var mx = document.getElementById('mxLinks');
    if (!mx || document.querySelector('.bzModoC')) return;
    var c = document.createElement('div'); c.className = 'card bzModoC';
    c.innerHTML = '<div class="bzModoT"><b>Aparência</b><span>Fundo claro de dia, escuro à noite, ou igual ao celular</span></div>' +
      '<div class="seg" role="radiogroup" aria-label="Aparência">' +
      NOMES.map(function (n) { return '<button type="button" role="radio" data-m="' + n[0] + '">' + n[1] + '</button>'; }).join('') + '</div>';
    c.addEventListener('click', function (e) { var b = e.target.closest('button[data-m]'); if (b) window.bzModo(b.dataset.m); });
    mx.parentNode.insertBefore(c, mx.nextSibling);
    marca();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', poe); else poe();
})();
