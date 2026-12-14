/* BZD — Início: próximo show no topo (com contagem e checklist), "Com você" e "Próximos shows". Não muda quem vê o quê. */
(function(){
  if(!document.getElementById('v-home'))return;
  var PDEF={agenda:2,lancar:1,mural:2,contatos:1,checklist:2,rider:1,acoes:1,mais:0,equipe:0};
  var ST={papel:'',perm:null,tem:false};
  try{var eu=JSON.parse(localStorage.getItem('bzd_eu')||'null');if(eu){ST.papel=eu.papel||'';ST.tem=true;}}catch(e){}
  try{var pm=JSON.parse(localStorage.getItem('bzd_perm')||'null');if(pm){ST.perm=pm;ST.tem=true;}}catch(e){}
  function pode(k,n){n=n||1;if(!ST.tem)return k!=='mais'&&k!=='equipe'&&(PDEF[k]||0)>=n;if(ST.papel==='admin')return true;var p=ST.perm||{};var v=(p[k]!=null?p[k]:PDEF[k])||0;return v>=n;}
  function temMais(){return ST.papel==='admin'||['mais','equipe','checklist','rider','acoes','contatos'].some(function(k){return pode(k);});}
  function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
  function menu(){
    var nav=document.getElementById('appNav');if(!nav)return;
    ['agenda','lancar','contatos','acoes'].forEach(function(k){var a=nav.querySelector('a[data-k="'+k+'"]');if(a)a.style.display=pode(k)?'':'none';});
    var m=document.getElementById('navMais2');if(m)m.style.display=temMais()?'':'none';
  }
  var ultimo=null;
  function hora(x){var m=String(x||'').trim().match(/^(\d{1,2})(?:[:hH](\d{2})?)?/);return m?(+m[1])+'h'+(m[2]&&m[2]!=='00'?m[2]:''):'';}
  var SEM=['dom','seg','ter','qua','qui','sex','sáb'];
  /* Próximos shows: um cartão só, uma linha por show (o status só aparece quando não está confirmado) */
  function lista(j){
    if(j)ultimo=j;j=ultimo;if(j&&j.ck)TOPO.ck=j.ck;topo();
    var box=document.getElementById('hmMais');if(!box)return;
    var h='';
    if(pode('agenda')){
      var r='';
      if(j&&j.shows){
        var hoje=new Date(Date.now()-3*36e5).toISOString().slice(0,10);
        var pid=proxId();
        var l=j.shows.filter(function(s){return s.data>=hoje&&String(s.id)!==pid&&s.status!=='EXCLUIDO';})
          .sort(function(a,b){return (a.data+(a.inicio||'')).localeCompare(b.data+(b.inicio||''));}).slice(0,3);
        l.forEach(function(s){
          var d=new Date(s.data+'T12:00:00');var st=String(s.status||'').toUpperCase();
          var sub=[hora(s.inicio),/^(CONFIRMADO|ON|REALIZADO)$/.test(st)?'':(st?st.toLowerCase():'a confirmar')].filter(Boolean).join(' · ');
          r+='<a class="hmRow hmSh" href="agenda.html?show='+encodeURIComponent(s.id)+'"><span class="bz-pl-dt"><b>'+String(d.getDate()).padStart(2,'0')+'</b><i>'+SEM[d.getDay()]+'</i></span><span class="hmRx"><span class="hmRt">'+esc(s.titulo||'Show')+'</span>'+(sub?'<span class="hmRs">'+esc(sub)+'</span>':'')+'</span></a>';
        });
      }
      h='<div class="hmSec">Próximos shows</div><div class="hmList">'+r+'<a class="hmRow hmAg" href="agenda.html">Ver a agenda inteira</a></div>';
    }
    if(box.dataset.h!==h){box.dataset.h=h;box.innerHTML=h;}
  }
  /* Topo do Início: o próximo show, com a contagem e o checklist dele colados embaixo.
     Logo depois, "Com você": Ações e (para quem produz) o que falta alimentar, numa lista só. */
  var ET=['ida-origem','ida-destino','volta-origem','volta-destino'],ETL={'ida-origem':'Ida · Origem','ida-destino':'Ida · Destino','volta-origem':'Volta · Origem','volta-destino':'Volta · Destino'};
  function ckSit(ck,id){if(!ck||!ck.total||!id)return null;var o=(ck.por||{})[id]||{};for(var i=0;i<ET.length;i++){var d=Math.min(o[ET[i]]||0,ck.total);if(d<ck.total)return{et:ET[i],lbl:ETL[ET[i]],done:d,total:ck.total,falta:ck.total-d};}return{fim:true,total:ck.total};}
  window.bzCkSit=ckSit;
  var TOPO={ck:null,ac:null,av:null};
  try{TOPO.ac=JSON.parse(localStorage.getItem('bzd_ini_acoes')||'null');}catch(e){}
  function proxId(){var px=document.getElementById('proxShow');return px&&px.href&&px.style.display!=='none'?decodeURIComponent((px.href.match(/show=([^&#]+)/)||[])[1]||''):'';}
  function pendL(){
    var t=document.querySelector('#v-home .tiles');if(!t)return null;
    var box=document.getElementById('hmPend');
    if(!box){box=document.createElement('div');box.id='hmPend';box.className='hmBox';box.innerHTML='<div class="hmSec">Com você</div><div class="hmList" id="hmPendL"></div>';}
    if(box.parentNode!==t||box.nextElementSibling)t.appendChild(box);
    return document.getElementById('hmPendL');
  }
  window.bzPendL=pendL;
  function linha(id,href,tit,sub,ck){
    var el=document.getElementById(id);
    if(!el){el=document.createElement('a');el.id=id;el.className='hmRow';}
    el.href=href;if(ck!=null)el.dataset.ck=ck;else delete el.dataset.ck;
    var h='<span class="hmRx"><span class="hmRt">'+tit+'</span><span class="hmRs">'+sub+'</span></span>';
    if(el.dataset.h!==h){el.dataset.h=h;el.innerHTML=h;}
    return el;
  }
  function topo(){
    var t=document.querySelector('#v-home .tiles');if(!t)return;
    var old=document.getElementById('hmDuo');if(old)old.remove();
    var pid=proxId(),vC=pode('checklist'),vA=pode('acoes');
    /* checklist do próximo show, colado no cartão dele */
    var ck=document.getElementById('hmCk');
    if(vC&&pid){
      var sit=ckSit(TOPO.ck,pid),sub;
      if(!sit)sub='Conferir o equipamento deste show';
      else if(sit.fim)sub='Tudo conferido ✓';
      else if(sit.done===0&&sit.et==='ida-origem')sub='Ainda não começou · '+sit.total+' itens';
      else sub='Faltam <b>'+sit.falta+'</b> de '+sit.total+' · '+esc(sit.lbl);
      if(!ck){ck=document.createElement('a');ck.id='hmCk';ck.className='hmCk';ck.href='#checklist';}
      ck.dataset.ck=pid;ck.classList.toggle('ok',!!(sit&&sit.fim));
      var hc='<span class="hmCkT">Checklist</span><span class="hmCkS">'+sub+'</span>';
      if(ck.dataset.h!==hc){ck.dataset.h=hc;ck.innerHTML=hc;}
      var px=document.getElementById('proxShow'),cd=document.getElementById('bzCd');var dep=(cd&&cd.previousElementSibling===px)?cd:px;
      if(dep&&dep.parentNode===t&&dep.nextElementSibling!==ck)t.insertBefore(ck,dep.nextSibling);
    }else if(ck)ck.remove();
    /* Com você */
    var L=pendL();if(!L)return;
    var ac=document.getElementById('hmAcRow');
    if(vA){
      var a=TOPO.ac,av=TOPO.av,s;
      if(av&&av.length)s='<em>'+esc(av[0].m)+'</em> · '+esc(av[0].t)+(av.length>1?' · e mais '+(av.length-1):'');
      else if(!a)s='Ver e registrar';
      else if(!a.abertas)s='Nenhuma em aberto';
      else if(a.minhas)s='<b>'+a.minhas+'</b> com você · '+a.abertas+' em aberto';
      else s=a.abertas+' em aberto, nenhuma com você';
      ac=linha('hmAcRow','acoes.html','Ações',s);
      ac.classList.toggle('at',!!(av&&av.length));
      if(L.firstChild!==ac)L.insertBefore(ac,L.firstChild);
    }else if(ac)ac.remove();
    var cr=document.getElementById('hmCkRow');
    if(vC&&!pid){cr=linha('hmCkRow','#checklist','Checklist','Conferir o equipamento','');if(cr.parentNode!==L)L.appendChild(cr);}
    else if(cr)cr.remove();
    document.getElementById('hmPend').hidden=!L.children.length;
  }
  window.bzTopo=function(){topo();};
  document.addEventListener('click',function(e){
    var c=e.target.closest&&e.target.closest('#hmCk[data-ck],#hmCkRow[data-ck]');
    if(c&&typeof window.go==='function'){e.preventDefault();var id=c.dataset.ck;if(id&&typeof window.setShow==='function'){try{window.setShow(id);}catch(x){}}window.go('checklist');return;}
    var a=e.target.closest&&e.target.closest('#hmMais [data-go]');if(!a)return;if(typeof window.go==='function'){e.preventDefault();window.go(a.dataset.go);}
  });
  function acoesDe(j){if(!j||!j.acoes)return;var eu=j.eu||{};var ab=j.acoes.filter(function(x){return x.status!=='Concluído';});TOPO.ac={abertas:ab.length,minhas:ab.filter(function(x){return String(x.responsavel_id)===String(eu.id);}).length};try{localStorage.setItem('bzd_ini_acoes',JSON.stringify(TOPO.ac));}catch(e){}topo();}
  window.addEventListener('bz-acoes',function(e){acoesDe(e.detail);});
  window.addEventListener('bz-avisos',function(e){TOPO.av=e.detail||[];topo();});if(window.BZ_AVISOS){TOPO.av=window.BZ_AVISOS;}
  if(window.BZ_ACOES_P)window.BZ_ACOES_P.then(acoesDe,function(){});
  window.addEventListener('bz-login',function(e){var j=e.detail||{};ST.papel=j.papel||ST.papel;if(j.perm)ST.perm=j.perm;ST.tem=true;menu();lista();});
  menu();
  (function(){var px=document.getElementById('proxShow');if(px&&window.MutationObserver)new MutationObserver(function(){topo();}).observe(px,{attributes:true,attributeFilter:['href','style']});var t=document.querySelector('#v-home .tiles');if(t&&window.MutationObserver)new MutationObserver(function(){var ck=document.getElementById('hmCk'),cd=document.getElementById('bzCd');if(ck&&cd&&cd.previousElementSibling===px&&cd.nextElementSibling!==ck)topo();}).observe(t,{childList:true});})();
  try{var c=JSON.parse(localStorage.getItem('bzd_ini_shows')||'null');if(c&&c.shows)lista(c);}catch(e){}
  if(!ultimo)lista(null);
  if(window.BZ_SHOWS_P)window.BZ_SHOWS_P.then(function(j){if(j&&j.shows)setTimeout(function(){lista(j);},50);}).catch(function(){});
})();
