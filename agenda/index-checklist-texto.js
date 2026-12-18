// Início: texto do checklist para o WhatsApp
// Parte da tela index.html (etapa 6: telas em módulos), carregada no mesmo lugar onde o código ficava.
(function(){
function dados(){var L=[],F=[],cats=[];CATS.forEach(function(c){var its=ITEMS.filter(function(i){return i.cat===c});var ok=its.filter(function(i){var m=marks[keyOf(curShow,etapa,i.id)];return m&&m.checked});var fal=its.filter(function(i){return ok.indexOf(i)<0});if(its.length)cats.push({n:c,ok:ok,fal:fal,t:its.length})});return cats}
function cab(){var s=SHOWS.find(function(x){return x.id===curShow});var pr=progressFor(curShow,etapa);return {show:s?s.name:"",et:(ETAPA_LBL[etapa]||etapa),pr:pr}}
// Regra do Compartilhar (texto e imagem): vai só o que foi marcado; o que falta não vai.
function marcados(){return dados().filter(function(g){return g.ok.length})}
function texto(){var c=cab(),M=marcados(),n=M.reduce(function(a,g){return a+g.ok.length},0);return "*BENZADEUS · CHECKLIST*\n"+c.show+"\n_"+c.et+" · "+c.pr.done+"/"+c.pr.total+" conferidos_"+(M.length?"\n\n*CONFERIDOS "+n+"*"+M.map(function(g){return "\n\n_"+g.n+"_ ("+g.ok.length+")\n"+g.ok.map(function(i){return "✓ "+i.name}).join("\n")}).join(""):"\n\n_Nada conferido ainda_")}
function imagem(cb){var c=cab(),W=1080,P=56,cv=document.createElement("canvas"),x=cv.getContext("2d"),FB='"Arquivo",Arial Narrow,sans-serif',FT='Arquivo,system-ui,sans-serif',RF="32px "+FT,LH=42;
function wrap(t,w){x.font=RF;var ws=String(t).split(" "),ls=[],l="";ws.forEach(function(p){var n=l?l+" "+p:p;if(x.measureText(n).width>w&&l){ls.push(l);l=p}else l=n});if(l)ls.push(l);return ls}
function rr(a,b,w,h,r){x.beginPath();x.moveTo(a+r,b);x.arcTo(a+w,b,a+w,b+h,r);x.arcTo(a+w,b+h,a,b+h,r);x.arcTo(a,b+h,a,b,r);x.arcTo(a,b,a+w,b,r);x.closePath()}
var G=marcados().map(function(g){return {n:g.n+"  ·  "+g.ok.length,rows:g.ok.map(function(i){return ["✓",i.name,1]})}});
function lay(dr){var y=P;if(dr)bzCanvas.rotulo(x,"BENZADEUS",P,y,56,-1.5);y+=100;if(dr){x.fillStyle=BZD.COR.dest;x.font="40px Marcador";x.fillText("Checklist",P,y+38)}y+=52;
wrap(c.show,W-2*P).forEach(function(l){if(dr){x.fillStyle=BZD.COR.tx1;x.font=RF;x.fillText(l,P,y+32)}y+=LH});y+=10;
var chip=c.et+" · "+c.pr.done+"/"+c.pr.total+" conferidos";if(dr){x.font="bold 30px "+FT;var tw=x.measureText(chip).width+44;bzCanvas.fita(x,P,y,tw,52,0);x.fillStyle=BZD.COR.destTx;x.fillText(chip,P+22,y+36)}y+=84;
G.forEach(function(g){if(dr){x.fillStyle=BZD.COR.dest;x.font="44px Marcador";x.fillText(g.n.toUpperCase(),P,y+40)}y+=62;var rows=g.rows.map(function(r){var ls=wrap(r[1],W-2*P-110);return {r:r,ls:ls,h:Math.max(68,ls.length*LH+26)}});var h=rows.reduce(function(a,r){return a+r.h},0);
if(dr){x.fillStyle=BZD.COR.sup;rr(P,y,W-2*P,h,8);x.fill();x.strokeStyle=BZD.COR.sup2;x.lineWidth=2;x.stroke()}
rows.forEach(function(o,k){if(dr){if(k){x.strokeStyle=BZD.COR.sup2;x.beginPath();x.moveTo(P+24,y);x.lineTo(W-P-24,y);x.stroke()}x.fillStyle=o.r[2]?BZD.COR.okc:BZD.COR.atc;x.font="bold 36px "+FT;x.textAlign="center";x.fillText(o.r[0],P+50,y+o.h/2+12);x.textAlign="left";x.fillStyle=BZD.COR.tx1;x.font=RF;o.ls.forEach(function(l,j){x.fillText(l,P+95,y+(o.h-o.ls.length*LH)/2+31+j*LH)})}y+=o.h});y+=34});
if(!G.length){if(dr){x.fillStyle="#8f8f8a";x.font=RF;x.fillText("Nada conferido ainda.",P,y+30)}y+=60}
y+=P-20;return y}
if(!window.bzMarc){window.bzMarc=1;bzCanvas.pronto().then(function(){imagem(cb)},function(){imagem(cb)});return}cv.width=W;cv.height=lay(false);x=cv.getContext("2d");bzCanvas.fundo(x,W,cv.height);lay(true);cv.toBlob(cb,"image/png")}
function nome(){return "Checklist BZD - "+(cab().show||"show").replace(/[\\/:*?"<>|]/g,"").slice(0,40)+" - "+etapa+".png"}
var bs=document.getElementById("ckShare");if(!bs)return;
bs.addEventListener("click",function(){var b=this;b.disabled=true;var go=function(){imagem(function(bl){b.disabled=false;var nm=nome(),f=new File([bl],nm,{type:"image/png"});if(navigator.canShare&&navigator.canShare({files:[f]})){navigator.share({files:[f],title:"Checklist BZD",text:texto()}).catch(function(){})}else{var a=document.createElement("a");a.href=URL.createObjectURL(bl);a.download=nm;document.body.appendChild(a);a.click();a.remove();if(navigator.share)navigator.share({text:texto()}).catch(function(){})}})};(document.fonts&&document.fonts.load?Promise.all(['700 48px "Arquivo"','600 40px "Arquivo"','400 32px Arquivo','700 30px Arquivo'].map(function(f){return document.fonts.load(f)})).then(go,go):go())});
})();
