/* BZD — voltar para a tela anterior + compartilhar como imagem no visual do app */
(function(){
  /* ---------- Voltar (botão do celular) ---------- */
  var pop=false;
  function emAgenda(){return typeof aba==='function'&&typeof abrirShow==='function';}
  function emInicio(){return typeof go==='function'&&typeof curView!=='undefined';}
  function instalar(){
    if(emAgenda()){
      var a0=aba,s0=abrirShow;
      try{history.replaceState({bz:1,aba:'agenda'},'');}catch(e){}
      aba=function(t){var ant=(typeof ABA0!=='undefined')?ABA0:'';var r=a0.apply(this,arguments);
        if(!pop&&t!=='show'&&t!==ant)history.pushState({bz:1,aba:t},'');return r;};
      abrirShow=function(id){var aberto=!document.getElementById('t-show').classList.contains('hide');var r=s0.apply(this,arguments);
        if(!pop&&!(aberto&&history.state&&history.state.id===id))history.pushState({bz:1,aba:'show',id:id},'');return r;};
      addEventListener('popstate',function(e){var st=e.state;pop=true;
        try{if(st&&st.aba==='show'&&st.id)abrirShow(st.id);else aba(st&&st.aba?st.aba:'agenda');}finally{pop=false;}});
    }else if(emInicio()){
      var g0=go;
      try{history.replaceState({bz:1,v:curView||'home'},'');}catch(e){}
      go=function(v){var ant=curView;var r=g0.apply(this,arguments);if(!pop&&curView!==ant)history.pushState({bz:1,v:curView},'');return r;};
      addEventListener('popstate',function(e){var st=e.state;pop=true;try{go(st&&st.v?st.v:'home');}finally{pop=false;}});
    }
  }
  if(document.readyState==='complete')instalar();else addEventListener('load',instalar);

  /* ---------- Imagem no visual do app ---------- */
  var K={bg:'#141311',case:'#1d1b18',reb:'#38332b',giz:'#f3eee3',poe:'#a59d8e',gaf:'#fdbe00',verde:'#63d297',lar:'#ff9f43',azul:'#7fb2ff',verm:'#ff6161'};
  var W=1080,P=56,BC='800 ',IN='Inter,system-ui,sans-serif',BCF='"Barlow Condensed",sans-serif';
  function corSt(s){s=String(s||'').toUpperCase();return /CONFIRMADO|^ON$/.test(s)?K.verde:/NEGOCIANDO|RESERVADO/.test(s)?K.lar:/PARTICIPA/.test(s)?K.azul:K.poe;}
  function linhas(ctx,txt,max){var out=[];String(txt||'').split('\n').forEach(function(par){var w=par.split(' '),l='';if(!par.trim()){out.push('');return;}
    w.forEach(function(p){var t=l?l+' '+p:p;if(ctx.measureText(t).width>max&&l){out.push(l);l=p;}else l=t;});out.push(l);});return out;}
  function fita(ctx,x,y,w,h,dia,sem){ctx.save();ctx.translate(x+w/2,y+h/2);ctx.rotate(-2*Math.PI/180);ctx.fillStyle=K.gaf;ctx.beginPath();
    ctx.moveTo(-w/2+w*.03,-h/2);ctx.lineTo(w/2-w*.03,-h/2+h*.04);ctx.lineTo(w/2,0);ctx.lineTo(w/2-w*.04,h/2);ctx.lineTo(-w/2+w*.04,h/2-h*.04);ctx.lineTo(-w/2,-h*.02);ctx.closePath();ctx.fill();
    ctx.fillStyle='#17130a';ctx.textAlign='center';ctx.textBaseline='alphabetic';ctx.font=BC+Math.round(h*.52)+'px '+BCF;ctx.fillText(dia,0,h*.12);
    ctx.font='700 '+Math.round(h*.2)+'px '+BCF;ctx.fillText(sem,0,h*.38);ctx.restore();}
  function fundo(ctx,H){ctx.fillStyle=K.bg;ctx.fillRect(0,0,W,H);var g=ctx.createRadialGradient(W*.88,-60,10,W*.88,-60,W*.9);g.addColorStop(0,'rgba(253,190,0,.18)');g.addColorStop(1,'rgba(253,190,0,0)');ctx.fillStyle=g;ctx.fillRect(0,0,W,H);}
  function logo(){return new Promise(function(r){var i=new Image();i.onload=function(){r(i)};i.onerror=function(){r(null)};i.src='logo.png';});}
  /* desenha e devolve a altura usada */
  function desenhar(ctx,spec,lg){var y=P;
    if(lg)ctx.drawImage(lg,P,y,64,64);ctx.fillStyle=K.giz;ctx.font=BC+'40px '+BCF;ctx.textBaseline='middle';ctx.fillText(spec.marca||'Benzadeus',P+(lg?84:0),y+32);
    if(spec.rotulo){ctx.fillStyle=K.poe;ctx.font='600 26px '+IN;ctx.textAlign='right';ctx.fillText(spec.rotulo,W-P,y+32);ctx.textAlign='left';}
    y+=64+40;ctx.textBaseline='alphabetic';
    var tx=P;if(spec.dia){fita(ctx,P,y,150,150,spec.dia,spec.sem||'');tx=P+150+36;}
    ctx.fillStyle=K.giz;ctx.font=BC+'64px '+BCF;var tl=linhas(ctx,spec.titulo,W-P-tx),ty=y+56;
    tl.forEach(function(l){ctx.fillText(l,tx,ty);ty+=62;});
    ctx.font='500 28px '+IN;ctx.fillStyle=K.poe;(spec.sub?linhas(ctx,spec.sub,W-P-tx):[]).forEach(function(l){ctx.fillText(l,tx,ty);ty+=38;});
    if(spec.status){ty+=6;ctx.fillStyle=corSt(spec.status);ctx.beginPath();ctx.arc(tx+9,ty-9,9,0,7);ctx.fill();ctx.font='600 28px '+IN;var st=String(spec.status).toLowerCase();ctx.fillText(st.charAt(0).toUpperCase()+st.slice(1),tx+30,ty);ty+=40;}
    y=Math.max(y+170,ty)+20;
    (spec.linhas||[]).forEach(function(l){if(!l||!l[1])return;ctx.font='500 30px '+IN;var ls=linhas(ctx,l[1],W-2*P-56);ctx.fillText(l[0],P,y+30);ctx.fillStyle=K.giz;
      ls.forEach(function(t){ctx.fillText(t,P+56,y+30);y+=42;});ctx.fillStyle=K.poe;y+=8;});
    (spec.secoes||[]).forEach(function(s){if(!s||(!s.itens||!s.itens.length)&&!s.texto&&!s.tabela)return;y+=26;
      ctx.fillStyle=K.giz;ctx.font=BC+'44px '+BCF;ctx.fillText(s.t,P,y+40);y+=58;ctx.fillStyle=K.reb;ctx.fillRect(P,y,W-2*P,2);y+=22;
      (s.itens||[]).forEach(function(it){ctx.font='500 30px '+IN;var ls=linhas(ctx,it,W-2*P-44);ctx.fillStyle=s.cor||K.verde;ctx.fillText(s.marca||'✓',P,y+30);ctx.fillStyle=K.giz;
        ls.forEach(function(t){ctx.fillText(t,P+44,y+30);y+=42;});y+=6;});
      if(s.texto){ctx.font='400 28px '+IN;ctx.fillStyle=K.giz;linhas(ctx,s.texto,W-2*P).forEach(function(t){ctx.fillText(t,P,y+28);y+=t?40:20;});}
      (s.tabela||[]).forEach(function(r){var h=0;fita(ctx,P,y,96,96,r.dia,r.sem);var x=P+96+28;ctx.font=BC+'40px '+BCF;ctx.fillStyle=K.giz;
        var tl=linhas(ctx,r.titulo,W-P-x);tl.slice(0,2).forEach(function(t,i){ctx.fillText(t,x,y+38+i*40);});var yy=y+38+Math.min(tl.length,2)*40+4;
        var cx=x;(r.chips||[]).forEach(function(c){ctx.font='600 24px '+IN;var mx=W-P-x;var tx0=c[0];while(ctx.measureText(tx0).width+36>mx&&tx0.length>4)tx0=tx0.slice(0,-2);if(tx0!==c[0])tx0=tx0.replace(/\s*$/,'')+'…';c=[tx0,c[1]];var w=ctx.measureText(c[0]).width+36;if(cx>x&&cx+w>W-P){cx=x;yy+=52;}ctx.fillStyle=c[1]+'22';ctx.strokeStyle=c[1];ctx.lineWidth=2;
          ctx.beginPath();if(ctx.roundRect)ctx.roundRect(cx,yy-4,w,40,8);else ctx.rect(cx,yy-4,w,40);ctx.fill();ctx.stroke();ctx.fillStyle=c[1];ctx.fillText(c[0],cx+18,yy+25);cx+=w+12;});
        y=Math.max(y+110,yy+56);ctx.fillStyle=K.reb;ctx.fillRect(P,y-12,W-2*P,1);});
    });
    if(spec.rodape){y+=20;ctx.fillStyle=K.poe;ctx.font='500 26px '+IN;linhas(ctx,spec.rodape,W-2*P).forEach(function(t){ctx.fillText(t,P,y+26);y+=36;});}
    return y+P;}
  window.bzImagem=async function(spec){try{await document.fonts.ready;await document.fonts.load(BC+'40px '+BCF);await document.fonts.load('500 28px '+IN);}catch(e){}
    var lg=await logo();var t=document.createElement('canvas');t.width=W;t.height=8000;var tc=t.getContext('2d');fundo(tc,8000);var H=Math.ceil(desenhar(tc,spec,lg));
    var c=document.createElement('canvas');c.width=W;c.height=H;var x=c.getContext('2d');fundo(x,H);desenhar(x,spec,lg);
    return await new Promise(function(r){c.toBlob(r,'image/png');});};
  window.bzEnviar=async function(spec,nome,legenda,textoReserva){
    try{var b=await bzImagem(spec);var f=new File([b],nome,{type:'image/png'});
      if(navigator.canShare&&navigator.canShare({files:[f]})){try{await navigator.share({files:[f],text:legenda||''});return;}catch(e){if(e&&e.name==='AbortError')return;}}
    }catch(e){}
    location.href='https://wa.me/?text='+encodeURIComponent(textoReserva||legenda||'');};
  var SEM=['dom','seg','ter','qua','qui','sex','sáb'];
  function partes(d){var x=new Date(d+'T12:00:00');return{dia:String(x.getDate()).padStart(2,'0'),sem:SEM[x.getDay()]};}
  /* show */
  window.bzEnviarShow=function(o,legenda,textoReserva){var s=o.s,p=partes(s.data);
    var sub=o.dia.charAt(0).toUpperCase()+o.dia.slice(1)+(s.inicio?' · '+s.inicio+(s.fim?' – '+s.fim:''):'');
    bzEnviar({rotulo:'Show',dia:p.dia,sem:p.sem,titulo:s.titulo,sub:sub,status:s.status||'A confirmar',
      linhas:[['📍',o.loc],['🚗',o.dist],['🏨',s.hotel],['🚐',s.transporte]],
      secoes:[].concat(o.al&&o.al.length?[{t:'Atenção',itens:o.al,marca:'!',cor:K.lar}]:[],[{t:'Equipamentos do contratante',itens:o.eq},{t:'Informações técnicas',texto:o.tec}]),rodape:'Endereço no Waze e contatos na mensagem e no app BZD.'},
      'BZD '+s.data+' '+String(s.titulo).replace(/[^\wÀ-ÿ -]/g,'').slice(0,40)+'.png',legenda,textoReserva);};
  /* relatório */
  window.bzEnviarRel=function(){var D=window.__rDados;if(!D)return;var L=D.shows||D.L||[];
    try{
    function v(x){return x==='SIM'?['sim',K.verde]:x==='NÃO'?['não',K.verm]:['a marcar',K.lar];}
    function vm(x){return !x?['a marcar',K.lar]:x==='NÃO'?['não',K.verm]:x==='SIM'?['sim',K.verde]:[x,K.verde];}
    var rows=L.map(function(r){var p=partes(r.data),c=v(r.c),m=v(r.m),me=vm(r.me);return{dia:p.dia,sem:p.sem,titulo:r.titulo,chips:[['Corpo: '+c[0],c[1]],['Multicabo: '+m[0],m[1]],['Mesa: '+me[0],me[1]]]};});
    var lev=(D.levar||[]).map(function(x){var p=partes(x.data);return p.dia+'/'+String(new Date(x.data+'T12:00:00').getMonth()+1).padStart(2,'0')+' '+x.titulo+': '+x.itens.join(', ');});
    bzEnviar({rotulo:'Relatório',titulo:'Equipamentos dos shows',sub:D.periodo,secoes:[{t:'Shows ('+L.length+')',tabela:rows},{t:'O que tivemos que levar',itens:lev.length?lev:['Nada: o contratante forneceu tudo.']}],
      rodape:'Com corpo: '+D.cb+' · Com multicabo: '+D.mc+' · Com mesa: '+D.ms+' · Falta marcar: '+D.nm},'BZD relatorio equipamentos.png','*Relatório BZD* · '+D.periodo,window.__rTxt);
    }catch(e){location.href='https://wa.me/?text='+encodeURIComponent(window.__rTxt||'');}};
})();
