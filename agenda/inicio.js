/* BZD — Início: bilhete do próximo show no topo (com o canhoto da contagem), "Com você" (lista com o número do que falta: checklist, Ações, Mídia, o que falta alimentar, quem nunca abriu, IA) e a agenda curta. Não muda quem vê o quê. */
(function(){
  if(!document.getElementById('v-home'))return;
  var PDEF=BZD.PDEF;
  var ST={papel:'',perm:null,tem:false};
  try{var eu=JSON.parse(localStorage.getItem('bzd_eu')||'null');if(eu){ST.papel=eu.papel||'';ST.tem=true;}}catch(e){}
  try{var pm=JSON.parse(localStorage.getItem('bzd_perm')||'null');if(pm){ST.perm=pm;ST.tem=true;}}catch(e){}
  function pode(k,n){n=n||1;if(!ST.tem)return k!=='mais'&&k!=='equipe'&&(PDEF[k]||0)>=n;return BZD.pode(k,n,{papel:ST.papel,perm:ST.perm});}
  function temMais(){return ST.papel==='admin'||['mais','equipe','checklist','rider','acoes','contatos','midia'].some(function(k){return pode(k);});}
  function esc(s){return BZD.esc(s)}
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
      var r='',pid=proxId();
      if(j&&j.shows){
        var hoje=new Date(Date.now()-3*36e5).toISOString().slice(0,10);
        var l=j.shows.filter(function(s){return s.data>=hoje&&String(s.id)!==pid&&s.status!=='EXCLUIDO';})
          .sort(function(a,b){return (a.data+(a.inicio||'')).localeCompare(b.data+(b.inicio||''));}).slice(0,3);
        l.forEach(function(s){
          var d=new Date(s.data+'T12:00:00');var st=String(s.status||'').toUpperCase();
          var sub=[hora(s.inicio),/^(CONFIRMADO|ON|REALIZADO)$/.test(st)?'':(st?st.toLowerCase():'a confirmar')].filter(Boolean).join(' · ');
          r+='<a class="hmRow hmSh" href="agenda.html?show='+encodeURIComponent(s.id)+'"><span class="sr">'+BZD.dataLer(s.data)+', </span><span class="bz-pl-dt" aria-hidden="true"><b>'+String(d.getDate()).padStart(2,'0')+'</b><i>'+SEM[d.getDay()]+'</i></span><span class="hmRx"><span class="hmRt">'+esc(s.titulo||'Show')+'</span>'+(sub?'<span class="hmRs">'+esc(sub)+'</span>':'')+BZD_CAT.basicosHtml(s.equip,esc)+'</span></a>';
        });
      }
      var pc=(document.getElementById('proxShow')||{dataset:{}}).dataset.cid,pcN=pc&&pid?String(pc).split('/')[0].trim():'';
      h='<div class="hmSec">'+(pcN?'Depois de '+esc(pcN):'Próximos shows')+'</div><div class="hmList">'+r+'<a class="hmRow hmAg" href="agenda.html">Ver a agenda inteira</a></div>';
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
  function proxId(){var px=document.getElementById('proxShow');return px&&px.href&&!px.hidden&&px.style.display!=='none'?decodeURIComponent((px.href.match(/show=([^&#]+)/)||[])[1]||''):'';}
  function pendL(){
    var t=document.querySelector('#v-home .tiles');if(!t)return null;
    var box=document.getElementById('hmPend');
    if(!box){box=document.createElement('div');box.id='hmPend';box.className='hmBox';box.innerHTML='<div class="hmSec">Com você</div><div class="hmList" id="hmPendL"></div>';}
    /* bilhete (29/12): a lista vem logo abaixo do próximo show e antes da agenda curta */
    var hm=document.getElementById('hmMais'),pai=hm?hm.parentNode:t;
    if(hm){if(hm.previousElementSibling!==box)pai.insertBefore(box,hm);}else if(box.parentNode!==t||box.nextElementSibling)t.appendChild(box);
    return document.getElementById('hmPendL');
  }
  window.bzPendL=pendL;
  /* cada linha começa com um número grande (o quanto falta); n vazio = traço */
  function linha(id,href,tit,sub,ck,n,cor){
    var el=document.getElementById(id);
    if(!el){el=document.createElement('a');el.id=id;el.className='hmRow';}
    el.href=href;if(ck!=null)el.dataset.ck=ck;else delete el.dataset.ck;
    var h='<span class="hmN'+(cor?' '+cor:'')+'" aria-hidden="true">'+(n==null||n===''?'–':n)+'</span><span class="hmRx"><span class="hmRt">'+tit+'</span><span class="hmRs">'+sub+'</span></span>';
    if(el.dataset.h!==h){el.dataset.h=h;el.innerHTML=h;}
    return el;
  }
  function topo(){
    var t=document.querySelector('#v-home .tiles');if(!t)return;
    var old=document.getElementById('hmDuo');if(old)old.remove();
    var pid=proxId(),vC=pode('checklist'),vA=pode('acoes');
    var ck0=document.getElementById('hmCk');if(ck0)ck0.remove();
    /* Com você */
    var L=pendL();if(!L)return;
    var ac=document.getElementById('hmAcRow');
    if(vA){
      var a=TOPO.ac,av=TOPO.av,s,at,an,acor='';
      var atr=(a&&a.atr)||0;
      if(atr){an=atr;acor='er';at=(atr===1?'ação atrasada':'ações atrasadas')+(a.atrD?' desde '+esc(a.atrD):'');s=a.atrT?esc(a.atrT)+(atr>1?' · e mais '+(atr-1):''):'Toque para ver';}
      else if(av&&av.length){an=av.length;acor='at';at=av.length===1?'ação para olhar':'ações para olhar';s='<em>'+esc(av[0].m)+'</em> · '+esc(av[0].t);}
      else if(!a){at='Ações';s='Ver e registrar';}
      else if(!a.abertas){an=0;at='ações em aberto';s='Tudo em dia';}
      else if(a.minhas){an=a.minhas;at=a.minhas===1?'ação com você':'ações com você';s=a.abertas+' em aberto na equipe';}
      else{an=a.abertas;acor='mu';at=a.abertas===1?'ação em aberto':'ações em aberto';s='Nenhuma com você';}
      ac=linha('hmAcRow',atr?'acoes.html#atrasadas':'acoes.html',at,s,null,an,acor);
      ac.classList.toggle('at',!!(atr||(av&&av.length)));
    }else if(ac)ac.remove();
    /* checklist do próximo show: primeira linha de "Com você" */
    var cr=document.getElementById('hmCkRow');
    /* checklist é usado só em voos: a linha só aparece quando o próximo show tem voo */
    if(vC&&pid&&window.bzTemVoo&&bzTemVoo(pid)){
      var sit=ckSit(TOPO.ck,pid),sub;
      if(!pid)sub='Conferir o equipamento';
      else if(!sit||!window.bzCkHtml)sub='Conferir o equipamento deste show';
      else sub=window.bzCkHtml(sit);
      cr=linha('hmCkRow','#checklist',sit&&sit.fim?'checklist conferido':'itens do checklist',sub,pid,sit?(sit.fim?'✓':sit.falta):'',sit&&sit.fim?'ok':'');
      cr.classList.add('ckRow');
      cr.classList.toggle('ok',!!(sit&&sit.fim));
    }else if(cr)cr.remove();
    /* Mídia social: aparece para quem tem a área quando há post para hoje ou para aprovar (ou antes de abrir a primeira vez) */
    var md=document.getElementById('hmMdRow'),vM=pode('midia'),mi=null;
    try{mi=JSON.parse(localStorage.getItem('bzd_ini_midia')||'null');}catch(e){}
    var mHj=mi&&mi.em===hojeI()?mi.hoje:0,mAp=mi?mi.aprovar:0,mN=(ST.papel==='admin'||pode('midia',2))?2:1;
    /* videomaker: a Mídia é o trabalho dele, então a linha fica sempre e vem primeiro */
    var VID=perfilEu()==='videomaker';
    if(vM&&(VID||!mi||(mN>=2&&mHj)||(mN<2&&mAp))){
      var ms=VID&&mi&&!mHj&&!mAp?'Nenhum post para hoje · ver o calendário':!mi?'Novo: posts dos shows e números das redes':mN>=2?'<b>'+mHj+'</b> '+(mHj===1?'post para hoje':'posts para hoje')+(mAp?' · '+mAp+' esperando aprovação':''):'<b>'+mAp+'</b> '+(mAp===1?'post para você aprovar':'posts para você aprovar');
      var mn=!mi?'':mN>=2?mHj:mAp;
      md=linha('hmMdRow','midia.html#cal','Mídia social',ms,null,mn,mn?'az':'');
    }else{if(md)md.remove();md=null;}
    var nv=nuncaLinha(),ia=iaLinha();
    /* ordem: Checklist, Ações, Mídia (videomaker: Mídia primeiro), o que falta alimentar e quem nunca abriu; a IA fecha a lista */
    (VID?[md,vC?cr:null,vA?ac:null]:[vC?cr:null,vA?ac:null,md]).filter(Boolean).forEach(function(el,i){if(L.children[i]!==el)L.insertBefore(el,L.children[i]||null);});
    if(nv){var pn=document.getElementById('bzPainel'),antes=pn&&pn.parentNode===L?pn.nextSibling:(ia&&ia.parentNode===L?ia:null);if(nv.nextSibling!==antes||nv.parentNode!==L)L.insertBefore(nv,antes);}
    if(ia&&L.lastElementChild!==ia)L.appendChild(ia);
    document.getElementById('hmPend').hidden=!L.children.length;
  }
  /* IA: um lugar só para colar, importar, escrever ou falar; última linha de "Com você" */
  function iaLinha(){
    var el=document.getElementById('hmIA');
    if(!pode('lancar')){if(el)el.remove();return null;}
    return linha('hmIA','agenda.html#ia','Cole, mande ou fale','Texto, PDF ou foto: a IA preenche o show',null,'IA','ds');
  }
  /* só o admin: quantas pessoas da equipe nunca abriram o app (Mais > Equipe e acessos tem o convite) */
  var NV=null;try{NV=JSON.parse(localStorage.getItem('bzd_ini_eq')||'null');}catch(e){}
  function nuncaLinha(){
    var el=document.getElementById('hmNvRow');
    if(ST.papel!=='admin'||!NV||!NV.n){if(el)el.remove();return null;}
    var nm=NV.nomes||[],sub=nm.slice(0,3).join(', ')+(NV.n>3?' e mais '+(NV.n-3):'');
    return linha('hmNvRow','agenda.html#equipe',NV.n===1?'pessoa nunca abriu o app':'pessoas nunca abriram o app',esc(sub),null,NV.n,'az');
  }
  function equipeDe(){
    if(ST.papel!=='admin'||!BZD.cod())return;
    BZD.chamar('bzd','equipe',{}).then(function(j){
      var l=(j.equipe||[]).filter(function(p){return p.ativo!==false&&p.papel!=='admin'&&!/^sync\b/i.test(p.nome||'');});
      var nunca=l.filter(function(p){return !p.visto_em;});
      NV={n:nunca.length,tot:l.length,nomes:nunca.map(function(p){return String(p.nome||'').split(' ')[0];})};
      try{localStorage.setItem('bzd_ini_eq',JSON.stringify(NV));}catch(e){}
      topo();
    }).catch(function(){});
  }
  function perfilEu(){try{return (JSON.parse(localStorage.getItem('bzd_eu')||'null')||{}).perfil||'';}catch(e){return '';}}
  window.bzTopo=function(){topo();};
  document.addEventListener('click',function(e){
    var c=e.target.closest&&e.target.closest('#hmCk[data-ck],#hmCkRow[data-ck]');
    if(c&&typeof window.go==='function'){e.preventDefault();var id=c.dataset.ck;if(id&&typeof window.setShow==='function'){try{window.setShow(id);}catch(x){}}window.go('checklist');return;}
    var a=e.target.closest&&e.target.closest('#hmMais [data-go]');if(!a)return;if(typeof window.go==='function'){e.preventDefault();window.go(a.dataset.go);}
  });
  function acoesDe(j){if(!j||!j.acoes)return;var eu=j.eu||{};var ab=j.acoes.filter(function(x){return x.status!=='Concluído';});var hj=hojeI(),mi=ab.filter(function(x){return String(x.responsavel_id)===String(eu.id);});var at=mi.filter(function(x){return x.prazo_data&&String(x.prazo_data)<hj;}).sort(function(x,y){return String(x.prazo_data).localeCompare(String(y.prazo_data));});TOPO.ac={abertas:ab.length,minhas:mi.length,atr:at.length,atrT:at[0]?String(at[0].acao||'').slice(0,120):'',atrD:at[0]?String(at[0].prazo_data).slice(8,10)+'/'+String(at[0].prazo_data).slice(5,7):''};try{localStorage.setItem('bzd_ini_acoes',JSON.stringify(TOPO.ac));}catch(e){}topo();}
  function hojeI(){var d=new Date();return d.getFullYear()+'-'+('0'+(d.getMonth()+1)).slice(-2)+'-'+('0'+d.getDate()).slice(-2);}
  window.addEventListener('bzvoos',function(){topo();});
  window.addEventListener('bz-acoes',function(e){acoesDe(e.detail);});
  window.addEventListener('bz-avisos',function(e){TOPO.av=e.detail||[];topo();});if(window.BZ_AVISOS){TOPO.av=window.BZ_AVISOS;}
  if(window.BZ_ACOES_P)window.BZ_ACOES_P.then(acoesDe,function(){});
  window.addEventListener('bz-login',function(e){var j=e.detail||{};ST.papel=j.papel||ST.papel;if(j.perm)ST.perm=j.perm;ST.tem=true;menu();lista();equipeDe();});
  menu();
  (function(){var px=document.getElementById('proxShow');if(px&&window.MutationObserver)new MutationObserver(function(){topo();}).observe(px,{attributes:true,attributeFilter:['href','style','hidden']});})();
  try{var c=JSON.parse(localStorage.getItem('bzd_ini_shows')||'null');if(c&&c.shows)lista(c);}catch(e){}
  if(!ultimo)lista(null);
  if(window.BZ_SHOWS_P)window.BZ_SHOWS_P.then(function(j){if(j&&j.shows)setTimeout(function(){lista(j);},50);}).catch(function(){});
})();
