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

  /* 1. Modo consulta: quem não alimenta agenda nem checklist abre direto na Agenda */
  if(HOME&&!ADM&&!pode('agenda',2)&&!pode('checklist',2)&&!/[?&]inicio=1/.test(location.search)&&!location.hash){
    location.replace('agenda.html');return;
  }

  var BASE='https://axbpgfktzmjtlntdhape.supabase.co/functions/v1/';
  function api(fn,acao,dados){return fetch(BASE+fn,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(Object.assign({acao:acao,codigo:COD},dados||{}))}).then(function(r){return r.json();}).then(function(j){if(j&&j.erro)throw new Error(j.erro);return j;});}
  function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
  function iso(d){return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
  var hoje=iso(new Date());var hojeShow=iso(new Date(Date.now()-5*36e5));/* até 5h conta como a noite anterior */
  function dias(a,b){return Math.round((new Date(b+'T12:00:00')-new Date(a+'T12:00:00'))/864e5);}
  function dm(s){var p=String(s||'').slice(0,10).split('-');return p.length===3?p[2]+'/'+p[1]:'';}
  function lugar(){
    if(HOME){var t=document.querySelector('#v-home .tiles');return t?{pai:t.parentNode,antes:t}:null;}
    if(AGENDA){var a=document.getElementById('t-agenda');return a?{pai:a.parentNode,antes:a}:null;}
    return null;
  }
  function inserir(el){var l=lugar();if(!l)return false;l.pai.insertBefore(el,l.antes);return true;}

  /* 2. Avisos de ações: prazo em até 2 dias (ou vencido) e ação parada há 7+ dias */
  function avisos(){
    api('bzd-acoes','acoes_listar').then(function(j){
      var eu=j.eu||{};var evo=j.evolucoes||[];
      var ult={};evo.forEach(function(e){var d=String(e.criado_em||'').slice(0,10);if(d&&(!ult[e.acao_id]||d>ult[e.acao_id]))ult[e.acao_id]=d;});
      var lst=[];
      (j.acoes||[]).forEach(function(a){
        if(String(a.responsavel_id)!==String(eu.id)||a.status==='Concluído')return;
        var pz=String(a.prazo||'').slice(0,10),motivo=null,peso=9;
        if(/^\d{4}-\d{2}-\d{2}$/.test(pz)){var dd=dias(hoje,pz);if(dd<0){motivo='prazo venceu em '+dm(pz);peso=0;}else if(dd===0){motivo='prazo é hoje';peso=1;}else if(dd<=2){motivo='prazo '+(dd===1?'amanhã':'em '+dd+' dias');peso=2;}}
        if(!motivo){var u=ult[a.id]||String(a.atualizado_em||'').slice(0,10);if(u){var pd=dias(u,hoje);if(pd>=7){motivo='parada há '+pd+' dias';peso=3;}}}
        if(motivo)lst.push({t:a.acao||a.tema||'Ação',m:motivo,p:peso});
      });
      if(!lst.length)return;
      lst.sort(function(x,y){return x.p-y.p;});
      var box=document.createElement('a');box.id='bzAvisos';box.href='acoes.html';box.className='bz-aviso';
      box.innerHTML='<span class="bz-av-ic" aria-hidden="true">'+lst.length+'</span><span class="bz-av-tx"><b>'+(lst.length===1?'1 ação sua precisa de atenção':lst.length+' ações suas precisam de atenção')+'</b>'+
        lst.slice(0,2).map(function(x){return '<span><em>'+esc(x.m)+'</em> · '+esc(x.t)+'</span>';}).join('')+(lst.length>2?'<span>e mais '+(lst.length-2)+'</span>':'')+'</span><span class="bz-av-ar" aria-hidden="true">›</span>';
      inserir(box);
    }).catch(function(){});
  }

  /* 3. Painel do produtor (só admin, no topo do Início): o que falta alimentar nos próximos shows */
  function temEq(info){info=String(info||'');return /^[^\n:]+:[ \t]*(SIM|N[ÃA]O)[ \t]*$/mi.test(info)||/^[ \t]*Mesa de som[ \t]*:[ \t]*\S/mi.test(info);}
  function painel(){
    api('bzd','shows',{todos:true}).then(function(j){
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
        if(f.length)itens.push({s:s,f:f});
      });
      if(!itens.length)return;
      itens.sort(function(a,b){return a.s.data.localeCompare(b.s.data);});
      var tot=itens.reduce(function(n,x){return n+x.f.length;},0);
      var box=document.createElement('section');box.id='bzPainel';box.className='bz-painel';
      var lin=function(x){var d=new Date(x.s.data+'T12:00:00');return '<a class="bz-pl" href="agenda.html?show='+encodeURIComponent(x.s.id)+'"><span class="bz-pl-dt"><b>'+String(d.getDate()).padStart(2,'0')+'</b><i>'+['dom','seg','ter','qua','qui','sex','sáb'][d.getDay()]+'</i></span><span class="bz-pl-tx"><b>'+esc(x.s.titulo||'Show')+'</b><span>'+x.f.map(function(k){return '<em>sem '+k+'</em>';}).join('')+'</span></span><span class="bz-av-ar" aria-hidden="true">›</span></a>';};
      box.innerHTML='<div class="bz-pn-h"><b>O que falta alimentar</b><span>'+tot+(tot===1?' pendência':' pendências')+' em '+itens.length+(itens.length===1?' show':' shows')+' · próximos 60 dias</span></div>'+
        itens.slice(0,3).map(lin).join('')+
        (itens.length>3?'<details class="bz-pn-mais"><summary>Ver mais '+(itens.length-3)+'</summary>'+itens.slice(3).map(lin).join('')+'</details>':'');
      inserir(box);
    }).catch(function(){});
  }

  function iniciar(){
    if(pode('acoes',1))avisos();
    if(HOME&&ADM)painel();
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',iniciar);else iniciar();
})();
