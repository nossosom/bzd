(function(){
  var API=BZD.API;
  var q=new URLSearchParams(location.search),SID=q.get('s')||'',TK=q.get('t')||'';
  var app=document.getElementById('app');
  function esc(s){return BZD.esc(s)}
  function fcs(t){return String(t).split("").map(function(c){return '<span class="fc">'+esc(c)+'</span>';}).join("");}
  function api(acao,d){return BZD.chamar('bzd',acao,Object.assign({show_id:SID,t:TK},d||{}),{semCodigo:true});}
  function erro(m){app.innerHTML='<div class="marca">BENZADEUS</div><p class="sub">Confirmação técnica do show</p><div class="ok"><h2>Não deu para abrir</h2><p>'+esc(m)+'</p></div>';}
  if(!SID||!TK){erro('Link incompleto. Peça um novo link para a produção.');return;}
  var ITENS=BZD_CAT.formulario(); // catálogo único: agenda/catalogo.js
  function campo(id,rot,ph,tipo,ajuda){return '<div class="fld"><label for="'+id+'">'+rot+(ajuda?'<small>'+ajuda+'</small>':'')+'</label><input id="'+id+'" name="'+id+'" '+(tipo?'inputmode="'+tipo+'"':'')+' placeholder="'+esc(ph||'')+'" autocomplete="off"></div>';}
  function monta(s,J){J=J||{};var FA=J.falta||[],OK=J.ok||[];
    var d=new Date(s.data+'T12:00:00'),DS=['dom','seg','ter','qua','qui','sex','sáb'],MES=['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
    function dm(iso){var x=new Date(iso);return isNaN(x)?'':String(x.getDate()).padStart(2,'0')+'/'+String(x.getMonth()+1).padStart(2,'0');}
    function resumo(){
      return '<section class="faltaBox" aria-labelledby="faltaT">'+(FA.length?'<h2 id="faltaT">Falta da sua parte</h2><ul class="fl">'+FA.map(function(x){return '<li><button type="button" data-ir="'+esc(x.k)+'">'+esc(x.n)+'</button></li>';}).join('')+'</ul>':'<h2 id="faltaT">Nada falta da sua parte</h2><p>Se algo mudar, é só corrigir abaixo e enviar de novo.</p>')+
        (J.respondido?'<p class="resp">Você respondeu em '+esc(dm(J.respondido))+'. A produção está conferindo.</p>':'')+'</section>'+
        (OK.length?'<details class="ja"><summary>Já combinado ('+OK.length+')</summary><ul>'+OK.map(function(x){return '<li>'+esc(x)+'</li>';}).join('')+'</ul></details>':'');
    }
    app.innerHTML='<div class="marca">BENZADEUS</div><p class="sub">Confirmação técnica do show</p>'+
      '<div class="show"><span class="fita"><b>'+fcs(String(d.getDate()).padStart(2,'0'))+'</b><i>'+fcs(DS[d.getDay()])+'</i></span><div><h1>'+esc(s.titulo)+'</h1><p>'+d.getDate()+' de '+MES[d.getMonth()]+' de '+d.getFullYear()+'</p></div></div>'+
      resumo()+'<p class="intro">Preencha o que souber; o que não souber, deixe em branco.</p>'+
      '<div class="prog" aria-hidden="true"><i id="pg"></i></div><form id="f" novalidate>'+
      '<fieldset><legend>Horários</legend><p class="gt">Passagem de som</p><div class="duas hr">'+campo('passagem_ini','Início','16h')+campo('passagem_fim','Fim','17h')+'</div><p class="gt">Show</p><div class="duas hr">'+campo('inicio','Início','21h')+campo('fim','Fim','23h')+'</div></fieldset>'+
      '<fieldset><legend>Local</legend>'+campo('endereco','Endereço completo','Rua, número, bairro, cidade')+'<div class="duas">'+campo('ct_nome','Técnico da casa','Nome')+campo('ct_tel','Telefone','(61) 9…','tel')+'</div></fieldset>'+
      '<fieldset><legend>O que a casa tem</legend>'+campo('palco','Tamanho do palco','Ex.: 8 x 6 m, altura 1,2 m')+campo('pa','PA (sistema de som)','Marca e modelo')+campo('mesa','Mesa de som','Ex.: Yamaha CL5, Behringer X32')+
        ITENS.map(function(it){return '<div class="it" data-k="'+it[0]+'"><span>'+it[1]+'</span><span class="sn" role="group" aria-label="'+esc(it[1])+'"><button type="button" data-v="sim" aria-pressed="false">Sim</button><button type="button" data-v="nao" aria-pressed="false">Não</button></span>'+(it[2]?'<div class="det" data-for="'+it[0]+'"><input name="'+it[2]+'" placeholder="'+esc(it[3])+'" aria-label="'+esc(it[3])+'"></div>':'')+'</div>';}).join('')+
        campo('mesa_luz','Mesa de luz','Marca e modelo')+'</fieldset>'+
      '<fieldset class="obsf"><legend>Observações</legend><label for="obs" class="vh">Observações</label><textarea id="obs" name="obs" placeholder="Algo que a gente precisa saber?"></textarea></fieldset>'+
      '<p class="msg" id="msg" role="status"></p></form>'+
      '<div class="barra"><div class="in"><button class="btn" id="env" type="button">Enviar para a produção</button></div></div>';
    var f=document.getElementById('f');
    function alvo(k){var el=document.getElementById(k);if(el)return el.closest('.fld')||el;return f.querySelector('.it[data-k="'+k+'"]');}
    FA.forEach(function(x){var a=alvo(x.k);if(a)a.classList.add('falta');});
    app.querySelectorAll('[data-ir]').forEach(function(b){b.addEventListener('click',function(){var a=alvo(b.dataset.ir);if(!a)return;a.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'center'});var i=a.querySelector('input,button');if(i)setTimeout(function(){i.focus({preventScroll:true});},350);});});
    if(s.inicio)f.inicio.value=s.inicio;if(s.fim)f.fim.value=s.fim;if(s.local)f.endereco.value=s.local;
    var SN={};
    f.querySelectorAll('fieldset').forEach(function(fs){var lg=fs.querySelector('legend');var c=document.createElement('span');c.className='cnt';lg.appendChild(c);});
    function vib(ms){try{navigator.vibrate&&navigator.vibrate(ms);}catch(e){}}
    function conta(){
      var tot=0,ch=0;
      f.querySelectorAll('fieldset').forEach(function(fs){
        var n=0,c=0;
        fs.querySelectorAll('.fld input').forEach(function(i){n++;var v=!!i.value.trim();if(v)c++;i.closest('.fld').classList.toggle('ok',v);});
        fs.querySelectorAll('.it').forEach(function(r){n++;if(SN[r.dataset.k])c++;});
        var el=fs.querySelector('legend .cnt');var tx=c+'/'+n;if(el.textContent!==tx){el.textContent=tx;el.classList.remove('pop');void el.offsetWidth;el.classList.add('pop');}
        el.style.display=n?'':'none';el.classList.toggle('cheio',c===n&&n>0);tot+=n;ch+=c;});
      document.getElementById('pg').style.width=(tot?Math.round(ch/tot*100):0)+'%';
      var be=document.getElementById('env');if(be)be.classList.toggle('vivo',ch>0);
    }
    f.addEventListener('input',conta);
    f.querySelectorAll('.it').forEach(function(row){var k=row.dataset.k;row.querySelectorAll('.sn button').forEach(function(b){b.addEventListener('click',function(){var v=SN[k]===b.dataset.v?'':b.dataset.v;SN[k]=v;row.querySelectorAll('.sn button').forEach(function(o){o.setAttribute('aria-pressed',String(o.dataset.v===v));});row.querySelector('.sn').dataset.v=v;row.classList.remove('flash');void row.offsetWidth;row.classList.add('flash');conta();var det=row.querySelector('.det');if(det)det.classList.toggle('on',v==='sim');vib(8);});});});conta();
    document.getElementById('env').addEventListener('click',function(){
      var b=this,msg=document.getElementById('msg');var r={};
      [].forEach.call(f.elements,function(el){if(el.name)r[el.name]=el.value;});
      Object.keys(SN).forEach(function(k){if(SN[k])r[k]=SN[k];});
      var algum=Object.keys(r).some(function(k){return String(r[k]).trim();});
      if(!algum){msg.textContent='Preencha pelo menos um campo.';return;}
      b.disabled=true;b.textContent='Enviando…';msg.textContent='';
      api('form_enviar',{resp:r}).then(function(){
        scrollTo(0,0);
        vib([20,40,20]);setTimeout(confete,250);var fx=document.createElement('i');fx.className='fxCola';document.body.appendChild(fx);requestAnimationFrame(function(){fx.classList.add('on')});setTimeout(function(){fx.remove()},600);app.innerHTML='<div class="marca">BENZADEUS</div><div class="ok"><svg viewBox="0 0 90 90" aria-hidden="true"><circle cx="45" cy="45" r="40"/><path d="M27 46l12 12 24-26"/></svg><h2>Recebido, obrigado!</h2><p>A produção do Benzadeus já recebeu as informações. Se algo mudar, é só abrir este link de novo e enviar outra vez.</p></div>';
      }).catch(function(e){b.disabled=false;b.textContent='Enviar para a produção';msg.textContent=e.message||'Não consegui enviar. Tente de novo.';});
    });
  }
  function confete(){if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;var cores=['#ffd60a','#ffd60a','#8f8f8a','#ffd60a'];for(var i=0;i<36;i++){var c=document.createElement('i');c.className='confete';c.style.background=cores[i%4];c.style.setProperty('--x',(Math.random()*320-160)+'px');c.style.setProperty('--y',(Math.random()*340+120)+'px');c.style.setProperty('--r',(Math.random()*720-360)+'deg');c.style.animationDelay=(Math.random()*.15)+'s';document.body.appendChild(c);setTimeout(function(x){return function(){x.remove();};}(c),1800);}}
  api('form_ver').then(function(j){monta(j.show,j);}).catch(function(e){erro(e.message);});
})();
