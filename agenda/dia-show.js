/* BZD — Início no dia do show: "Roteiro de hoje" logo abaixo do próximo show.
   Horários, endereço com rota, equipamentos e informações da casa, hotel e contatos da casa. O checklist continua só em "Com você", aberto quando a equipe quiser.
   Usa a cópia guardada do Início (bzd_ini_shows), então abre mesmo sem sinal. */
(function(){
  if(!document.getElementById('v-home'))return;
  var K='bzd_ini_shows';
  function esc(s){return BZD.esc(s)}
  function pode(){var eu=BZD.J('bzd_eu',null)||{},p=BZD.J('bzd_perm',null);if(eu.papel!=='admin'&&!p)return true;return BZD.pode('agenda',1,{papel:eu.papel,perm:p});}
  function iso(d){return d.getFullYear()+'-'+('0'+(d.getMonth()+1)).slice(-2)+'-'+('0'+d.getDate()).slice(-2);}
  var hm=BZD.textoShow.hm,hora=BZD.textoShow.hora;
  function ms(s,v){var t=hm(v);if(!t)return null;var p=s.data.split('-');var d=new Date(+p[0],+p[1]-1,+p[2],t.h,t.m);if(t.h<6)d.setDate(d.getDate()+1);return d.getTime();}
  /* o show de hoje: data de hoje, ou de ontem se ainda não acabou (show que vira a noite) */
  function doDia(shows){
    var agora=Date.now(),hj=iso(new Date()),on=iso(new Date(agora-864e5));
    var l=(shows||[]).filter(function(s){
      if(!s||!s.data||s.status==='EXCLUIDO'||/^(ENSAIO|LEMBRETES)$/i.test(s.status||''))return false;
      if(s.data!==hj&&s.data!==on)return false;
      var f=ms(s,s.fim);if(f==null){var i=ms(s,s.inicio);f=i!=null?i+2*36e5:null;}
      if(s.data===on)return f!=null&&agora<f+2*36e5;
      return f==null||agora<f+3*36e5;
    }).sort(function(a,b){return (a.data+(a.inicio||'')).localeCompare(b.data+(b.inicio||''));});
    return l[0]||null;
  }
  var T=BZD.textoShow,linhas=T.linhas;
  function horarios(s,L){return T.horarios(s,L,7);}
  function dig(t){return String(t||'').replace(/\D/g,'');}
  function wa(t){var d=dig(t);if(d.length===10||d.length===11)d='55'+d;return d.length>=12?'https://wa.me/'+d:'';}
  var PAP={locadora:'Locadora',tecnico:'Técnica da casa',produtor:'Produção da casa',prod_camarim:'Camarim',mot_banda:'Motorista da banda',mot_artistas:'Motorista de artistas',mot_tecnica:'Motorista da técnica',mot_equip:'Motorista do equipamento'};
  function contatos(s,L){
    var r=[],vistos={};
    var det=s.contatos_evento_det||{};
    Object.keys(PAP).forEach(function(k){var v=det[k];(Array.isArray(v)?v:v?[v]:[]).forEach(function(c){var d=dig(c.telefone);var ch=d||c.nome;if(!ch||vistos[ch])return;vistos[ch]=1;r.push({nome:c.nome||'',papel:PAP[k],tel:c.telefone||''});});});
    L.forEach(function(l){
      var m=l.match(/^contatos?(\s+t[ée]cnico da casa)?\s*:\s*(.+)$/i);if(!m)return;
      if(m[1]){var pp=m[2].split(/\s*·\s*/),dt=dig(pp[1]);if(dt&&vistos[dt])return;if(dt)vistos[dt]=1;if(pp[0]||dt)r.push({nome:pp[0]||'',papel:'Técnica da casa',tel:pp[1]||''});return;}
      m=[m[0],m[2]];
      var p=m[1].match(/(\+?\d[\d\s().-]{7,}\d)/);var tel=p?p[1]:'';var d=dig(tel);
      if(d&&vistos[d])return;
      var nome=m[1].replace(tel,'').replace(/[–—-]\s*$/,'').replace(/\s*[–—-]\s*$/,'').trim();
      var f=nome.match(/\(([^)]+)\)\s*$/);var papel=f?f[1]:'';if(f)nome=nome.replace(f[0],'').trim();
      if(!nome&&!d)return;if(d)vistos[d]=1;
      r.push({nome:nome,papel:papel,tel:tel});
    });
    return r.slice(0,8);
  }
  function css(){
    if(document.getElementById('hjCss'))return;
    var st=document.createElement('style');st.id='hjCss';
    st.textContent='#hmHoje .hmRow.hj{cursor:default;padding-right:14px;flex-wrap:wrap}#hmHoje .hmRow.hj::after{content:none}'
      +'#hmHoje .hmRow.hj:active{background:none}#hmHoje .hjL{margin:4px 0 0;padding:0;list-style:none;font:500 14px/1.45 Arquivo,system-ui,sans-serif;color:var(--tx1);font-variant-numeric:tabular-nums}'
      +'#hmHoje .hjL li{overflow-wrap:anywhere}#hmHoje .hmRx{flex:1 1 180px;min-width:0}#hmHoje .hmRs{white-space:normal}'
      +'#hmHoje .hjB{display:flex;gap:8px;flex-shrink:0;flex-wrap:wrap}'
      +'#hmHoje .hjB a{display:inline-flex;align-items:center;justify-content:center;min-height:40px;min-width:44px;padding:0 12px;border:1px solid var(--linha);border-radius:10px;color:var(--tx1);text-decoration:none;font:600 14px Arquivo,system-ui,sans-serif;-webkit-tap-highlight-color:transparent;touch-action:manipulation}'
      +'#hmHoje .hjCf{display:block;margin-top:4px;color:var(--destL)}#hmHoje .hjB a:active{background:rgba(255,214,10,.1)}#hmHoje .hjB a:focus-visible{outline:2px solid var(--destL);outline-offset:2px}';
    document.head.appendChild(st);
  }
  function caixa(){
    var t=document.querySelector('#v-home .tiles');if(!t)return null;
    var b=document.getElementById('hmHoje');
    if(!b){b=document.createElement('div');b.id='hmHoje';b.className='hmBox';}
    var hm=document.getElementById('hmMais');
    if(hm&&hm.parentNode){if(hm.previousElementSibling!==b)hm.parentNode.insertBefore(b,hm);}
    else if(b.parentNode!==t)t.appendChild(b);
    return b;
  }
  /* cada perfil vê primeiro o que usa no dia: a técnica e a produção os equipamentos da casa logo após o endereço;
     artistas e banda o hotel, o transporte e os contatos (os equipamentos continuam no fim, nada some) */
  function ordem(){var pf='',adm=false;try{var e=BZD.J('bzd_eu',null)||{};pf=e.perfil||'';adm=e.papel==='admin';}catch(x){}
    return adm||!pf||/^(tecnica|producao)$/.test(pf)?['hor','end','eq','cont','hotel','transp','rot']:['hor','end','hotel','transp','cont','eq','rot'];}
  var J=null;
  function desenha(j){
    if(j&&j.shows)J=j;j=J;
    var b=document.getElementById('hmHoje');
    var s=j&&pode()?doDia(j.shows):null;
    if(!s){if(b)b.remove();return;}
    css();b=caixa();if(!b)return;
    var L=linhas(s.info),H=horarios(s,L),C=contatos(s,L),lg=T.lugar(s),loc=lg.local,cf=T.conflito(s);
    var R={};
    R.hor='<div class="hmRow hj"><span class="hmRx"><span class="hmRt">Horários</span>'
      +(H.length?'<ul class="hjL">'+H.map(function(x){return '<li>'+esc(x)+'</li>';}).join('')+'</ul>':'<span class="hmRs"><em>Horário ainda não registrado</em></span>')
      +(cf?'<span class="hmRs hjCf">⚠ O texto do show diz outro horário: '+esc(cf)+'</span>':'')+'</span></div>';
    if(loc){var q=encodeURIComponent(loc);
      R.end='<div class="hmRow hj"><span class="hmRx"><span class="hmRt">Endereço</span><span class="hmRs">'+esc(loc)+'</span></span><span class="hjB"><a href="https://waze.com/ul?q='+q+'&navigate=yes" target="_blank" rel="noopener">Waze</a><a href="https://www.google.com/maps/search/?api=1&query='+q+'" target="_blank" rel="noopener">Maps</a></span></div>';}
    else R.end='<div class="hmRow hj"><span class="hmRx"><span class="hmRt">Endereço</span><span class="hmRs"><em>A confirmar</em>'+(lg.cidade?' · '+esc(lg.cidade):'')+'</span></span></div>';
    var CA=window.bzCasaRoteiro?bzCasaRoteiro(s):[];
    if(CA.length)R.eq='<div class="hmRow hj"><span class="hmRx"><span class="hmRt">Equipamentos da casa</span><ul class="hjL">'+CA.map(function(x){return '<li>'+esc(x)+'</li>';}).join('')+'</ul></span></div>';
    var ht=String(s.hotel||'').trim();
    if(ht){var qh=encodeURIComponent(ht.split('\n')[0]);R.hotel='<div class="hmRow hj"><span class="hmRx"><span class="hmRt">Hotel</span><span class="hmRs">'+esc(ht)+'</span></span><span class="hjB"><a href="https://www.google.com/maps/search/?api=1&query='+qh+'" target="_blank" rel="noopener">Maps</a></span></div>';}
    var tr=String(s.transporte||'').trim();
    if(tr)R.transp='<div class="hmRow hj"><span class="hmRx"><span class="hmRt">Transporte</span><span class="hmRs">'+esc(tr)+'</span></span></div>';
    R.cont='';C.forEach(function(c){var d=dig(c.tel),w=wa(c.tel);
      R.cont+='<div class="hmRow hj"><span class="hmRx"><span class="hmRt">'+esc(c.nome||c.papel||'Contato')+'</span><span class="hmRs">'+esc([c.nome?c.papel:'',c.tel].filter(Boolean).join(' · '))+'</span></span>'
        +(d?'<span class="hjB"><a href="tel:'+(c.tel.trim().charAt(0)==='+'?'+':'')+d+'" aria-label="Ligar para '+esc(c.nome||c.papel)+'">Ligar</a>'+(w?'<a href="'+w+'" target="_blank" rel="noopener" aria-label="WhatsApp de '+esc(c.nome||c.papel)+'">WhatsApp</a>':'')+'</span>':'')+'</div>';});
    if(!C.length)R.cont='<div class="hmRow hj"><span class="hmRx"><span class="hmRt">Contatos da casa</span><span class="hmRs"><em>Nenhum registrado neste show</em></span></span></div>';
    if(window.bzRoteiro)R.rot='<div class="hmRow hj"><span class="hmRx"><span class="hmRt">Mandar o roteiro</span><span class="hmRs">Horários, endereço, equipamentos da casa e contatos prontos para o grupo</span></span><span class="hjB"><a href="#" data-rot="'+esc(s.id)+'">WhatsApp</a></span></div>';
    var r=ordem().map(function(k){return R[k]||'';}).join('');
    var tit=s.data===iso(new Date())?'Roteiro de hoje':'Roteiro desta noite';/* nome e cidade já estão no próximo show logo acima */
    var h='<div class="hmSec">'+esc(tit)+'</div><div class="hmList">'+r+'</div>';
    if(b.dataset.h!==h){b.dataset.h=h;b.innerHTML=h;}
    b.onclick=function(e){var a=e.target.closest('[data-rot]');if(!a)return;e.preventDefault();if(window.bzRoteiro)bzRoteiro(s);};
  }

  /* espera o roteiro.js (equipamentos da casa) carregar antes do primeiro desenho */
  function primeiro(){try{var c=JSON.parse(localStorage.getItem(K)||'null');if(c&&c.shows)desenha(c);}catch(e){}}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',primeiro);else primeiro();
  if(window.BZ_SHOWS_P)window.BZ_SHOWS_P.then(function(j){if(j&&j.shows)setTimeout(function(){desenha(j);},80);}).catch(function(){});
  /* a cada 10 min, para sumir quando o show acabar */
  setInterval(function(){desenha(null);},6e5);
  window.addEventListener('bz-login',function(){desenha(null);});
})();
