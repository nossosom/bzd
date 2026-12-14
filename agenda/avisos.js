/* BZD: modo consulta, avisos de ações (dentro do app) e painel do produtor (dez/2026) */
(function(){
  var COD=null,EU=null,PERM=null;
  try{COD=localStorage.getItem('bzd_cod');EU=JSON.parse(localStorage.getItem('bzd_eu')||'null');PERM=JSON.parse(localStorage.getItem('bzd_perm')||'null');}catch(e){}
  if(!COD)return;
  var PDEF={agenda:2,checklist:2,acoes:1};
  var ADM=!!(EU&&EU.papel==='admin');
  function pode(k,n){if(ADM)return true;var p=PERM||PDEF;return ((p[k]!=null?p[k]:PDEF[k])||0)>=n;}
  var HOME=!!document.getElementById('v-home');
  var AGENDA=!!document.getElementById('t-agenda');

  /* 1. Modo consulta removido em dez/2026: todo mundo abre no Início, que ficou simples */

  var BASE='https://axbpgfktzmjtlntdhape.supabase.co/functions/v1/';
  function api(fn,acao,dados){return fetch(BASE+fn,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(Object.assign({acao:acao,codigo:COD},dados||{}))}).then(function(r){return r.json();}).then(function(j){if(j&&j.erro)throw new Error(j.erro);return j;});}
  function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
  function iso(d){return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
  var hoje=iso(new Date());var hojeShow=iso(new Date(Date.now()-5*36e5));/* até 5h conta como a noite anterior */
  function dias(a,b){return Math.round((new Date(b+'T12:00:00')-new Date(a+'T12:00:00'))/864e5);}
  function dm(s){var p=String(s||'').slice(0,10).split('-');return p.length===3?p[2]+'/'+p[1]:'';}
  function lugar(){
    if(HOME){var t=document.querySelector('#v-home .tiles');if(!t)return null;var px=document.getElementById('proxShow');if(px&&px.parentNode===t){var cd=document.getElementById('bzCd');var dep=(cd&&cd.previousElementSibling===px)?cd:px;var du=document.getElementById('hmDuo');if(du&&du.previousElementSibling===dep)dep=du;return {pai:t,antes:dep.nextSibling};}return {pai:t.parentNode,antes:t};}
    if(AGENDA){var a=document.getElementById('t-agenda');return a?{pai:a.parentNode,antes:a}:null;}
    return null;
  }
  function inserir(el){var l=lugar();if(!l)return false;l.pai.insertBefore(el,l.antes);return true;}

  /* 2. Avisos de ações: prazo em até 2 dias (ou vencido) e ação parada há 7+ dias */
  function avisos(){
    var P=window.BZ_ACOES_P=api('bzd-acoes','acoes_listar');
    P.then(function(j){try{var eu0=j.eu||{},ab0=(j.acoes||[]).filter(function(x){return x.status!=='Concluído';});var mi0=ab0.filter(function(x){return String(x.responsavel_id)===String(eu0.id);});localStorage.setItem('bzd_ini_acoes',JSON.stringify({abertas:ab0.length,minhas:mi0.length,atr:mi0.filter(function(x){return x.prazo_data&&String(x.prazo_data)<hoje;}).length}));}catch(e){}try{if(HOME)pushFaixa(mi0.length);}catch(e){}try{window.dispatchEvent(new CustomEvent('bz-acoes',{detail:j}));}catch(e){}},function(){});
    P.then(function(j){
      var eu=j.eu||{};var evo=j.evolucoes||[];
      var ult={};evo.forEach(function(e){var d=String(e.criado_em||'').slice(0,10);if(d&&(!ult[e.acao_id]||d>ult[e.acao_id]))ult[e.acao_id]=d;});
      var lst=[];
      (j.acoes||[]).forEach(function(a){
        if(String(a.responsavel_id)!==String(eu.id)||a.status==='Concluído')return;
        var pz=String(a.prazo_data||a.prazo||'').slice(0,10),motivo=null,peso=9;
        if(/^\d{4}-\d{2}-\d{2}$/.test(pz)){var dd=dias(hoje,pz);if(dd<0){motivo='prazo venceu em '+dm(pz);peso=0;}else if(dd===0){motivo='prazo é hoje';peso=1;}else if(dd<=2){motivo='prazo '+(dd===1?'amanhã':'em '+dd+' dias');peso=2;}}
        if(!motivo){var u=ult[a.id]||String(a.atualizado_em||'').slice(0,10);if(u){var pd=dias(u,hoje);if(pd>=7){motivo='parada há '+pd+' dias';peso=3;}}}
        if(motivo)lst.push({t:a.acao||a.tema||'Ação',m:motivo,p:peso});
      });
      lst.sort(function(x,y){return x.p-y.p;});
      /* no Início os avisos entram na linha Ações de "Com você" (inicio.js); na Agenda continuam como faixa */
      if(HOME){window.BZ_AVISOS=lst;try{window.dispatchEvent(new CustomEvent('bz-avisos',{detail:lst}));}catch(e){}return;}
      if(!lst.length)return;
      var box=document.createElement('a');box.id='bzAvisos';box.href='acoes.html';box.className='bz-aviso';
      box.innerHTML='<span class="bz-av-ic" aria-hidden="true">'+lst.length+'</span><span class="bz-av-tx"><b>'+(lst.length===1?'1 ação sua precisa de atenção':lst.length+' ações suas precisam de atenção')+'</b>'+
        lst.slice(0,2).map(function(x){return '<span><em>'+esc(x.m)+'</em> · '+esc(x.t)+'</span>';}).join('')+(lst.length>2?'<span>e mais '+(lst.length-2)+'</span>':'')+'</span><span class="bz-av-ar" aria-hidden="true">›</span>';
      inserir(box);
    }).catch(function(){});
  }


  /* 2b. Faixa no Início para ligar o aviso das 9h: só para quem tem ações suas, aparece até ligar ou fechar (não volta) */
  var PUSH_K='bzd_push_faixa';
  function u8(b){var s=atob((b+'='.repeat((4-b.length%4)%4)).replace(/-/g,'+').replace(/_/g,'/'));return Uint8Array.from(s,function(c){return c.charCodeAt(0);});}
  function pushFaixa(n){
    if(!n||document.getElementById('bzPush'))return;
    try{if(localStorage.getItem(PUSH_K))return;}catch(e){}
    if(!('serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window)||Notification.permission==='denied')return;
    navigator.serviceWorker.ready.then(function(r){return r.pushManager.getSubscription();}).then(function(sb){
      if(sb||document.getElementById('bzPush'))return;
      var box=document.createElement('div');box.id='bzPush';box.className='bz-aviso bz-push';box.setAttribute('role','region');box.setAttribute('aria-label','Aviso das 9h');
      box.innerHTML='<span class="bz-av-ic" aria-hidden="true">🔔</span><span class="bz-av-tx"><b>Suas ações no celular, às 9h</b><span>Um aviso por dia, só se alguma ação sua atrasar ou vencer no dia.</span></span><button type="button" class="bz-ps-on">Ligar</button><button type="button" class="bz-ps-x" aria-label="Fechar e não mostrar de novo">×</button>';
      var fim=function(txt){try{localStorage.setItem(PUSH_K,'1');}catch(e){}if(!txt){box.remove();return;}box.querySelector('.bz-av-tx').innerHTML='<b>'+txt+'</b>';box.querySelectorAll('button').forEach(function(b){b.remove();});setTimeout(function(){box.remove();},4000);};
      box.querySelector('.bz-ps-x').onclick=function(){fim('');};
      box.querySelector('.bz-ps-on').onclick=function(){
        var bt=this;bt.disabled=true;bt.textContent='Ligando…';
        Notification.requestPermission().then(function(pm){
          if(pm!=='granted'){fim(pm==='denied'?'As notificações ficaram bloqueadas. Dá para liberar nas configurações do site.':'');throw 0;}
          return Promise.all([navigator.serviceWorker.ready,api('bzd-acoes','push_chave')]);
        }).then(function(x){var r=x[0];return r.pushManager.getSubscription().then(function(sb){return sb||r.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:u8(x[1].chave)});});
        }).then(function(sb){return api('bzd-acoes','push_inscrever',{endpoint:sb.endpoint});
        }).then(function(){fim('Aviso ligado ✓ Chegou uma notificação de teste.');
        }).catch(function(e){if(e===0)return;bt.disabled=false;bt.textContent='Ligar';var t=box.querySelector('.bz-av-tx span');if(t)t.textContent='Não consegui ligar agora. Tente de novo ou use o botão 🔔 Aviso 9h em Ações.';});
      };
      inserir(box);
    }).catch(function(){});
  }

  /* 3. Painel do produtor (só admin, no topo do Início): o que falta alimentar nos próximos shows */
  function temEq(info){info=String(info||'');return /^[^\n:]+:[ \t]*(SIM|N[ÃA]O)[ \t]*$/mi.test(info)||/^[ \t]*Mesa de som[ \t]*:[ \t]*\S/mi.test(info);}
  function painel(){
    /* desenha já com a cópia guardada do Início e troca quando a resposta nova chega (uma chamada só, a mesma do Próximo show) */
    try{var c=JSON.parse(localStorage.getItem('bzd_ini_shows')||'null');if(c&&c.shows)painelDe(c);}catch(e){}
    var P=window.BZ_SHOWS_P?window.BZ_SHOWS_P.then(function(j){if(!j||!j.shows)throw new Error((j&&j.erro)||'sem shows');return j;}):api('bzd','shows');
    P.then(painelDe).catch(function(){});
  }
  function painelDe(j){
    (function(){
      var lim=iso(new Date(Date.now()+60*864e5));
      var itens=[];
      (j.shows||[]).forEach(function(s){
        if(!s.data||s.data<hojeShow||s.data>lim||s.status==='EXCLUIDO')return;
        var st=String(s.status||'').toUpperCase();if(!/^(CONFIRMADO|ON|NEGOCIANDO|RESERVADO|A CONFIRMAR|)$/.test(st))return;
        var f=[];
        var hi=String(s.inicio||'').trim(),hf=String(s.fim||'').trim();if(!hi&&!hf)f.push('horário');else if(!hi)f.push('início');else if(!hf)f.push('fim');
        if(!String(s.local||'').trim())f.push('endereço');
        if(/^(CONFIRMADO|ON)$/.test(st)&&!temEq(s.info))f.push('equipamentos');
        if(!st)f.push('status');
        if(f.length||s.form_novo)itens.push({s:s,f:f});
      });
      if(!itens.length){var v0=document.getElementById('bzPainel');if(v0)v0.remove();if(window.bzTopo)window.bzTopo();return;}
      itens.sort(function(a,b){return a.s.data.localeCompare(b.s.data);});
      var tot=itens.reduce(function(n,x){return n+x.f.length;},0);
      var box=document.createElement(HOME?'details':'section');box.id='bzPainel';box.className='bz-painel'+(HOME?' hmDet':'');
      var lin=function(x){var d=new Date(x.s.data+'T12:00:00');return '<div class="bz-plw"><a class="bz-pl" href="agenda.html?show='+encodeURIComponent(x.s.id)+'"><span class="bz-pl-dt"><b>'+String(d.getDate()).padStart(2,'0')+'</b><i>'+['dom','seg','ter','qua','qui','sex','sáb'][d.getDay()]+'</i></span><span class="bz-pl-tx"><b>'+esc(x.s.titulo||'Show')+'</b><span>'+x.f.map(function(k){return '<em>sem '+k+'</em>';}).join('')+(x.s.form_novo?'<em class="ok">respondeu ✓</em>':'')+'</span></span></a><button type="button" class="bz-pedir" data-id="'+esc(x.s.id)+'" aria-label="Pedir confirmação ao contratante">Pedir</button></div>';};
      var cab=tot+(tot===1?' pendência':' pendências')+' em '+itens.length+(itens.length===1?' show':' shows');
      if(HOME)box.innerHTML='<summary class="hmRow"><span class="hmRx"><span class="hmRt">O que falta alimentar</span><span class="hmRs">'+cab+' · próximos 60 dias</span></span></summary><div class="bz-pn-l">'+itens.map(lin).join('')+'</div>';
      else box.innerHTML='<div class="bz-pn-h"><b>O que falta alimentar</b><span>'+cab+' · próximos 60 dias</span></div>'+
        itens.slice(0,1).map(lin).join('')+
        (itens.length>1?'<details class="bz-pn-mais"><summary>'+(itens.length===2?'Ver o outro show':'Ver os outros '+(itens.length-1)+' shows')+' ›</summary>'+itens.slice(1).map(lin).join('')+'</details>':'');
      var velho=document.getElementById('bzPainel');if(velho&&velho.dataset.k===box.innerHTML)return;box.dataset.k=box.innerHTML;if(velho){if(HOME)box.open=velho.open;else{var ab=velho.querySelector('details[open]');if(ab){var dt=box.querySelector('.bz-pn-mais');if(dt)dt.open=true;}}box.classList.add('bz-sem-anim');velho.replaceWith(box);}else if(HOME){var L=window.bzPendL&&window.bzPendL();if(L){L.appendChild(box);var pd=document.getElementById('hmPend');if(pd)pd.hidden=false;}else inserir(box);}else inserir(box);var MAP={};(j.shows||[]).forEach(function(x){MAP[x.id]=x;});box.querySelectorAll('.bz-pedir').forEach(function(b){b.addEventListener('click',function(){var sh=MAP[b.dataset.id];if(sh)pedir(sh,b);});});
    })();
  }

  /* 4. Confirmação do contratante: link com formulário (horários, endereço, contato técnico e o que a casa tem) */
  var MESES=['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
  function pedir(sh,btn){
    var t0=btn&&btn.textContent;if(btn){btn.disabled=true;btn.textContent='Gerando link…';}
    return api('bzd','form_link',{id:sh.id}).then(function(j){
      var url=location.origin+location.pathname.replace(/[^\/]*$/,'')+'confirmar.html?s='+encodeURIComponent(sh.id)+'&t='+encodeURIComponent(j.t);
      var d=new Date(sh.data+'T12:00:00');
      var msg='Olá! Tudo bem? Para fecharmos a parte técnica do show do Benzadeus em '+d.getDate()+' de '+MESES[d.getMonth()]+' ('+(sh.titulo||'show')+'), neste link você vê o que ainda falta da sua parte e já pode responder por ali. Obrigado!\n'+url;
      if(navigator.share)return navigator.share({text:msg}).catch(function(){});
      window.open('https://wa.me/?text='+encodeURIComponent(msg),'_blank');
    }).catch(function(e){alert(e.message||'Não consegui gerar o link.');}).finally(function(){if(btn){btn.disabled=false;btn.textContent=t0;}});
  }
  function quando(iso){var d=new Date(iso);return isNaN(d)?'':String(d.getDate()).padStart(2,'0')+'/'+String(d.getMonth()+1).padStart(2,'0')+' às '+String(d.getHours()).padStart(2,'0')+'h'+String(d.getMinutes()).padStart(2,'0');}
  function cartaoShow(){
    var tela=document.getElementById('t-show');if(!tela||tela.classList.contains('hide'))return;
    var ed=tela.querySelector('[onclick^="editar(\'"]');if(!ed)return;
    var id=(ed.getAttribute('onclick').match(/editar\('([^']+)'/)||[])[1];if(!id)return;
    var velho=tela.querySelector('.bz-conf');if(velho&&velho.dataset.id===id)return;if(velho)velho.remove();
    var lista=(typeof SHOWS!=='undefined'&&SHOWS)||[];var sh=lista.find(function(x){return x.id===id;});if(!sh)return;
    var box=document.createElement('div');box.className='card bz-conf';box.dataset.id=id;
    var novo=sh.form_novo?'<div class="bz-conf-novo"><span>O contratante respondeu em '+esc(quando(sh.form_novo))+'. As respostas estão no mural deste show.</span><button type="button" class="btn" data-a="aplicar">Aplicar no show</button></div>':'';
    box.innerHTML='<div class="bz-conf-h"><b>Confirmação do contratante</b><span>O contratante ou o técnico da casa preenche horários, endereço, contato do técnico e o que a casa tem (palco, mesa, multicabo, bateria, luz).</span></div>'+novo+'<button type="button" class="btn sec" data-a="pedir">🔗 Enviar formulário ao contratante</button>';
    box.querySelector('[data-a=pedir]').addEventListener('click',function(){pedir(sh,this);});
    var ap=box.querySelector('[data-a=aplicar]');if(ap)ap.addEventListener('click',function(){if(typeof muReler==='function')muReler(id,this);});
    var tec=tela.querySelector('#shTec');if(tec){var ck=tec.querySelector('.shCk');tec.insertBefore(box,ck||null);return;}
    var acts=tela.querySelector('.acts');var ref=acts||tela.querySelector('.shTop');
    if(ref&&ref.parentNode)ref.parentNode.insertBefore(box,ref.nextSibling);else tela.insertBefore(box,tela.firstChild);
  }
  function vigiarShow(){
    var tela=document.getElementById('t-show');if(!tela)return;var ag=0;
    new MutationObserver(function(){if(ag)return;ag=1;requestAnimationFrame(function(){ag=0;try{cartaoShow();}catch(e){}});}).observe(tela,{childList:true,subtree:true,attributes:true,attributeFilter:['class']});
  }

  function iniciar(){
    if(pode('acoes',1))avisos();
    if(HOME&&ADM)painel();
    /* o cartão do show agora é desenhado pelo próprio agenda.html (confCard); aqui só se ele faltar */
    if(AGENDA&&pode('agenda',2)&&typeof confCard!=='function')vigiarShow();
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',iniciar);else iniciar();
})();
