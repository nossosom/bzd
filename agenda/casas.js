/* BZD: lista de Casas dentro de Contatos (ficha de cada lugar a partir dos shows) — dez/2026
   Ficha técnica da casa (PA, mesa, monitores, outros): fica salva na casa e aparece em todo show dela. */
(function(){
  var tela=document.getElementById('t-contatos');if(!tela)return;
  var modo='contatos',aberta=null,busca='';
  var MES=['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'],DS=['dom','seg','ter','qua','qui','sex','sáb'];
  function E(s){return BZD.esc(s)}
  function lista(){return (typeof SHOWS!=='undefined'&&SHOWS)||[];}
  function chave(s){try{return casaKey(s);}catch(e){return String(s.titulo||'').toLowerCase().trim();}}
  function nomeCasa(s){return BZD.casaNome(s)||'Sem nome';}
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
  var RE_FICHA=/^(palco|pa|mesa de luz|luz|ilumina|praticáve|praticave|gerador|camarim|side fill|monitores|multicabo|corpo|ferragens|mesa de som)\b/i;
  function ficha(g){
    var base=g.shows.find(function(s){return Object.keys(s.equip||{}).length||/— O que a casa tem —/.test(s.info||'');})||null;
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
    b.addEventListener('click',function(e){var x=e.target.closest('button');if(!x)return;modo=x.dataset.m;aberta=null;aplicar();if(window.bzMudou)bzMudou();});
    tela.insertBefore(b,tela.firstChild);
    var c=document.createElement('div');c.id='bzCasas';tela.appendChild(c);
  }
  function aplicar(){
    barra();
    tela.classList.toggle('modo-casas',modo==='casas');
    tela.querySelectorAll('.bz-ctmodo button').forEach(function(x){x.setAttribute('aria-pressed',String(x.dataset.m===modo));});
    if(modo==='casas')desenhar();
  }
  /* estado da casa: do local, das linhas Cidade/Endereço do show ou do título (ex.: "Brasília/DF", "Rio de Janeiro - RJ") */
  var UFS='AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO'.split(' ');
  var UFN={AC:'Acre',AL:'Alagoas',AP:'Amapá',AM:'Amazonas',BA:'Bahia',CE:'Ceará',DF:'Distrito Federal',ES:'Espírito Santo',GO:'Goiás',MA:'Maranhão',MT:'Mato Grosso',MS:'Mato Grosso do Sul',MG:'Minas Gerais',PA:'Pará',PB:'Paraíba',PR:'Paraná',PE:'Pernambuco',PI:'Piauí',RJ:'Rio de Janeiro',RN:'Rio Grande do Norte',RS:'Rio Grande do Sul',RO:'Rondônia',RR:'Roraima',SC:'Santa Catarina',SP:'São Paulo',SE:'Sergipe',TO:'Tocantins'};
  var RE_UF=new RegExp('(?:/|\\s[-–—]\\s|,\\s*|\\()\\s*('+UFS.join('|')+')(?![A-Za-zÀ-ÿ])');
  function ufTexto(x){var m=String(x||'').toUpperCase().match(RE_UF);if(m)return m[1];if(/BRAS[IÍ]LIA/i.test(String(x||'')))return 'DF';return '';}
  function ufCasa(g){
    for(var i=0;i<g.shows.length;i++){var s=g.shows[i];var u=ufTexto(s.local);if(u)return u;
      var ls=String(s.info||'').split(/\n/).filter(function(l){return /^\s*(\[[^\]]*\]\s*)?(cidade|endere[cç]o|📍)/i.test(l);});
      for(var k=0;k<ls.length;k++){u=ufTexto(ls[k]);if(u)return u;}
      u=ufTexto(s.titulo);if(u)return u;}
    return '';
  }
  function porUf(L,cartao,abreTudo){
    if(!L.length)return '<p class="sub bz-vazio">Nenhuma casa encontrada.</p>';
    var G={};L.forEach(function(g){var u=ufCasa(g)||'ZZ';(G[u]=G[u]||[]).push(g);});
    var ks=Object.keys(G).sort(function(a,b){return a==='ZZ'?1:b==='ZZ'?-1:G[b].length-G[a].length||a.localeCompare(b);});
    var um=ks.length===1;
    return ks.map(function(u){var n=G[u].length;return '<details class="uf bz-cs-uf" data-uf="'+u+'"'+(abreTudo||um||ABRE[u]?' open':'')+'><summary>'+(u==='ZZ'?'Sem estado':E(u)+' <small class="sub" style="font:500 13px Arquivo">'+E(UFN[u]||'')+'</small>')+'<span class="n">'+n+'</span></summary>'+G[u].map(cartao).join('')+'</details>';}).join('');
  }
  var ABRE={};
  function desenhar(){
    var box=document.getElementById('bzCasas');if(!box)return;
    var G=agrupar();
    if(aberta){var g=G.find(function(x){return x.k===aberta;});if(g)return detalhe(box,g);aberta=null;}
    var q=busca.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'');
    var L=G.filter(function(g){return !q||(g.nome+' '+g.local).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').indexOf(q)>=0;});
    box.innerHTML='<input class="bz-cs-busca" placeholder="Buscar casa ou endereço…" value="'+E(busca)+'" aria-label="Buscar casa">'+
      '<p class="bz-cs-tot">'+L.length+(L.length===1?' casa':' casas')+'</p>'+
      porUf(L,function(g){var f=ficha(g);return '<button type="button" class="bz-cs" data-k="'+E(g.k)+'"><span class="bz-cs-n">'+E(g.nome)+'</span><span class="bz-cs-i">'+
        (g.conf===1?'1 show confirmado':g.conf+' shows confirmados')+(g.ult?' · último em '+dtc(g.ult.data):'')+(g.prox?' · <b>próximo '+dtc(g.prox.data)+'</b>':'')+'</span>'+
        (temDado(salva(g.k))||f.base?'<span class="bz-cs-f">✓ ficha da casa</span>':'<span class="bz-cs-f falta">sem ficha</span>')+'</button>';},!!q||L.length<=8);
    var inp=box.querySelector('.bz-cs-busca');inp.addEventListener('input',function(){busca=inp.value;var p=inp.selectionStart;desenhar();var n=document.querySelector('.bz-cs-busca');if(n){n.focus();try{n.setSelectionRange(p,p);}catch(e){}}});
    box.querySelectorAll('.bz-cs').forEach(function(b){b.addEventListener('click',function(){aberta=b.dataset.k;desenhar();scrollTo(0,0);if(window.bzMudou)bzMudou();});});
    box.querySelectorAll('.bz-cs-uf').forEach(function(d){d.addEventListener('toggle',function(){if(d.open)ABRE[d.dataset.uf]=1;else delete ABRE[d.dataset.uf];});});
  }
  function detalhe(box,g){
    var f=ficha(g),cs=contatosDe(g),h=hojeS();
    var waze=BZD.textoShow.lugar({local:g.local}).completo?'https://waze.com/ul?q='+encodeURIComponent(g.local)+'&navigate=yes':'';/* só a cidade não leva o Waze à casa */
    box.innerHTML='<button type="button" class="bz-cs-volta">‹ Todas as casas</button>'+
      '<div class="bz-cs-top"><h2>'+E(g.nome)+'</h2><p>'+(g.conf===1?'1 show confirmado':g.conf+' shows confirmados')+' · '+g.shows.length+(g.shows.length===1?' registro':' registros')+'</p></div>'+
      (g.local?'<div class="card bz-cs-end"><span>'+E(g.local)+'</span>'+(waze?'<a class="btn sec" href="'+waze+'" target="_blank" rel="noopener">🚗 Waze</a>':'<span class="sub">endereço a confirmar</span>')+'</div>':'<div class="card bz-cs-end"><span class="sub">Sem endereço registrado.</span></div>')+
      cardHtml(g.k,g.nome,g)+
      '<div class="sec">'+(f.base?'O que o contratante informou':'O que a casa tem')+'</div><div class="card">'+(f.base?(f.html+(f.linhas.length?'<ul class="bz-cs-fl">'+f.linhas.map(function(l){return '<li>'+E(l)+'</li>';}).join('')+'</ul>':'')+'<p class="sub">Do show de '+dtc(f.base.data)+'.</p>'):'<p class="sub">Ainda sem ficha. Envie o link do formulário para o contratante no próximo show desta casa.</p>')+'</div>'+
      '<div class="sec">Contatos da casa</div><div class="card">'+(cs.length?cs.map(function(c){var w=waLink(c.tel);return '<div class="bz-cs-ct"><span><b>'+E(c.nome)+'</b><small>'+E(c.papel)+(c.tel?' · '+E(c.tel):'')+'</small></span>'+(w?'<a class="bz-pedir" href="'+w+'" target="_blank" rel="noopener">WhatsApp</a>':'')+'</div>';}).join(''):'<p class="sub bz-vazio">Nenhum contato registrado nos shows desta casa.</p>')+'</div>'+
      '<div class="sec">Histórico</div><div class="card bz-cs-hist">'+g.shows.map(function(s){var d=new Date(s.data+'T12:00:00');var st=String(s.status||'A CONFIRMAR');return '<button type="button" class="bz-pl'+(s.data>=h?' fut':'')+'" data-id="'+E(s.id)+'"><span class="sr">'+BZD.dataLer(s.data,true)+', </span><span class="bz-pl-dt" aria-hidden="true"><b>'+String(d.getDate()).padStart(2,'0')+'</b><i>'+MES[d.getMonth()]+'/'+String(d.getFullYear()).slice(2)+'</i></span><span class="bz-pl-tx"><b>'+E(s.titulo)+'</b><span><span class="st '+E(st.toUpperCase())+'">'+E(st.toLowerCase())+'</span></span></span><span class="bz-av-ar">›</span></button>';}).join('')+'</div>';
    box.querySelector('.bz-cs-volta').addEventListener('click',function(){aberta=null;desenhar();if(window.bzMudou)bzMudou();});
    box.querySelectorAll('.bz-cs-hist [data-id]').forEach(function(b){b.addEventListener('click',function(){if(typeof abrirShow==='function')abrirShow(b.dataset.id);});});
  }

  /* ===== Ficha técnica da casa: salva no banco (casa_fichas), por casa ===== */
  var CAMPOS=[['pa','PA'],['mesa','Mesa'],['monitores','Monitores'],['outros','Outros']];
  function fichas(){try{return JSON.parse(localStorage.getItem('bzd_fichas')||'[]')||[];}catch(e){return [];}}
  function salva(k){return fichas().find(function(f){return f.chave===k;})||null;}
  function temDado(f){return !!f&&CAMPOS.some(function(c){return String(f[c[0]]||'').trim();});}
  function podeEd(){try{return pode('agenda',2);}catch(e){return false;}}
  /* rascunho só com linhas reais de shows desta mesma casa */
  function rascunho(g){var o={pa:'',mesa:'',monitores:'',outros:''};if(!g)return o;
    ficha(g).linhas.forEach(function(l){var t=l.replace(/^\s*(PA)\s*:\s*/i,function(m,a){return '';});var k=
      /^\s*pa\b/i.test(l)?'pa':/^\s*mesa de som|^\s*mesa\b(?! de luz)/i.test(l)&&!BZD_CAT.ehMesaLuz(l.replace(/^[^:]*:/,''))?'mesa':/^\s*(monitor|side fill|in.?ear)/i.test(l)?'monitores':/^\s*(gerador|energia|quadro|voltagem)/i.test(l)?'':'outros';
      if(!k)return; /* energia não entra na ficha (pedido do Artur) */
      var v=k==='pa'?t:l.trim();o[k]=o[k]?o[k]+'\n'+v:v;});
    return o;}
  function quando(iso){if(!iso)return '';var d=new Date(iso);if(isNaN(d))return '';return String(d.getDate()).padStart(2,'0')+'/'+String(d.getMonth()+1).padStart(2,'0');}
  function verHtml(f){return '<dl class="bzFi-dl">'+CAMPOS.filter(function(c){return String(f[c[0]]||'').trim();}).map(function(c){return '<dt>'+c[1]+'</dt><dd>'+E(f[c[0]]).replace(/\n/g,'<br>')+'</dd>';}).join('')+'</dl>'+
    (f.atualizado_por?'<p class="sub bzFi-q">Atualizada por '+E(f.atualizado_por)+(quando(f.atualizado_em)?' em '+quando(f.atualizado_em):'')+(f.fonte?' · '+E(f.fonte):'')+'</p>':'');}
  function cardHtml(k,nome,g){
    var f=salva(k),ed=podeEd();
    if(!temDado(f)&&!ed)return '';
    var corpo=temDado(f)?verHtml(f):'<p class="sub">Sem ficha técnica desta casa ainda.'+(ficha(g).linhas.length?' Dá para começar com o que já veio de shows anteriores aqui.':'')+(ed?' <span class="rsLk">Toque para preencher.</span>':'')+'</p>';
    /* tocar na ficha edita (sem botão "Editar ficha") */
    if(ed)corpo='<div class="bzFi-ed tap" role="button" tabindex="0" data-tap title="'+(temDado(f)?'Editar ficha técnica da casa':'Preencher ficha técnica da casa')+'">'+corpo+'</div>';
    return '<div class="bzFicha" data-k="'+E(k)+'" data-n="'+E(nome)+'"><div class="sec">Ficha técnica da casa</div><div class="card bzFi-c">'+corpo+'</div></div>';
  }
  function grupo(k){return agrupar().find(function(x){return x.k===k;})||null;}
  function formHtml(k,dados,aviso){var f=salva(k);var base=dados||(temDado(f)?f:rascunho(grupo(k)));
    return CAMPOS.map(function(c){return '<label class="bzFi-l">'+c[1]+'<textarea rows="'+Math.min(6,Math.max(2,String(base[c[0]]||'').split('\n').length))+'" data-c="'+c[0]+'" maxlength="800">'+E(base[c[0]]||'')+'</textarea></label>';}).join('')+
      (aviso?'<p class="sub">'+E(aviso)+'</p>':!temDado(f)&&CAMPOS.some(function(c){return base[c[0]];})?'<p class="sub">Preenchido com o que veio de shows anteriores nesta casa. Confira antes de salvar.</p>':'')+
      '<p class="sub bzFi-m" role="status"></p><div class="bzFi-bt"><button type="button" class="btn bzFi-ok">Salvar ficha</button><button type="button" class="btn sec bzFi-x">Cancelar</button></div>';}
  function redesenhar(){document.querySelectorAll('.bzFicha').forEach(function(el){var k=el.dataset.k,n=el.dataset.n;var h=cardHtml(k,n,grupo(k));if(!h){el.remove();return;}var tmp=document.createElement('div');tmp.innerHTML=h;el.replaceWith(tmp.firstChild);});}
  window.bzFichaSalvar=function(k,nome,dados,fonte){
    return api('casa_ficha_salvar',{chave:k,nome:nome,ficha:dados,fonte:fonte||''}).then(function(j){
      var L=fichas().filter(function(f){return f.chave!==k;});L.push(j.ficha);localStorage.setItem('bzd_fichas',JSON.stringify(L));redesenhar();return j.ficha;});
  };
  /* cliques nos cartões da ficha (casa e aba Técnica do show) */
  document.addEventListener('click',function(e){
    var b=e.target.closest&&e.target.closest('.bzFi-ed,.bzFi-ok,.bzFi-x');if(!b)return;var box=b.closest('.bzFicha');if(!box)return;var c=box.querySelector('.bzFi-c');
    if(b.classList.contains('bzFi-ed')){c.innerHTML=formHtml(box.dataset.k);var t=c.querySelector('textarea');if(t)t.focus();return;}
    if(b.classList.contains('bzFi-x')){redesenhar();return;}
    var d={};c.querySelectorAll('textarea').forEach(function(t){d[t.dataset.c]=t.value.trim();});var m=c.querySelector('.bzFi-m');
    b.disabled=true;b.textContent='Conferindo…';
    /* a IA confere a ficha antes de salvar (nomes de equipamento, uma coisa por linha, cada coisa no campo certo) */
    var rot={};CAMPOS.forEach(function(x){rot[x[0]]=x[1];});var ant=salva(box.dataset.k)||{};
    var mudou=CAMPOS.some(function(x){return (d[x[0]]||'')!==String(ant[x[0]]||'').trim();});
    (typeof window.bzIA==='function'&&mudou?window.bzIA({tipo:'ficha',campos:d,rotulos:rot,contexto:'Casa: '+box.dataset.n}):Promise.resolve({campos:d})).then(function(r){
    if(!r){b.disabled=false;b.textContent='Salvar ficha';return;}CAMPOS.forEach(function(x){if(x[0] in r.campos)d[x[0]]=String(r.campos[x[0]]).trim();});b.textContent='Salvando…';
    return window.bzFichaSalvar(box.dataset.k,box.dataset.n,d,'').then(function(){var n=document.querySelector('.bzFicha[data-k="'+CSS.escape(box.dataset.k)+'"] .bzFi-c');if(n&&window.bzFita)bzFita(n,'cola');})
      ;}).catch(function(er){b.disabled=false;b.textContent='Salvar ficha';if(m)m.textContent=er instanceof TypeError?'Sem internet agora. Tente de novo quando o sinal voltar.':'Não consegui salvar: '+er.message;});
  });
  /* aba Técnica do show: a ficha da casa no topo */
  window.bzFichaCard=function(s){var k=chave(s);if(!k||k.length<2)return '';return cardHtml(k,nomeCasa(s),grupo(k));};
  window.bzFichaDe=function(s){var f=salva(chave(s));return temDado(f)?f:null;};
  window.bzCasaChave=chave;window.bzCasaNome=nomeCasa;
  addEventListener('bzfichas',redesenhar);

  /* estado do show (para a Viagem: só aparece quando o show é fora do DF) */
  window.bzUfShow=function(s){return s?ufCasa({shows:[s]}):'';};
  /* bloco "Casa de show" no Resumo do show: só informação real de shows anteriores na mesma casa */
  window.bzCasaResumo=function(s){
    var k=chave(s);if(!k||k.length<2)return '';var g=agrupar().find(function(x){return x.k===k;});if(!g||/\/[A-Z]{2}$/.test(g.nome))return '';
    var f=ficha(g),ant=g.shows.filter(function(x){return x.id!==s.id&&x.data<s.data&&String(x.status||'').toUpperCase()!=='EXCLUIDO';});
    var n=g.shows.filter(function(x){return String(x.status||'').toUpperCase()!=='EXCLUIDO';}).length;
    var cs=contatosDe(g).filter(function(c){return c.papel==='Técnico da casa';}).slice(0,2);
    var fs=salva(k);if(temDado(fs))f={linhas:CAMPOS.filter(function(c){return String(fs[c[0]]||'').trim();}).map(function(c){return c[1]+': '+String(fs[c[0]]).replace(/\n/g,' · ');})};
    /* o que este show traz da casa (lista do contratante, formulário, anotações): o mesmo bloco do roteiro */
    var ns=window.bzCasaRoteiro?bzCasaRoteiro(s):[],doShow=ns.filter(function(l){return !/\(ficha da casa\)$/.test(l);});
    var lista=ns.length?ns:f.linhas.slice(0,6),rot=ns.length?'Equipamentos e informações da casa':(temDado(fs)?'Da ficha da casa':'De shows anteriores aqui');
    var kk=E(k).replace(/'/g,"\\'"),ed=podeEd()&&doShow.length&&!jaNaFicha(fs,doShow);
    return '<div class="sec">Casa de show</div><div class="card rsCasa"><div class="rsCn">'+E(g.nome)+'</div>'+
      '<div class="sub">'+(n===1?'1 show da banda aqui':n+' shows da banda aqui')+(ant[0]?' · último em '+dtc(ant[0].data):' · primeira vez')+'</div>'+
      (lista.length?'<div class="rsCt">'+rot+'</div><div class="rsCl">'+lista.map(function(l){return '<div>'+E(l)+'</div>';}).join('')+'</div>':'<div class="sub" style="margin-top:6px">Ainda sem equipamentos da casa neste show.</div>')+
      (cs.length?'<div class="sub" style="margin-top:6px">'+cs.map(function(c){return 'Técnico da casa: '+E(c.nome)+(c.tel?' · '+E(c.tel):'');}).join('<br>')+'</div>':'')+
      '<div class="rsCb">'+(ed?'<button type="button" class="mini" onclick="bzFichaDoShow(\''+E(s.id).replace(/'/g,"\\'")+'\')">📌 Guardar na ficha da casa</button>':'')+
      '<button type="button" class="mini" onclick="aba(\'contatos\');bzAbrirCasa(\''+kk+'\');scrollTo(0,0)">Ver a ficha da casa <span aria-hidden="true">›</span></button></div></div>';
  };
  /* Dados da casa para o bloco "Casa de show" do Resumo (16/12): nome, histórico, técnicos da casa e o que a ficha
     guarda que o show não trouxe. Não desenha nada: o Resumo monta tudo num bloco só. */
  window.bzCasaInfo=function(s){
    var k=chave(s);if(!k||k.length<2)return null;var g=agrupar().find(function(x){return x.k===k;});if(!g||/\/[A-Z]{2}$/.test(g.nome))return null;
    var ant=g.shows.filter(function(x){return x.id!==s.id&&x.data<s.data&&String(x.status||'').toUpperCase()!=='EXCLUIDO';});
    var n=g.shows.filter(function(x){return String(x.status||'').toUpperCase()!=='EXCLUIDO';}).length;
    var fs=salva(k),ns=window.bzCasaRoteiro?bzCasaRoteiro(s):[],doShow=ns.filter(function(l){return !/\(ficha da casa\)$/.test(l);});
    var daFicha=ns.filter(function(l){return /\(ficha da casa\)$/.test(l);}).map(function(l){return l.replace(/\s*\(ficha da casa\)$/,'');});
    if(!doShow.length&&!daFicha.length&&!temDado(fs)){var f=ficha(g);daFicha=(f.linhas||[]).slice(0,4);}
    return {k:k,nome:g.nome,n:n,ultimo:ant[0]?dtc(ant[0].data):'',temFicha:temDado(fs),daFicha:daFicha,
      guardar:podeEd()&&doShow.length>0&&!jaNaFicha(fs,doShow),
      tecnicos:contatosDe(g).filter(function(c){return c.papel==='Técnico da casa';}).slice(0,2)};
  };
  /* linhas do show -> campos da ficha (PA, Mesa, Monitores, Outros); energia nunca entra */
  function doShowFicha(L){var o={pa:'',mesa:'',monitores:'',outros:''};
    L.forEach(function(l){if(/\(ficha da casa\)$/.test(l)||/(gerador|energia|voltagem|kva)/i.test(l))return;
      var k=/^\s*p\.?a\.?\b/i.test(l)?'pa':/^\s*mesa de som\b|^\s*mesa\b(?! de luz)/i.test(l)&&!BZD_CAT.ehMesaLuz(l.replace(/^[^:]*:/,''))?'mesa':/^\s*(monitor|side fill|in.?ear|spots?\b)/i.test(l)?'monitores':'outros';
      var v=k==='pa'?l.replace(/^\s*p\.?a\.?\s*:\s*/i,''):k==='mesa'?l.replace(/^\s*mesa( de som)?\s*:\s*/i,''):k==='monitores'?l.replace(/^\s*monitor(es)?\s*:\s*/i,'').trim():l.trim();
      o[k]=o[k]?o[k]+'\n'+v:v;});
    return o;}
  function jaNaFicha(f,L){if(!temDado(f))return false;var t=CAMPOS.map(function(c){return String(f[c[0]]||'');}).join('\n').toLowerCase();
    var d=doShowFicha(L);return CAMPOS.every(function(c){return String(d[c[0]]||'').split('\n').every(function(x){return !x.trim()||t.indexOf(x.trim().toLowerCase())>=0;});});}
  /* "Guardar na ficha da casa": abre o formulário da ficha (aba Técnica) já com o que este show trouxe, para conferir e salvar */
  window.bzFichaDoShow=function(id){
    var s=lista().find(function(x){return x.id===id;});if(!s||!window.bzCasaRoteiro)return;
    var k=chave(s),f=salva(k)||{},d=doShowFicha(bzCasaRoteiro(s)),base={};
    CAMPOS.forEach(function(c){var a=String(f[c[0]]||'').trim(),b=String(d[c[0]]||'').split('\n').filter(function(x){return x.trim()&&a.toLowerCase().indexOf(x.trim().toLowerCase())<0;}).join('\n');base[c[0]]=a&&b?a+'\n'+b:(a||b);});
    if(typeof shAba==='function')shAba('tec');
    setTimeout(function(){var box=document.querySelector('#shTec .bzFicha[data-k="'+CSS.escape(k)+'"]');if(!box)return;var c=box.querySelector('.bzFi-c');
      c.innerHTML=formHtml(k,base,'Preenchido com o que veio deste show'+(temDado(f)?', somado ao que a ficha já tinha':'')+'. Confira antes de salvar.');
      box.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});var t=c.querySelector('textarea');if(t)t.focus({preventScroll:true});},60);
  };
  /* busca geral: abre a ficha de uma casa (k) ou volta para a lista de contatos (k vazio) */
  window.bzAbrirCasa=function(k){modo=k?'casas':'contatos';aberta=k||null;aplicar();if(window.bzMudou)bzMudou();};
  /* voltar do celular (voltar.js): qual lista ou ficha de casa está aberta, e voltar para ela */
  window.bzCasaEstado=function(){return {m:modo,k:aberta};};
  window.bzCasaIr=function(m,k){if(m===modo&&(k||null)===aberta)return;modo=m;aberta=k||null;aplicar();};
  new MutationObserver(function(){if(!tela.classList.contains('hide')){barra();if(modo==='casas'&&!document.querySelector('#bzCasas > *'))desenhar();}}).observe(tela,{attributes:true,attributeFilter:['class']});
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',barra);else barra();
})();
