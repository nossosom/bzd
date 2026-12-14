/* BZD — Início mais limpo: menu igual ao da Agenda e "Próximos shows". Não muda quem vê o quê. */
(function(){
  if(!document.getElementById('v-home'))return;
  var PDEF={agenda:2,lancar:1,mural:2,contatos:1,checklist:2,rider:1,acoes:1,mais:0,equipe:0};
  var ST={papel:'',perm:null,tem:false};
  try{var eu=JSON.parse(localStorage.getItem('bzd_eu')||'null');if(eu){ST.papel=eu.papel||'';ST.tem=true;}}catch(e){}
  try{var pm=JSON.parse(localStorage.getItem('bzd_perm')||'null');if(pm){ST.perm=pm;ST.tem=true;}}catch(e){}
  function pode(k,n){n=n||1;if(!ST.tem)return k!=='mais'&&k!=='equipe'&&(PDEF[k]||0)>=n;if(ST.papel==='admin')return true;var p=ST.perm||{};var v=(p[k]!=null?p[k]:PDEF[k])||0;return v>=n;}
  function temMais(){return ST.papel==='admin'||['mais','equipe','checklist','rider','acoes'].some(function(k){return pode(k);});}
  function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
  function menu(){
    var nav=document.getElementById('appNav');if(!nav)return;
    ['agenda','lancar','contatos'].forEach(function(k){var a=nav.querySelector('a[data-k="'+k+'"]');if(a)a.style.display=pode(k)?'':'none';});
    var m=document.getElementById('navMais2');if(m)m.style.display=temMais()?'':'none';
  }
  var ultimo=null;
  function hora(x){var m=String(x||'').trim().match(/^(\d{1,2})(?:[:hH](\d{2})?)?/);return m?(+m[1])+'h'+(m[2]&&m[2]!=='00'?m[2]:''):'';}
  function lista(j){
    if(j)ultimo=j;j=ultimo;
    var box=document.getElementById('hmMais');if(!box)return;
    var h='';
    if(pode('checklist'))h+='<a class="hmLin" href="#checklist" data-go="checklist"><span class="hmT">Checklist</span><span class="hmS">Conferir o equipamento na ida e na volta</span></a>';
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
  document.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('#hmMais [data-go]');if(!a)return;if(typeof window.go==='function'){e.preventDefault();window.go(a.dataset.go);}});
  window.addEventListener('bz-login',function(e){var j=e.detail||{};ST.papel=j.papel||ST.papel;if(j.perm)ST.perm=j.perm;ST.tem=true;menu();lista();});
  menu();
  try{var c=JSON.parse(localStorage.getItem('bzd_ini_shows')||'null');if(c&&c.shows)lista(c);}catch(e){}
  if(!ultimo)lista(null);
  if(window.BZ_SHOWS_P)window.BZ_SHOWS_P.then(function(j){if(j&&j.shows)setTimeout(function(){lista(j);},50);}).catch(function(){});
})();
