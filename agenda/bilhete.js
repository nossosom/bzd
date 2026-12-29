/* BZD — bilhete de embarque (29/12/2026): o mesmo desenho no Início (próximo show) e no topo do show aberto.
   BZD.bilhete(o) devolve o HTML do <div class="bil">. O visual fica em bilhete.css.
   o: {st, rot, nome, data (AAAA-MM-DD), hr, cid, vg:{n,ate,cid}|null, loc, locLinha (html pronto), obs, cf,
       al:{critico,texto,mais,voce}|null, eq3, ext:[...], extra (html depois do status),
       tap:{st, nome, hor, sel} (atributos prontos para tocar e editar), wz:'link'|'a'} */
(function(){
  var esc=BZD.esc;
  var SEM=['dom','seg','ter','qua','qui','sex','sáb'];
  function dt(iso){var p=String(iso||'').split('-');return new Date(+p[0],+p[1]-1,+p[2]);}
  function dm(iso){var d=dt(iso);return SEM[d.getDay()]+' '+('0'+d.getDate()).slice(-2)+'/'+('0'+(d.getMonth()+1)).slice(-2);}
  function cid(c){var p=String(c||'').split('/');return {c:p[0].trim(),uf:(p[1]||'').trim()};}
  function stTx(st){st=String(st||'').toUpperCase();return st==='ON'?'ON':st.toLowerCase();}
  var CHECK='<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5l3 3 7-7"/></svg>';
  function campo(rot,val,falta,at,tag){tag=tag||'span';return '<'+tag+' class="bilC'+(falta?' falta':'')+'"'+(at||'')+'><small>'+rot+'</small><b>'+val+'</b></'+tag+'>';}
  function rota(o){
    var a=cid(o.cid),vg=o.vg,b=vg?cid(vg.cid):null;if(!a.c)return '';
    var esq='<span class="bilCid">'+esc(a.c)+'<small>'+esc([a.uf,dm(o.data)].filter(Boolean).join(' · '))+'</small></span>';
    if(!(vg&&b&&b.c&&BZD.nz(b.c)!==BZD.nz(a.c)))return '<span class="bilRota so">'+esq+'</span>';
    var par='';for(var i=0;i<Math.min(vg.n,5);i++)par+='<i'+(i?'':' class="on"')+'></i>';
    return '<span class="bilRota">'+esq+'<span class="bilTr" aria-hidden="true"><span class="bilTrL">'+par+'</span><small>'+vg.n+' shows</small></span><span class="bilCid dir">'+esc(b.c)+'<small>'+esc([b.uf,'até '+dm(vg.ate)].filter(Boolean).join(' · '))+'</small></span></span>';
  }
  function alerta(a){if(!a||!a.texto)return '';var cr=!!a.critico;
    return '<span class="al '+(cr?'crit':'avi')+'" role="note" aria-label="'+esc((cr?'Alerta crítico: ':'Alerta: ')+a.texto)+'"><span aria-hidden="true">'+(cr?'🚨':'⚠️')+'</span><span class="alx">'+esc(a.texto)+'</span>'+(a.mais>0?'<span class="alm">+'+a.mais+'</span>':'')+(a.voce?'<span class="alv">você</span>':'')+'</span>';}
  function selos(o){var ext=o.ext||[];
    return (o.eq3?BZD_CAT.basicosHtml(o.eq3,esc):'')+(ext.length?'<span class="bilX" role="list" aria-label="Outros equipamentos da casa">'+ext.slice(0,o.extTodos?99:4).map(function(x){return '<span role="listitem">'+CHECK+esc(x)+'</span>';}).join('')+(!o.extTodos&&ext.length>4?'<span role="listitem">+'+(ext.length-4)+'</span>':'')+'</span>':'');}
  function bilhete(o){var t=o.tap||{};
    var wzAt=o.loc?(o.wz==='a'?' href="https://waze.com/ul?q='+encodeURIComponent(o.loc)+'&amp;navigate=yes" target="_blank" rel="noopener" aria-label="Abrir '+esc(o.loc)+' no Waze"':' role="link" tabindex="0" data-q="'+esc(o.loc)+'" aria-label="Abrir '+esc(o.loc)+' no Waze"'):'';
    var campos='<span class="bilCs">'+campo('Data',esc(dm(o.data)),false)+campo('Horário',esc(o.hr||'a definir'),!o.hr,t.hor)+
      (o.loc?campo('Endereço','Waze <span aria-hidden="true">›</span>',false,wzAt,o.wz==='a'?'a':'span').replace('class="bilC"','class="bilC pxWz"'):campo('Endereço','a confirmar',true))+'</span>';
    var sel=selos(o);
    return '<div class="bil">'+
      '<span class="bilL1"><span class="st '+esc(String(o.st||'').toUpperCase())+'"'+(t.st||'')+'>'+esc(stTx(o.st))+'</span>'+(o.extra||'')+'<span class="bilVg">'+esc(o.rot||'')+'</span></span>'+
      '<span class="nm'+(t.nome?' tap':'')+'"'+(t.nome||'')+'>'+esc(o.nome)+'</span>'+(o.casa?'<span class="bilCasa">'+esc(o.casa)+'</span>':'')+rota(o)+campos+
      (o.locLinha!=null?o.locLinha:'<span class="lc">'+esc(o.loc||'Endereço a confirmar')+'</span>')+
      (o.obs?'<span class="bilO">'+esc(o.obs)+'</span>':'')+
      (o.cf?'<span class="ef">⚠ '+esc(o.cf)+'</span>':'')+alerta(o.al)+
      (sel?'<span class="bilSelos"'+(t.sel||'')+'>'+sel+'</span>':'')+'</div>';
  }
  BZD.bilhete=bilhete;BZD.bilheteDia=dm;
})();
