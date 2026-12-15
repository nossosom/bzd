/* Rider com IA: dados do rider no banco + editor por IA (Gemini) */
(function(){
  var API='https://axbpgfktzmjtlntdhape.supabase.co/functions/v1/bzd';
  var COD=null;try{COD=localStorage.getItem('bzd_cod')}catch(e){}
  if(!COD)return;
  var PODE=false,PROP=null,PEDIDO='',ARQS=[];
  function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
  function api(acao,d){return fetch(API,{method:'POST',headers:{'Content-Type':'text/plain'},body:JSON.stringify(Object.assign({acao:acao,codigo:COD},d||{}))}).then(function(r){return r.json()}).then(function(j){if(j.erro)throw new Error(j.erro);return j})}
  function atual(){return {input:INPUT,output:OUTPUT,bandejas:BANDEJAS,resumo:RESUMO}}
  function redesenha(){['renderInput','renderBandejas','renderOutput','renderRider'].forEach(function(f){try{if(typeof window[f]==='function')window[f]();else eval(f+'()')}catch(e){}})}
  function aplica(d){if(!d)return;INPUT=d.input;OUTPUT=d.output;BANDEJAS=d.bandejas;RESUMO=d.resumo;redesenha()}
  try{var c=JSON.parse(localStorage.getItem('bzd_rider')||'null');if(c&&c.input)aplica(c)}catch(e){}

  function carregar(){return api('rider_get').then(function(j){
    if(j.rider&&j.rider.dados){aplica(j.rider.dados);try{localStorage.setItem('bzd_rider',JSON.stringify(j.rider.dados))}catch(e){}ATU=j.rider}
    else if(PODE){return api('rider_salvar',{dados:atual(),resumo:'Versão inicial (rider 21/11/2026)'}).then(carregar)}
  }).catch(function(){})}
  var ATU=null;

  api('login').then(function(j){PODE=j.papel==='admin'||((j.perm||{}).rider||0)>=2;carregar();if(PODE)botao()}).catch(function(){});

  /* ---------- interface ---------- */
  var css=document.createElement('style');css.textContent=
  '#iaFab{position:fixed;right:14px;bottom:calc(92px + env(safe-area-inset-bottom));z-index:9000;background:var(--dest);color:var(--destTx);border:0;border-radius:4px;padding:12px 16px;font:800 15px Arquivo,system-ui;box-shadow:0 6px 18px rgba(0,0,0,.5);display:none}'+
  '#iaSh{position:fixed;inset:0;z-index:10050;background:rgba(0,0,0,.6);display:none;align-items:flex-end;justify-content:center}'+
  '#iaSh .bx{width:100%;max-width:640px;max-height:94vh;overflow:auto;background:var(--sup);border:1px solid rgba(255,214,10,.45);border-radius:20px 20px 0 0;padding:16px 14px calc(16px + env(safe-area-inset-bottom));color:var(--tx1);font:15px Arquivo,system-ui}'+
  '#iaSh h3{margin:0 0 6px;font:400 22px Marcador,sans-serif;color:var(--destL)}'+
  '#iaSh textarea{width:100%;box-sizing:border-box;min-height:96px;background:var(--fundo);color:var(--tx1);border:1px solid var(--linha);border-radius:12px;padding:10px;font:15px Arquivo,system-ui}'+
  '#iaSh .bt{border:0;border-radius:12px;padding:12px 14px;font:700 15px Arquivo,system-ui;cursor:pointer}'+
  '#iaSh .pri{background:var(--dest);color:var(--destTx);border-radius:4px;box-shadow:0 2px 0 #b39600}#iaSh .sec{background:var(--sup2);color:var(--tx1);border:1px solid var(--linha)}'+
  '#iaSh .row{display:flex;gap:8px;margin-top:10px;flex-wrap:wrap}#iaSh .row .bt{flex:1}'+
  '#iaSh .ex{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0}#iaSh .ex button{background:var(--sup2);color:var(--tx2);border:1px solid var(--linha);border-radius:999px;padding:6px 10px;font:13px Arquivo,system-ui}'+
  '#iaSh .dg{margin-top:12px;border-top:1px solid var(--linha);padding-top:10px}#iaSh .dg b{color:var(--destL)}'+
  '#iaSh .ad{color:var(--okc)}#iaSh .rm{color:#ff7a7a;text-decoration:line-through}#iaSh .md{color:#7fb2ff}'+
  '#iaSh .li{padding:6px 0;border-bottom:1px solid color-mix(in srgb,var(--tx1) 6%,transparent);font-size:14px}'+
  '#iaSh .sub{color:var(--tx2);font-size:13px}#iaSh .ax{display:inline-flex;gap:6px;align-items:center;background:var(--sup2);border-radius:8px;padding:4px 8px;margin:4px 4px 0 0;font-size:13px}'+
  '#iaSh .sp{display:inline-block;width:14px;height:14px;border:2px solid var(--fundo);border-top-color:transparent;border-radius:50%;animation:iasp .8s linear infinite;vertical-align:-2px;margin-right:6px}@keyframes iasp{to{transform:rotate(360deg)}}';
  document.head.appendChild(css);

  function viewAtual(){var v=document.querySelector('section.view.on, section.view.active, section.view:not([hidden]):not(.hide)');var ids=['v-rider','v-input','v-output','v-bandejas'];for(var i=0;i<ids.length;i++){var e=document.getElementById(ids[i]);if(e&&e.offsetParent!==null&&e.getBoundingClientRect().height>0)return ids[i]}return null}
  function botao(){
    var b=document.createElement('button');b.id='iaFab';b.type='button';b.textContent='🤖 Editar com IA';b.onclick=abrir;document.body.appendChild(b);
    var sh=document.createElement('div');sh.id='iaSh';sh.onclick=function(e){if(e.target===sh)fechar()};sh.innerHTML='<div class="bx" id="iaBx"></div>';document.body.appendChild(sh);
    setInterval(function(){b.style.display=(viewAtual()&&document.getElementById('iaSh').style.display!=='flex')?'block':'none'},400);
  }
  function fechar(){document.getElementById('iaSh').style.display='none'}
  var EXS={'v-input':['Troca o mic do surdo por Beta 52','Adiciona canal 39: violão reserva, DI, linha','Passa o tantan para SM57 com clamp'],'v-output':['Adiciona via 14: in ear do roadie','Muda a via 9 para in ear'],'v-bandejas':['Coloca o OFF ROADIE 1 na bandeja 1','Reorganiza as bandejas por posição no palco'],'v-rider':['Atualiza o gerador para 180 kVA','Adiciona 2 pedestais pequenos no backline','Compare com o rider da casa (anexe foto/PDF)']};
  function abrir(){
    var v=viewAtual()||'v-rider';PROP=null;ARQS=[];
    var bx=document.getElementById('iaBx');
    bx.innerHTML='<h3>🤖 Editar o rider com IA</h3><div class="sub">Diga o que mudar no rider, input list, output ou bandejas. A IA mostra as mudanças antes de aplicar.</div>'+
      '<div class="ex">'+(EXS[v]||EXS['v-rider']).map(function(x){return '<button type="button">'+esc(x)+'</button>'}).join('')+'</div>'+
      '<textarea id="iaTx" placeholder="Ex.: troca o mic do bumbo por Beta 91, e coloca o canal 39 como violão reserva"></textarea>'+
      '<input type="file" id="iaArq" accept="image/*,application/pdf" multiple style="display:none"><div id="iaAx"></div>'+
      '<div class="row"><button class="bt sec" type="button" id="iaAnx">📎 Foto / PDF</button><button class="bt pri" type="button" id="iaGo">Pedir à IA</button></div>'+
      '<div id="iaRes"></div><div class="row"><button class="bt sec" type="button" id="iaHist">🕘 Histórico</button><button class="bt sec" type="button" id="iaFecha">Fechar</button></div>'+
      '<div class="sub" id="iaUlt" style="margin-top:8px">'+(ATU?('Última mudança: '+esc(ATU.atualizado_por||'')+' em '+new Date(ATU.atualizado_em).toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})):'')+'</div>';
    bx.querySelectorAll('.ex button').forEach(function(x){x.onclick=function(){var t=document.getElementById('iaTx');t.value=x.textContent;t.focus()}});
    document.getElementById('iaAnx').onclick=function(){document.getElementById('iaArq').click()};
    document.getElementById('iaArq').onchange=function(){lerArqs(this.files);this.value=''};
    document.getElementById('iaGo').onclick=pedir;
    document.getElementById('iaHist').onclick=hist;
    document.getElementById('iaFecha').onclick=fechar;
    document.getElementById('iaSh').style.display='flex';
  }
  function lerArqs(fs){Array.prototype.slice.call(fs,0,4).forEach(function(f){if(f.size>9e6){alert(f.name+': arquivo grande demais (máx. 9 MB)');return}var r=new FileReader();r.onload=function(){ARQS.push({nome:f.name,mime:f.type||'image/jpeg',b64:String(r.result).split(',')[1]});desArqs()};r.readAsDataURL(f)})}
  function desArqs(){document.getElementById('iaAx').innerHTML=ARQS.map(function(a,i){return '<span class="ax">'+(/pdf/.test(a.mime)?'📄':'🖼️')+' '+esc(a.nome)+' <a href="#" data-i="'+i+'" style="color:#ff7a7a;text-decoration:none">✕</a></span>'}).join('');document.querySelectorAll('#iaAx a').forEach(function(a){a.onclick=function(e){e.preventDefault();ARQS.splice(+a.dataset.i,1);desArqs()}})}
  function pedir(){
    var t=document.getElementById('iaTx').value.trim();if(!t&&!ARQS.length){document.getElementById('iaTx').focus();return}
    PEDIDO=t;var b=document.getElementById('iaGo');b.disabled=true;b.innerHTML='<span class="sp"></span>Pensando…';
    var res=document.getElementById('iaRes');res.innerHTML='';
    api('rider_ia',{pedido:t,imagens:ARQS.map(function(a){return{mime:a.mime,b64:a.b64}}),atual:atual()}).then(function(j){
      b.disabled=false;b.textContent='Pedir à IA';PROP=j.dados;mostra(j)
    }).catch(function(e){b.disabled=false;b.textContent='Pedir à IA';res.innerHTML='<div class="dg" style="color:#ff7a7a">Não deu certo: '+esc(e.message)+'</div>'})
  }
  function k(x){return JSON.stringify(x)}
  function difLista(nome,a,b,chave,fmt){
    var A={},B={},o=[];(a||[]).forEach(function(r){A[chave(r)]=r});(b||[]).forEach(function(r){B[chave(r)]=r});
    Object.keys(B).forEach(function(c){if(!A[c])o.push('<div class="li ad">+ '+esc(fmt(B[c]))+'</div>');else if(k(A[c])!==k(B[c]))o.push('<div class="li md">✎ '+esc(fmt(A[c]))+'<br>→ '+esc(fmt(B[c]))+'</div>')});
    Object.keys(A).forEach(function(c){if(!B[c])o.push('<div class="li rm">− '+esc(fmt(A[c]))+'</div>')});
    return o.length?'<div class="dg"><b>'+nome+'</b>'+o.join('')+'</div>':''
  }
  function difResumo(a,b){
    var N={pa_texto:'P.A. (texto)',pa:'P.A. & Consoles',palco:'Palco · Energia · Efeitos',backline:'Backline',luz_texto:'Luz (texto)',luz:'Luz',diretrizes:'Diretrizes',contatos:'Contatos'};var o='';
    Object.keys(N).forEach(function(x){var va=(a||{})[x],vb=(b||{})[x];if(k(va)===k(vb))return;
      if(Array.isArray(va)||Array.isArray(vb)){var f=function(r){return Array.isArray(r)?r.join(' · '):String(r)};o+=difLista(N[x],va,vb,f,f)}
      else o+='<div class="dg"><b>'+N[x]+'</b><div class="li rm">'+esc(va)+'</div><div class="li ad">'+esc(vb)+'</div></div>'});
    return o
  }
  function mostra(j){
    var res=document.getElementById('iaRes');var a=atual(),d=j.dados;var h='';
    if(j.resposta)h+='<div class="dg">'+esc(j.resposta).replace(/\n/g,'<br>')+'</div>';
    if(d){
      var df=difLista('Input list',a.input,d.input,function(r){return 'ch'+r[0]},function(r){return 'CH '+r[0]+' · '+r[1]+' · '+r[2]+' · '+r[3]+' · '+r[4]})+
        difLista('Output',a.output,d.output,function(r){return 'v'+r[0]},function(r){return 'Via '+r[0]+' · '+r[1]+' · '+r[2]})+
        difLista('Bandejas',(a.bandejas||[]).map(function(b){return [b.nome,b.ch.map(function(c){return c[0]+' ('+c[1]+')'}).join(', ')]}),(d.bandejas||[]).map(function(b){return [b.nome,b.ch.map(function(c){return c[0]+' ('+c[1]+')'}).join(', ')]}),function(r){return r[0].split('·')[0].trim()},function(r){return r[0]+': '+r[1]})+
        difResumo(a.resumo,d.resumo);
      if(!df){h+='<div class="dg sub">A IA não mudou nada no rider.</div>';PROP=null}
      else h+='<div class="dg"><b>O que vai mudar</b></div>'+df+'<div class="row"><button class="bt sec" type="button" id="iaNao">Descartar</button><button class="bt pri" type="button" id="iaSim">✅ Aplicar no rider</button></div>';
    } else if(!j.resposta) h+='<div class="dg sub">A IA não sugeriu mudanças. Tente explicar de outro jeito.</div>';
    res.innerHTML=h;
    var s=document.getElementById('iaSim');if(s)s.onclick=salvar;
    var n=document.getElementById('iaNao');if(n)n.onclick=function(){PROP=null;res.innerHTML=''};
    res.scrollIntoView({behavior:'smooth',block:'start'})
  }
  function salvar(){
    if(!PROP)return;var b=document.getElementById('iaSim');b.disabled=true;b.innerHTML='<span class="sp"></span>Salvando…';
    var mud=[].slice.call(document.querySelectorAll('#iaRes .li')).length;
    api('rider_salvar',{dados:PROP,pedido:PEDIDO,resumo:PEDIDO.slice(0,300)||'Ajuste pela IA'}).then(function(){
      aplica(PROP);try{localStorage.setItem('bzd_rider',JSON.stringify(PROP))}catch(e){}PROP=null;
      document.getElementById('iaRes').innerHTML='<div class="dg" style="color:var(--okc)">✅ Rider atualizado ('+mud+(mud===1?' mudança':' mudanças')+'). A equipe já vê a versão nova.</div>';
      document.getElementById('iaTx').value='';ARQS=[];desArqs();carregar()
    }).catch(function(e){b.disabled=false;b.textContent='✅ Aplicar no rider';alert('Não salvou: '+e.message)})
  }
  function hist(){
    var res=document.getElementById('iaRes');res.innerHTML='<div class="dg sub">Carregando histórico…</div>';
    api('rider_hist').then(function(j){
      var l=j.hist||[];res.innerHTML='<div class="dg"><b>Histórico de versões</b>'+(l.length?l.map(function(h,i){return '<div class="li">'+new Date(h.quando).toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',year:'2-digit',hour:'2-digit',minute:'2-digit'})+' · '+esc(h.autor||'')+'<br><span class="sub">'+esc(h.resumo||h.pedido||'')+'</span>'+(i===0?' <span class="sub">(atual)</span>':'<br><button class="bt sec" type="button" data-id="'+h.id+'" style="margin-top:6px;padding:8px 12px">↩︎ Voltar para esta versão</button>')+'</div>'}).join(''):'<div class="sub">Nada ainda.</div>')+'</div>';
      res.querySelectorAll('button[data-id]').forEach(function(b){b.onclick=function(){if(!confirm('Voltar o rider para esta versão?'))return;b.disabled=true;b.textContent='Voltando…';api('rider_restaurar',{id:+b.dataset.id}).then(function(){return carregar()}).then(hist).catch(function(e){alert(e.message)})}})
    }).catch(function(e){res.innerHTML='<div class="dg" style="color:#ff7a7a">'+esc(e.message)+'</div>'})
  }
})();
