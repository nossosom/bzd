/* BZD — Início: o próximo show como bilhete de embarque (escolhido pelo Artur em 29/12/2026).
   Desenha só a partir dos data-* que index-proximo-show.js põe no #proxShow, sem ler o texto de volta.
   A contagem (canhoto que destaca embaixo) é o #bzCd do tema.js. */
(function(){
  var el0=document.getElementById('proxShow');if(!el0)return;
  var esc=BZD.esc,T=BZD.textoShow;
  var SEM=['dom','seg','ter','qua','qui','sex','sáb'];
  function dt(iso){var p=String(iso||'').split('-');return new Date(+p[0],+p[1]-1,+p[2]);}
  function dm(iso){var d=dt(iso);return SEM[d.getDay()]+' '+('0'+d.getDate()).slice(-2)+'/'+('0'+(d.getMonth()+1)).slice(-2);}
  function cid(c){var p=String(c||'').split('/');return {c:p[0].trim(),uf:(p[1]||'').trim()};}
  function J(x){try{return JSON.parse(x||'null');}catch(e){return null;}}
  function stTx(st){st=String(st||'').toUpperCase();return st==='ON'?'ON':st.toLowerCase();}
  var CHECK='<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5l3 3 7-7"/></svg>';
  function campo(rot,val,falta,extra){return '<span class="bilC'+(falta?' falta':'')+'"'+(extra||'')+'><small>'+rot+'</small><b>'+val+'</b></span>';}
  function prox(forca){
    var el=document.getElementById('proxShow');if(!el)return;
    var d=el.dataset;if(!d.nome||!/^\d{4}-\d{2}-\d{2}$/.test(d.data||''))return;
    var k=[d.k,d.vg,d.ext].join('|');if(!forca&&el.dataset.bil===k&&el.querySelector(':scope>.bil'))return;
    var vg=J(d.vg),ext=J(d.ext)||[],a=cid(d.cid),b=vg?cid(vg.cid):null;
    var hr=[T.hora(d.ini),T.hora(d.fim)].filter(Boolean).join('–');
    var rota='';
    if(a.c){
      var esq='<span class="bilCid">'+esc(a.c)+'<small>'+esc([a.uf,dm(d.data)].filter(Boolean).join(' · '))+'</small></span>';
      if(vg&&b&&b.c&&BZD.nz(b.c)!==BZD.nz(a.c)){
        var par='';for(var i=0;i<Math.min(vg.n,5);i++)par+='<i'+(i?'':' class="on"')+'></i>';
        rota='<span class="bilRota">'+esq+'<span class="bilTr" aria-hidden="true"><span class="bilTrL">'+par+'</span><small>'+vg.n+' shows</small></span><span class="bilCid dir">'+esc(b.c)+'<small>'+esc([b.uf,'até '+dm(vg.ate)].filter(Boolean).join(' · '))+'</small></span></span>';
      }else rota='<span class="bilRota so">'+esq+'</span>';
    }
    var cr=d.aln==='critico',al=d.alt?'<span class="al '+(cr?'crit':'avi')+'" role="note" aria-label="'+esc((cr?'Alerta crítico: ':'Alerta: ')+d.alt)+'"><span aria-hidden="true">'+(cr?'🚨':'⚠️')+'</span><span class="alx">'+esc(d.alt)+'</span>'+(+d.alm>0?'<span class="alm">+'+(+d.alm)+'</span>':'')+(d.alv?'<span class="alv">você</span>':'')+'</span>':'';
    var wz=d.loc?' role="link" tabindex="0" data-q="'+esc(d.loc)+'" aria-label="Abrir '+esc(d.loc)+' no Waze"':'';
    var campos='<span class="bilCs">'+campo('Data',esc(dm(d.data)),false)+
      campo('Horário',esc(hr||'a definir'),!hr)+
      (d.loc?campo('Endereço','Waze <span aria-hidden="true">›</span>',false,wz).replace('class="bilC"','class="bilC pxWz"'):campo('Endereço','a confirmar',true))+'</span>';
    var obs=[d.mont?'Montagem '+d.mont:'',d.mad||''].filter(Boolean).join(' · ');
    var selos=(d.eq3?BZD_CAT.basicosHtml(JSON.parse(d.eq3),esc):'')+(ext.length?'<span class="bilX" role="list" aria-label="Outros equipamentos da casa">'+ext.slice(0,4).map(function(x){return '<span role="listitem">'+CHECK+esc(x)+'</span>';}).join('')+(ext.length>4?'<span role="listitem">+'+(ext.length-4)+'</span>':'')+'</span>':'');
    el.innerHTML='<div class="bil">'+
      '<span class="bilL1"><span class="st '+esc(String(d.st||'').toUpperCase())+'">'+esc(stTx(d.st))+'</span><span class="bilVg">'+(vg?'Viagem com '+vg.n+' shows':'Próximo show')+'</span></span>'+
      '<span class="nm">'+esc(d.nome)+'</span>'+rota+campos+
      '<span class="lc">'+esc(d.loc||'Endereço a confirmar')+'</span>'+
      (obs?'<span class="bilO">'+esc(obs)+'</span>':'')+
      (d.cf?'<span class="ef">⚠ '+esc(d.cf)+'</span>':'')+al+
      '<span class="bilSelos">'+selos+'</span></div>';
    el.dataset.bil=k;
    el.setAttribute('aria-label','Próximo show · '+dm(d.data)+(hr?' · '+hr:'')+' · '+d.nome+(d.cid?' · '+d.cid:''));
  }
  window.bzProx=prox;
  /* o card inteiro é link para o show: o campo Endereço abre o Waze sem seguir o card */
  function pxWz(e){var w=e.target.closest&&e.target.closest('.pxWz');if(!w||(e.type==='keydown'&&e.key!=='Enter'&&e.key!==' '))return;e.preventDefault();e.stopPropagation();window.open('https://waze.com/ul?q='+encodeURIComponent(w.dataset.q||'')+'&navigate=yes','_blank','noopener');}
  document.addEventListener('click',pxWz,true);document.addEventListener('keydown',pxWz,true);
  new MutationObserver(function(){prox();}).observe(el0,{attributes:true,attributeFilter:['data-k']});
  prox();
})();
