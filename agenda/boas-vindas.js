/* BZD — boas-vindas no primeiro acesso (dez/2026): um cartão no topo do Início, uma vez por pessoa.
   Diz em duas linhas o que aquele perfil encontra no app e deixa ligar o aviso das 9h e instalar o ícone ali mesmo.
   O admin não vê (é quem convida); no "ver como" o admin vê o cartão da pessoa, e fechar não grava nada. */
(function(){
  var home=document.getElementById('v-home');if(!home)return;
  var eu=BZD.J('bzd_eu',null)||{};
  var como=!!(window.bzComo&&bzComo());
  if(!eu.nome||(!como&&eu.papel==='admin'))return;
  var K='bzd_bv_'+(eu.id||eu.nome);
  try{if(!como&&localStorage.getItem(K))return;}catch(e){}
  var esc=BZD.esc,pf=eu.perfil||'';
  var nome=String(eu.nome).replace(/\([^)]*\)/g,' ').trim().split(/\s+/)[0]||'';
  var TX={
    palco:'No dia do show, o Início mostra o roteiro de hoje: horários, endereço com Waze, hotel, transporte e os contatos da casa. Todos os shows ficam na Agenda.',
    tecnica:'No dia do show, o Início mostra o roteiro de hoje: horários, endereço com Waze, os equipamentos da casa e os contatos da técnica. Todos os shows ficam na Agenda.',
    videomaker:'Os posts de cada dia ficam em Mídia social, logo aqui embaixo. No dia do show, o Início também mostra horários, endereço e contatos da casa.'
  };
  var tx=pf==='videomaker'?TX.videomaker:/^(tecnica|producao)$/.test(pf)?TX.tecnica:TX.palco;
  var inst=!(window.matchMedia('(display-mode: standalone)').matches||navigator.standalone);
  function css(){
    if(document.getElementById('bvCss'))return;
    var st=document.createElement('style');st.id='bvCss';
    st.textContent='#bzBv{margin:4px 0 14px;padding:16px;border:1px solid var(--destL);border-radius:14px;background:var(--sup);color:var(--tx1)}'
      +'#bzBv h2{margin:0 0 6px;font:700 20px/1.15 var(--fCond);letter-spacing:.03em;text-transform:uppercase;color:var(--destL)}'
      +'#bzBv p{margin:0 0 12px;font:500 15px/1.45 var(--fCorpo);color:var(--tx1)}'
      +'#bzBv .bvL{display:flex;flex-direction:column;gap:8px;margin:0 0 12px;padding:0;list-style:none}'
      +'#bzBv .bvL li{display:flex;align-items:center;gap:10px;min-height:44px;font:500 15px/1.35 var(--fCorpo)}'
      +'#bzBv .bvL span{flex:1;min-width:0}#bzBv .bvL b{display:block}#bzBv .bvL small{display:block;font-size:13px;color:var(--tx2)}'
      +'#bzBv button{min-height:44px;min-width:44px;padding:0 16px;border-radius:10px;border:1px solid var(--linha);background:transparent;color:var(--tx1);font:600 15px var(--fCorpo);cursor:pointer;touch-action:manipulation}'
      +'#bzBv button.bvOk{width:100%;background:var(--dest);border-color:var(--dest);color:var(--destTx)}'
      +'#bzBv button:focus-visible{outline:2px solid var(--destL);outline-offset:2px}#bzBv button:disabled{opacity:.6}';
    document.head.appendChild(st);
  }
  function passo(id,tit,sub,bt){return '<li id="'+id+'"><span><b>'+tit+'</b><small>'+sub+'</small></span><button type="button">'+bt+'</button></li>';}
  function desenha(avOk){
    css();
    var b=document.createElement('section');b.id='bzBv';b.setAttribute('aria-labelledby','bvT');
    var l='';
    if(avOk)l+=passo('bvAv','Aviso no celular às 9h','O show do dia e, se tiver, as ações suas que atrasaram','Ligar');
    if(inst&&document.getElementById('instHome'))l+=passo('bvIn','Ícone na tela do celular','Abre direto, sem procurar o link','Instalar');
    b.innerHTML='<h2 id="bvT">Bem-vindo ao BZD'+(nome?', '+esc(nome):'')+'</h2><p>'+esc(tx)+'</p>'+(l?'<ul class="bvL">'+l+'</ul>':'')+'<button type="button" class="bvOk">Entendi</button>';
    home.insertBefore(b,home.firstChild);
    var av=b.querySelector('#bvAv button');
    if(av)av.onclick=function(){
      av.disabled=true;av.textContent='Ligando…';
      bzAviso.ligar().then(function(m){var li=b.querySelector('#bvAv');li.querySelector('small').textContent=m;av.remove();})
        .catch(function(e){av.disabled=false;av.textContent='Ligar';if(e!==0)b.querySelector('#bvAv small').textContent='Não consegui ligar agora. Tente de novo daqui a pouco.';});
    };
    var ins=b.querySelector('#bvIn button');
    if(ins)ins.onclick=function(){var h=document.getElementById('instHome');if(h)h.click();};
    b.querySelector('.bvOk').onclick=function(){if(!como){try{localStorage.setItem(K,String(Date.now()));}catch(e){}}b.remove();};
  }
  function iniciar(){
    var A=window.bzAviso;
    if(!A||!A.possivel()){desenha(false);return;}
    A.ligado().then(function(ja){desenha(!ja);});
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',iniciar);else iniciar();
})();
