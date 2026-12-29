/* BZD — Início: o próximo show como bilhete de embarque (escolhido pelo Artur em 29/12/2026).
   Desenha só a partir dos data-* que index-proximo-show.js põe no #proxShow, sem ler o texto de volta.
   A contagem (canhoto que destaca embaixo) é o #bzCd do tema.js. */
(function(){
  var el0=document.getElementById('proxShow');if(!el0)return;
  var T=BZD.textoShow;
  function J(x){try{return JSON.parse(x||'null');}catch(e){return null;}}
  function prox(forca){
    var el=document.getElementById('proxShow');if(!el)return;
    var d=el.dataset;if(!d.nome||!/^\d{4}-\d{2}-\d{2}$/.test(d.data||''))return;
    var k=[d.k,d.vg,d.ext].join('|');if(!forca&&el.dataset.bil===k&&el.querySelector(':scope>.bil'))return;
    var vg=J(d.vg),hr=[T.hora(d.ini),T.hora(d.fim)].filter(Boolean).join('–');
    el.innerHTML=BZD.bilhete({st:d.st,rot:vg?'Viagem com '+vg.n+' shows':'Próximo show',nome:d.nome,data:d.data,hr:hr,cid:d.cid,vg:vg,loc:d.loc,
      obs:[d.mont?'Montagem '+d.mont:'',d.mad||''].filter(Boolean).join(' · '),cf:d.cf,
      al:d.alt?{critico:d.aln==='critico',texto:d.alt,mais:+d.alm||0,voce:!!d.alv}:null,eq3:J(d.eq3),ext:J(d.ext)||[]});
    el.dataset.bil=k;
    el.setAttribute('aria-label','Próximo show · '+BZD.bilheteDia(d.data)+(hr?' · '+hr:'')+' · '+d.nome+(d.cid?' · '+d.cid:''));
  }
  window.bzProx=prox;
  /* o card inteiro é link para o show: o campo Endereço abre o Waze sem seguir o card */
  function pxWz(e){var w=e.target.closest&&e.target.closest('.pxWz');if(!w||(e.type==='keydown'&&e.key!=='Enter'&&e.key!==' '))return;e.preventDefault();e.stopPropagation();window.open('https://waze.com/ul?q='+encodeURIComponent(w.dataset.q||'')+'&navigate=yes','_blank','noopener');}
  document.addEventListener('click',pxWz,true);document.addEventListener('keydown',pxWz,true);
  new MutationObserver(function(){prox();}).observe(el0,{attributes:true,attributeFilter:['data-k']});
  prox();
})();
