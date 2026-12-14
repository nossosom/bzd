/* BZD — Início mais limpo: menu igual ao da Agenda e "Próximos shows". Não muda quem vê o quê. */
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
  function lista(j){
    if(j)ultimo=j;j=ultimo;if(j&&j.ck)DUO.ck=j.ck;duo();
    var box=document.getElementById('hmMais');if(!box)return;
    var h='';
    if(pode('agenda')&&j&&j.shows){
      var hoje=new Date(Date.now()-3*36e5).toISOString().slice(0,10);
      var px=document.getElementById('proxShow');var pid=px&&px.href?(px.href.match(/show=([^&]+)/)||[])[1]:'';
      var l=j.shows.filter(function(s){return s.data>=hoje&&String(s.id)!==decodeURIComponent(pid||'');})
        .sort(function(a,b){return (a.data+(a.inicio||'')).localeCompare(b.data+(b.inicio||''));}).slice(0,3);
      if(l.length){
        h+='<div class="hmSec">Próximos shows</div>';
        l.forEach(function(s){
          var d=new Date(s.data+'T12:00:00');var dia=d.toLocaleDateString('pt-BR',{weekday:'short',day:'2-digit',month:'2-digit'}).replace('.','');
          h+='<a class="hmLin hmSh" href="agenda.html?show='+encodeURIComponent(s.id)+'"><span class="hmD">'+esc(dia)+(s.inicio?' · '+esc(hora(s.inicio)):'')+'</span><span class="hmT">'+esc(s.titulo||'')+'</span><span class="hmS">'+esc(s.status||'A CONFIRMAR')+'</span></a>';
        });
      }
    }
    if(pode('agenda'))h+='<a class="btn hmAg" href="agenda.html">Ver a agenda inteira</a>';
    if(box.dataset.h!==h){box.dataset.h=h;box.innerHTML=h;}
  }
  /* Atalhos grandes logo abaixo do Próximo show: Checklist (com quantos itens faltam) e Ações (abertas e suas) */
  var ET=['ida-origem','ida-destino','volta-origem','volta-destino'],ETL={'ida-origem':'Ida · Origem','ida-destino':'Ida · Destino','volta-origem':'Volta · Origem','volta-destino':'Volta · Destino'};
  function ckSit(ck,id){if(!ck||!ck.total||!id)return null;var o=(ck.por||{})[id]||{};for(var i=0;i<ET.length;i++){var d=Math.min(o[ET[i]]||0,ck.total);if(d<ck.total)return{et:ET[i],lbl:ETL[ET[i]],done:d,total:ck.total,falta:ck.total-d};}return{fim:true,total:ck.total};}
  window.bzCkSit=ckSit;
  var DUO={ck:null,ac:null};
  try{DUO.ac=JSON.parse(localStorage.getItem('bzd_ini_acoes')||'null');}catch(e){}
  function proxId(){var px=document.getElementById('proxShow');return px&&px.href&&px.style.display!=='none'?decodeURIComponent((px.href.match(/show=([^&#]+)/)||[])[1]||''):'';}
  function duo(){
    var t=document.querySelector('#v-home .tiles');if(!t)return;
    var el=document.getElementById('hmDuo');
    var vC=pode('checklist'),vA=pode('acoes');
    if(!vC&&!vA){if(el)el.remove();return;}
    if(!el){el=document.createElement('div');el.id='hmDuo';el.className='hmDuo';}
    var px=document.getElementById('proxShow'),cd=document.getElementById('bzCd');var dep=(cd&&cd.previousElementSibling===px)?cd:px;
    if(dep&&dep.parentNode===t){if(dep.nextSibling!==el)t.insertBefore(el,dep.nextSibling);}else if(el.parentNode!==t)t.insertBefore(el,t.firstChild);
    var h='';
    if(vC){var pid=proxId(),sit=ckSit(DUO.ck,pid),sub;
      if(!pid)sub='Conferir o equipamento';else if(!sit)sub='Próximo show';else if(sit.fim)sub='Próximo show: tudo conferido';else if(sit.done===0&&sit.et==='ida-origem')sub='Próximo show: ainda não começou<br>'+sit.total+' itens';else sub='Próximo show: faltam <b>'+sit.falta+'</b> de '+sit.total+'<br>'+esc(sit.lbl);
      h+='<a class="hmBig'+(sit&&sit.fim?' ok':'')+'" href="#checklist" data-ck="'+esc(pid)+'"><span class="hmBt">Checklist</span><span class="hmBs">'+sub+'</span></a>';}
    if(vA){var a=DUO.ac,sa;
      if(!a)sa='Ver e registrar';else if(!a.abertas)sa='Nenhuma em aberto';else sa='<b>'+a.abertas+'</b> em aberto'+(a.minhas?'<br><b>'+a.minhas+'</b> com você':'');
      h+='<a class="hmBig" href="acoes.html"><span class="hmBt">Ações</span><span class="hmBs">'+sa+'</span></a>';}
    if(el.dataset.h!==h){el.dataset.h=h;el.innerHTML=h;}
    el.classList.toggle('um',!(vC&&vA));
  }
  document.addEventListener('click',function(e){
    var c=e.target.closest&&e.target.closest('#hmDuo [data-ck]');
    if(c&&typeof window.go==='function'){e.preventDefault();var id=c.dataset.ck;if(id&&typeof window.setShow==='function'){try{window.setShow(id);}catch(x){}}window.go('checklist');return;}
    var a=e.target.closest&&e.target.closest('#hmMais [data-go]');if(!a)return;if(typeof window.go==='function'){e.preventDefault();window.go(a.dataset.go);}
  });
  function acoesDe(j){if(!j||!j.acoes)return;var eu=j.eu||{};var ab=j.acoes.filter(function(x){return x.status!=='Concluído';});DUO.ac={abertas:ab.length,minhas:ab.filter(function(x){return String(x.responsavel_id)===String(eu.id);}).length};try{localStorage.setItem('bzd_ini_acoes',JSON.stringify(DUO.ac));}catch(e){}duo();}
  window.addEventListener('bz-acoes',function(e){acoesDe(e.detail);});
  if(window.BZ_ACOES_P)window.BZ_ACOES_P.then(acoesDe,function(){});
  window.addEventListener('bz-login',function(e){var j=e.detail||{};ST.papel=j.papel||ST.papel;if(j.perm)ST.perm=j.perm;ST.tem=true;menu();lista();});
  menu();
  (function(){var px=document.getElementById('proxShow');if(px&&window.MutationObserver)new MutationObserver(function(){duo();}).observe(px,{attributes:true,attributeFilter:['href','style']});var t=document.querySelector('#v-home .tiles');if(t&&window.MutationObserver)new MutationObserver(function(){var el=document.getElementById('hmDuo'),cd=document.getElementById('bzCd');if(el&&cd&&cd.previousElementSibling===px&&cd.nextSibling!==el)duo();}).observe(t,{childList:true});})();
  try{var c=JSON.parse(localStorage.getItem('bzd_ini_shows')||'null');if(c&&c.shows)lista(c);}catch(e){}
  if(!ultimo)lista(null);
  if(window.BZ_SHOWS_P)window.BZ_SHOWS_P.then(function(j){if(j&&j.shows)setTimeout(function(){lista(j);},50);}).catch(function(){});
})();
