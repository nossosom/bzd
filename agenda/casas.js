/* BZD: lista de Casas dentro de Contatos (ficha de cada lugar a partir dos shows) — dez/2026 */
(function(){
  var tela=document.getElementById('t-contatos');if(!tela)return;
  var modo='contatos',aberta=null,busca='';
  var MES=['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'],DS=['dom','seg','ter','qua','qui','sex','sáb'];
  function E(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
  function lista(){return (typeof SHOWS!=='undefined'&&SHOWS)||[];}
  function chave(s){try{return casaKey(s);}catch(e){return String(s.titulo||'').toLowerCase().trim();}}
  function nomeCasa(s){return String(s.titulo||'').replace(/\[[^\]]*\]/g,'').split(/\s[–—-]\s/)[0].trim()||'Sem nome';}
  function dtc(d){var x=new Date(d+'T12:00:00');return String(x.getDate()).padStart(2,'0')+'/'+String(x.getMonth()+1).padStart(2,'0')+'/'+String(x.getFullYear()).slice(2);}
  function hojeS(){return new Date(Date.now()-3*36e5).toISOString().slice(0,10);}
  function agrupar(){
    var G={};
    lista().forEach(function(s){if(!s||!s.data)return;if(/^(ENSAIO|LEMBRETES)$/i.test(s.status||''))return;var k=chave(s);if(!k||k.length<2)return;(G[k]=G[k]||{k:k,shows:[]}).shows.push(s);});
    return Object.keys(G).map(function(k){var g=G[k];g.shows.sort(function(a,b){return b.data.localeCompare(a.data);});g.nome=nomeCasa(g.shows[0]);
      g.conf=g.shows.filter(function(s){return String(s.status||'').toUpperCase()==='CONFIRMADO';}).length;
      var h=hojeS();g.prox=g.shows.filter(function(s){return s.data>=h;}).slice(-1)[0]||null;g.ult=g.shows.find(function(s){return s.data<h;})||null;
      g.local=(g.shows.find(function(s){return String(s.local||'').trim();})||{}).local||'';
      return g;}).sort(function(a,b){return (b.shows[0].data).localeCompare(a.shows[0].data);});
  }
  /* o que a casa tem: linhas de equipamento e do formulário do contratante, do show mais recente que tiver */
  var RE_FICHA=/^(palco|pa|mesa de luz|luz|ilumina|praticáve|praticave|gerador|camarim|side fill|monitores|multicabo|corpo|pratos|ferragens|mesa de som)\b/i;
  function ficha(g){
    var base=g.shows.find(function(s){var o={};try{o=eqLer(s.info);}catch(e){}return Object.keys(o).length||/— O que a casa tem —/.test(s.info||'');})||null;
    if(!base)return {base:null,html:'',linhas:[]};
    var linhas=[],dentro=false;
    String(base.info||'').split(/\n/).forEach(function(l){var t=l.trim();if(!t)return;if(/^— O que a casa tem —/.test(t)){dentro=true;return;}if(/^—/.test(t)){dentro=false;return;}
      if(/^(Palco|PA|Mesa de luz)\s*:/i.test(t)||(dentro&&RE_FICHA.test(t.replace(/^sem\s+/i,''))))linhas.push(t);});
    var html='';try{html=eqResumo(base)||'';}catch(e){}
    return {base:base,html:html,linhas:linhas.filter(function(v,i,a){return a.indexOf(v)===i;})};
  }
  function contatosDe(g){
    var M={},out=[];var rot={};try{(CEV||[]).forEach(function(c){rot[c[0]]=c[1];});}catch(e){}
    g.shows.forEach(function(s){var d=s.contatos_evento_det||{};Object.keys(d).forEach(function(k){[].concat(d[k]||[]).forEach(function(c){if(!c)return;var id=String(c.id||c.nome);if(M[id])return;M[id]=1;out.push({nome:c.nome,tel:c.telefone,papel:rot[k]||c.funcao||k,de:s.data});});});
      String(s.info||'').split(/\n/).forEach(function(l){var m=l.match(/^\s*Contato técnico da casa\s*:\s*(.+)$/i);if(!m)return;var p=m[1].split(/\s*·\s*/);var key='i:'+p[0].toLowerCase();if(M[key])return;M[key]=1;out.push({nome:p[0],tel:p[1]||'',papel:'Técnico da casa',de:s.data});});});
    return out;
  }
  function waLink(t){var d=String(t||'').replace(/\D/g,'');if(d.length<10)return '';if(!/^55/.test(d))d='55'+d;return 'https://wa.me/'+d;}
  function barra(){
    if(tela.querySelector('.bz-ctmodo'))return;
    var b=document.createElement('div');b.className='seg bz-ctmodo';b.setAttribute('role','group');b.setAttribute('aria-label','Contatos ou casas');
    b.innerHTML='<button type="button" data-m="contatos" aria-pressed="true">Contatos</button><button type="button" data-m="casas" aria-pressed="false">Casas</button>';
    b.addEventListener('click',function(e){var x=e.target.closest('button');if(!x)return;modo=x.dataset.m;aberta=null;aplicar();});
    tela.insertBefore(b,tela.firstChild);
    var c=document.createElement('div');c.id='bzCasas';tela.appendChild(c);
  }
  function aplicar(){
    barra();
    tela.classList.toggle('modo-casas',modo==='casas');
    tela.querySelectorAll('.bz-ctmodo button').forEach(function(x){x.setAttribute('aria-pressed',String(x.dataset.m===modo));});
    if(modo==='casas')desenhar();
  }
  function desenhar(){
    var box=document.getElementById('bzCasas');if(!box)return;
    var G=agrupar();
    if(aberta){var g=G.find(function(x){return x.k===aberta;});if(g)return detalhe(box,g);aberta=null;}
    var q=busca.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'');
    var L=G.filter(function(g){return !q||(g.nome+' '+g.local).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').indexOf(q)>=0;});
    box.innerHTML='<input class="bz-cs-busca" placeholder="Buscar casa ou endereço…" value="'+E(busca)+'" aria-label="Buscar casa">'+
      '<p class="bz-cs-tot">'+L.length+(L.length===1?' casa':' casas')+'</p>'+
      (L.length?L.map(function(g){var f=ficha(g);return '<button type="button" class="bz-cs" data-k="'+E(g.k)+'"><span class="bz-cs-n">'+E(g.nome)+'</span><span class="bz-cs-i">'+
        (g.conf===1?'1 show confirmado':g.conf+' shows confirmados')+(g.ult?' · último em '+dtc(g.ult.data):'')+(g.prox?' · <b>próximo '+dtc(g.prox.data)+'</b>':'')+'</span>'+
        (f.base?'<span class="bz-cs-f">✓ ficha da casa</span>':'<span class="bz-cs-f falta">sem ficha</span>')+'</button>';}).join(''):'<p class="sub bz-vazio">Nenhuma casa encontrada.</p>');
    var inp=box.querySelector('.bz-cs-busca');inp.addEventListener('input',function(){busca=inp.value;var p=inp.selectionStart;desenhar();var n=document.querySelector('.bz-cs-busca');if(n){n.focus();try{n.setSelectionRange(p,p);}catch(e){}}});
    box.querySelectorAll('.bz-cs').forEach(function(b){b.addEventListener('click',function(){aberta=b.dataset.k;desenhar();scrollTo(0,0);});});
  }
  function detalhe(box,g){
    var f=ficha(g),cs=contatosDe(g),h=hojeS();
    var waze=g.local?'https://waze.com/ul?q='+encodeURIComponent(g.local)+'&navigate=yes':'';
    box.innerHTML='<button type="button" class="bz-cs-volta">‹ Todas as casas</button>'+
      '<div class="bz-cs-top"><h2>'+E(g.nome)+'</h2><p>'+(g.conf===1?'1 show confirmado':g.conf+' shows confirmados')+' · '+g.shows.length+(g.shows.length===1?' registro':' registros')+'</p></div>'+
      (g.local?'<div class="card bz-cs-end"><span>'+E(g.local)+'</span><a class="btn sec" href="'+waze+'" target="_blank" rel="noopener">🚗 Waze</a></div>':'<div class="card bz-cs-end"><span class="sub">Sem endereço registrado.</span></div>')+
      '<div class="sec">O que a casa tem</div><div class="card">'+(f.base?(f.html+(f.linhas.length?'<ul class="bz-cs-fl">'+f.linhas.map(function(l){return '<li>'+E(l)+'</li>';}).join('')+'</ul>':'')+'<p class="sub">Do show de '+dtc(f.base.data)+'.</p>'):'<p class="sub">Ainda sem ficha. Envie o link do formulário para o contratante no próximo show desta casa.</p>')+'</div>'+
      '<div class="sec">Contatos da casa</div><div class="card">'+(cs.length?cs.map(function(c){var w=waLink(c.tel);return '<div class="bz-cs-ct"><span><b>'+E(c.nome)+'</b><small>'+E(c.papel)+(c.tel?' · '+E(c.tel):'')+'</small></span>'+(w?'<a class="bz-pedir" href="'+w+'" target="_blank" rel="noopener">WhatsApp</a>':'')+'</div>';}).join(''):'<p class="sub bz-vazio">Nenhum contato registrado nos shows desta casa.</p>')+'</div>'+
      '<div class="sec">Histórico</div><div class="card bz-cs-hist">'+g.shows.map(function(s){var d=new Date(s.data+'T12:00:00');var st=String(s.status||'A CONFIRMAR');return '<button type="button" class="bz-pl'+(s.data>=h?' fut':'')+'" data-id="'+E(s.id)+'"><span class="bz-pl-dt"><b>'+String(d.getDate()).padStart(2,'0')+'</b><i>'+MES[d.getMonth()]+'/'+String(d.getFullYear()).slice(2)+'</i></span><span class="bz-pl-tx"><b>'+E(s.titulo)+'</b><span><span class="st '+E(st.toUpperCase())+'">'+E(st.toLowerCase())+'</span></span></span><span class="bz-av-ar">›</span></button>';}).join('')+'</div>';
    box.querySelector('.bz-cs-volta').addEventListener('click',function(){aberta=null;desenhar();});
    box.querySelectorAll('.bz-cs-hist [data-id]').forEach(function(b){b.addEventListener('click',function(){if(typeof abrirShow==='function')abrirShow(b.dataset.id);});});
  }
  /* busca geral: abre a ficha de uma casa (k) ou volta para a lista de contatos (k vazio) */
  window.bzAbrirCasa=function(k){modo=k?'casas':'contatos';aberta=k||null;aplicar();};
  new MutationObserver(function(){if(!tela.classList.contains('hide')){barra();if(modo==='casas'&&!document.querySelector('#bzCasas > *'))desenhar();}}).observe(tela,{attributes:true,attributeFilter:['class']});
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',barra);else barra();
})();
