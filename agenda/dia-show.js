/* BZD — Início no dia do show: "Roteiro de hoje" logo abaixo do próximo show.
   Horários, endereço com rota, equipamentos e informações da casa, hotel e contatos da casa. O checklist continua só em "Com você", aberto quando a equipe quiser.
   Usa a cópia guardada do Início (bzd_ini_shows), então abre mesmo sem sinal. */
(function(){
  if(!document.getElementById('v-home'))return;
  var K='bzd_ini_shows';
  function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
  function pode(){try{var eu=JSON.parse(localStorage.getItem('bzd_eu')||'null')||{};if(eu.papel==='admin')return true;var p=JSON.parse(localStorage.getItem('bzd_perm')||'null');if(!p)return true;return (p.agenda!=null?p.agenda:2)>=1;}catch(e){return true;}}
  function iso(d){return d.getFullYear()+'-'+('0'+(d.getMonth()+1)).slice(-2)+'-'+('0'+d.getDate()).slice(-2);}
  function hm(v){var m=String(v||'').match(/(\d{1,2})(?:[:hH](\d{2}))?/);return m?{h:+m[1],m:+(m[2]||0)}:null;}
  function ms(s,v){var t=hm(v);if(!t)return null;var p=s.data.split('-');var d=new Date(+p[0],+p[1]-1,+p[2],t.h,t.m);if(t.h<6)d.setDate(d.getDate()+1);return d.getTime();}
  function hora(v){var t=hm(v);return t?t.h+'h'+(t.m?('0'+t.m).slice(-2):''):'';}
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
  /* linhas do texto do show, sem o bloco de equipamentos e sem o que veio do show anterior na casa */
  function linhas(info){
    var out=[],dentro=false;
    String(info||'').split('\n').some(function(l){
      l=l.trim();
      if(/^—\s*Do último show aqui/i.test(l))return true;
      if(/^Equipamentos do contratante:?$/i.test(l)||/^—\s*O que a casa tem/i.test(l)){dentro=true;return false;}
      if(dentro){if(!l||/^—/.test(l)||/^observa/i.test(l))dentro=false;else return false;}
      if(l)out.push(l);return false;
    });
    return out;
  }
  var HOR=/(chegad|montag|desmont|passagem|soundcheck|sound check|\balô\b|camarim|abertura|show às|show as|in[íi]cio|t[ée]rmino|libera[çc][ãa]o|carga|descarga)/i;
  /* montagem estimada: 2 h antes do show, só se ninguém escreveu a montagem */
  function montEst(s){var inf=String(s.info||'').split(/—\s*Do último show aqui/i)[0];if(/montag/i.test(inf))return '';var m=String(s.inicio||'').match(/(\d{1,2})(?:[:hH](\d{2}))?/);if(!m)return '';var ini=+m[1]*60+(+(m[2]||0)),t=((ini-120)%1440+1440)%1440,p=inf.match(/passagem[^\n\d]{0,30}(\d{1,2})(?:[:hH](\d{2}))?/i);if(p){var pm=+p[1]*60+(+(p[2]||0));if(pm<=t||(ini<120&&pm>ini))return '';}var h=Math.floor(t/60),mi=t%60;return h+'h'+(mi?('0'+mi).slice(-2):'');}
  function horarios(s,L){
    var r=[];
    var hi=hora(s.inicio),hf=hora(s.fim);
    if(hi||hf)r.push('Show '+(hi||'?')+(hf?'–'+hf:''));
    var me=montEst(s);if(me)r.push('Montagem '+me+' (estimada)');
    L.forEach(function(l){if(HOR.test(l)&&!/^(contato|observa)/i.test(l)&&l.length<=140&&r.length<7)r.push(l.replace(/^[-•*]\s*/,''));});
    return r;
  }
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
      +'#hmHoje .hmRow.hj:active{background:none}#hmHoje .hjL{margin:4px 0 0;padding:0;list-style:none;font:500 14px/1.45 Arquivo,system-ui,sans-serif;color:var(--giz);font-variant-numeric:tabular-nums}'
      +'#hmHoje .hjL li{overflow-wrap:anywhere}#hmHoje .hmRx{flex:1 1 180px;min-width:0}#hmHoje .hmRs{white-space:normal}'
      +'#hmHoje .hjB{display:flex;gap:8px;flex-shrink:0;flex-wrap:wrap}'
      +'#hmHoje .hjB a{display:inline-flex;align-items:center;justify-content:center;min-height:40px;min-width:44px;padding:0 12px;border:1px solid var(--rebite,#695443);border-radius:10px;color:var(--giz);text-decoration:none;font:600 14px Arquivo,system-ui,sans-serif;-webkit-tap-highlight-color:transparent;touch-action:manipulation}'
      +'#hmHoje .hjB a:active{background:rgba(241,221,168,.1)}#hmHoje .hjB a:focus-visible{outline:2px solid var(--gaffer,#f1dda8);outline-offset:2px}';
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
  var J=null;
  function desenha(j){
    if(j&&j.shows)J=j;j=J;
    var b=document.getElementById('hmHoje');
    var s=j&&pode()?doDia(j.shows):null;
    if(!s){if(b)b.remove();return;}
    css();b=caixa();if(!b)return;
    var L=linhas(s.info),H=horarios(s,L),C=contatos(s,L),loc=String(s.local||'').trim();
    var r='';
    r+='<div class="hmRow hj"><span class="hmRx"><span class="hmRt">Horários</span>'
      +(H.length?'<ul class="hjL">'+H.map(function(x){return '<li>'+esc(x)+'</li>';}).join('')+'</ul>':'<span class="hmRs"><em>Horário ainda não registrado</em></span>')+'</span></div>';
    if(loc){var q=encodeURIComponent(loc);
      r+='<div class="hmRow hj"><span class="hmRx"><span class="hmRt">Endereço</span><span class="hmRs">'+esc(loc)+'</span></span><span class="hjB"><a href="https://waze.com/ul?q='+q+'&navigate=yes" target="_blank" rel="noopener">Waze</a><a href="https://www.google.com/maps/search/?api=1&query='+q+'" target="_blank" rel="noopener">Maps</a></span></div>';}
    else r+='<div class="hmRow hj"><span class="hmRx"><span class="hmRt">Endereço</span><span class="hmRs"><em>Ainda não registrado</em></span></span></div>';
    var CA=window.bzCasaRoteiro?bzCasaRoteiro(s):[];
    if(CA.length)r+='<div class="hmRow hj"><span class="hmRx"><span class="hmRt">Equipamentos da casa</span><ul class="hjL">'+CA.map(function(x){return '<li>'+esc(x)+'</li>';}).join('')+'</ul></span></div>';
    var ht=String(s.hotel||'').trim();
    if(ht){var qh=encodeURIComponent(ht.split('\n')[0]);r+='<div class="hmRow hj"><span class="hmRx"><span class="hmRt">Hotel</span><span class="hmRs">'+esc(ht)+'</span></span><span class="hjB"><a href="https://www.google.com/maps/search/?api=1&query='+qh+'" target="_blank" rel="noopener">Maps</a></span></div>';}
    var tr=String(s.transporte||'').trim();
    if(tr)r+='<div class="hmRow hj"><span class="hmRx"><span class="hmRt">Transporte</span><span class="hmRs">'+esc(tr)+'</span></span></div>';
    C.forEach(function(c){var d=dig(c.tel),w=wa(c.tel);
      r+='<div class="hmRow hj"><span class="hmRx"><span class="hmRt">'+esc(c.nome||c.papel||'Contato')+'</span><span class="hmRs">'+esc([c.nome?c.papel:'',c.tel].filter(Boolean).join(' · '))+'</span></span>'
        +(d?'<span class="hjB"><a href="tel:'+(c.tel.trim().charAt(0)==='+'?'+':'')+d+'" aria-label="Ligar para '+esc(c.nome||c.papel)+'">Ligar</a>'+(w?'<a href="'+w+'" target="_blank" rel="noopener" aria-label="WhatsApp de '+esc(c.nome||c.papel)+'">WhatsApp</a>':'')+'</span>':'')+'</div>';});
    if(!C.length)r+='<div class="hmRow hj"><span class="hmRx"><span class="hmRt">Contatos da casa</span><span class="hmRs"><em>Nenhum registrado neste show</em></span></span></div>';
    if(window.bzRoteiro)r+='<div class="hmRow hj"><span class="hmRx"><span class="hmRt">Mandar o roteiro</span><span class="hmRs">Horários, endereço, equipamentos da casa e contatos prontos para o grupo</span></span><span class="hjB"><a href="#" data-rot="'+esc(s.id)+'">WhatsApp</a></span></div>';
    var tit=(s.data===iso(new Date())?'Hoje':'Esta noite')+' · '+(s.titulo||'Show');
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
