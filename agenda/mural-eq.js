// ===== Interpreta o texto (mural / anotações) e marca os botões de "Equipamentos do contratante" =====
(function(){
const nrm=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'');
// Ordem importa: os mais específicos primeiro (o trecho achado é apagado antes dos próximos)
const RUIDO=/pilhas?|carregador\w*|bateria (aa|9 ?v|extra|reserva|fraca|acabou)|bateria d[oae]s? (radio|celular|microfone|mic|sem fio|bodypack|transmissor|in ?ear|fone|notebook|carro)/g;
const GRUPOS=[[/bateria completa|kit completo de bateria|bateria (toda|inteira)|backline completo/,['Corpo de bateria','Ferragens de bateria','Pratos','Banco de bateria']],[/percussao completa|kit completo de percussao/,['Kit de percussão','Estantes de percussão']]];
const ITENS=[
  ['Multicabo',/multi ?-?cabos?|multipar\w*|\bsnakes?\b|\bmedusas?\b/],
  ['Side fill',/side ?-?fills?|\bsides?\b/],
  ['Monitores',/\bmonitor(es)?\b|\bretornos?\b|\bwedges?\b/],
  ['Ferragens de bateria',/ferragens?( d[ae] bateria)?|maquina de chimbal|estantes? de pratos?/],
  ['Pratos',/\bpratos?( d[ae] bateria)?\b/],
  ['Banco de bateria',/\bbanco( d[ae] bateria)?\b|\bbanqueta\b/],
  ['Tapete para bateria',/\btapetes?( (de|para|pra|da) bateria)?\b/],
  ['Estantes de percussão',/(estantes?|suportes?|pedestais) (de|da|para|pra) percussao/],
  ['Kit de percussão',/kit de percussao|\bpercussao\b|\bcongas?\b|\btimbales?\b/],
  ['Praticáveis',/praticave(l|is)|\btablados?\b|\brisers?\b/],
  ['Luz',/\bluz\b|\bluzes\b|iluminac\w*/],
  ['Gerador',/\bgerador(es)?\b/],
  ['Camarim',/\bcamari(m|ns)\b/],
  ['Corpo de bateria',/corpo d[ae] bateria|\bbateria\b|\bbatera\b/]
];
const MOD=[['Yamaha CL5',/\bcl ?5\b/],['Yamaha QL5',/\bql ?5\b/],['Yamaha QL1',/\bql ?1\b/],['Yamaha PM5D',/\bpm ?5 ?d?\b/],['Yamaha M7CL',/\bm7 ?cl\b/],['Yamaha LS9',/\bls ?9\b/],['Behringer X32',/\bx ?32\b/],['Midas M32',/\bm ?32\b/],['Allen & Heath SQ-5',/\bsq ?-?5\b/],['Allen & Heath SQ-6',/\bsq ?-?6\b/],['Allen & Heath dLive',/\bd ?live\b/],['DiGiCo',/\bdigico\b/],['Digidesign SC48',/\bsc ?48\b/],['Digidesign Venue',/\bvenue\b/],['Soundcraft Vi',/\bsoundcraft\b/],['Violet dMix 128',/\bd ?mix\b|\bviolet\b/]];
const NEG=/\bnao (tem|ha|vai ter|tera|teremos|fornece|vai fornecer|disponibiliza|possui|tem como|inclui|esta incluso)|(banda|benza|benzadeus|\bnos\b|a gente|equipe|voces?) (vai |vamos |precisa |precisam |tem que |temos que |deve |devem )?(leva|levar|levamos|levam|trazer|traz|trazemos)\b|\bprecisa(mos|m)? (levar|trazer)|por nossa conta|por conta da banda|\bnegativo\b|❌|🚫/;
const NLEVA=/\bnao (precisa(mos|m)? )?(leva|levar|trazer)|\bnao vamos levar/;
const POS=/\btem\b|\btera\b|vai ter|\bha\b|fornec|disponi|da casa|do evento|do local|do contratante|da producao|do festival|inclus|incluid|confirmad|\bok\b|✅|✔|\bsim\b|possui|garantid|\bpronto|montad|\bvai estar\b|\bestara\b/;
const PERTO_NAO=/(\bsem|\bmenos|\bexceto|\bnao tem|\bnao ha|\bfalta|\bfaltando)\s+(\S+\s+){0,2}$/;
function frases(t){return nrm(t).split(/\n|(?<=[.!;?])\s+|\s+(?:mas|porem|entretanto)\s+|,?\s+e\s+(?=(?:a |o )?(?:banda|benza|nos|a gente|casa|contratante|producao|eles|voces)\b)|,\s*(?=(?:a |o )?(?:banda|benza|nos|a gente|casa|contratante|producao)\b)/).filter(Boolean)}
window.eqInterp=function(texto){const sug={},mesas=[];let mesaSN='';
  for(let f of frases(texto)){f=f.trim();if(!f||/\?\s*$/.test(f))continue;f=f.replace(RUIDO,' ');
    const neg=NEG.test(f)&&!NLEVA.test(f),pos=NLEVA.test(f)||POS.test(f);const pol=neg?'NÃO':pos?'SIM':'';
    const achou=[];let t=f;
    for(const [re,l] of GRUPOS){const m=t.match(re);if(m){l.forEach(n=>achou.push([n,m.index,m[0].length]));t=t.replace(re,x=>' '.repeat(x.length))}}
    let mesaMods=[];for(const [n,re] of MOD){const m=t.match(re);if(m){mesaMods.push([n,m.index,m[0].length]);t=t.replace(re,x=>' '.repeat(x.length))}}
    const mm=t.match(/\bmesas?( de som)?\b|\bconsoles?\b/);
    for(const [n,re] of ITENS){const g=new RegExp(re.source,'g');let m;while((m=g.exec(t))){achou.push([n,m.index,m[0].length])}t=t.replace(g,x=>' '.repeat(x.length))}
    const v=(i,n)=>{const d=f.slice(i+(n||0),i+(n||0)+10);if(/^\s*[:=-]?\s*(❌|🚫|nao\b)/.test(d))return 'NÃO';if(/^\s*[:=-]?\s*(✅|✔|sim\b|ok\b)/.test(d))return 'SIM';return PERTO_NAO.test(f.slice(Math.max(0,i-30),i))?'NÃO':pol};
    for(const [n,i,c] of achou){const r=v(i,c);if(r)sug[n]=r}
    if(mesaMods.length){const r=v(mesaMods[0][1],mesaMods[0][2]);if(r==='NÃO')mesaSN='NÃO';else mesaMods.forEach(x=>{if(!mesas.includes(x[0]))mesas.push(x[0])})}
    else if(mm){const r=v(mm.index,mm[0].length);if(r)mesaSN=r}}
  if(mesas.length)sug['Mesa de som']=mesas.join(', ');else if(mesaSN)sug['Mesa de som']=mesaSN;
  return sug};
// Junta o valor da mesa sem perder modelos já marcados
function mesaJunta(a,b){if(b==='NÃO'||!a||a==='NÃO')return b;if(b==='SIM')return a;const l=String(a).split(/\s*,\s*/).filter(x=>x&&!/^(sim|n[ãa]o)$/i.test(x));String(b).split(/\s*,\s*/).forEach(x=>{if(!l.includes(x))l.push(x)});return l.join(', ')||b}
const rot=v=>v==='SIM'?'Sim':v==='NÃO'?'Não':v;
window.muEq=async function(id,tx){try{const s=SHOWS.find(x=>x.id===id);if(!s||!tx)return false;const sug=eqInterp(tx);if(!Object.keys(sug).length)return false;
  const base={...eqEf(s).o},o={...base},mud=[];
  for(const k in sug){const v=k==='Mesa de som'?mesaJunta(o[k],sug[k]):sug[k];if(o[k]!==v){o[k]=v;mud.push([k,v])}}
  if(!mud.length)return false;
  const ms=o['Mesa de som'];const L=(ms?['Mesa de som: '+ms]:[]).concat(EQN.filter(k=>o[k]).map(k=>k+': '+o[k]));
  const ant=s.info;await api('salvar_show',{show:{...s,info:'Equipamentos do contratante:\n'+L.join('\n')+'\n\n'+eqTirar(s.info).trim()}});
  window.__muAnt={id,info:ant};await carregar();abrirShow(id);
  const el=$('shMural');if(el){el.insertAdjacentHTML('afterbegin','<div class="msg ok" id="muAuto" style="margin:0 0 10px">🤖 Atualizei os equipamentos pelo mural: '+mud.map(([k,v])=>'<b>'+esc(k)+'</b>: '+esc(rot(v))).join(' · ')+' · <a href="#" style="color:inherit" onclick="muDesfazer();return false">desfazer</a></div>');
    const hd=document.querySelector('.shTop')||document.querySelector('header');setTimeout(()=>scrollTo(0,el.getBoundingClientRect().top+scrollY-(hd?hd.getBoundingClientRect().bottom:80)-8),30)}
  return true}catch(e){console.warn('muEq',e);return false}};
window.muDesfazer=async function(){const a=window.__muAnt;if(!a)return;const s=SHOWS.find(x=>x.id===a.id);if(!s)return;try{await api('salvar_show',{show:{...s,info:a.info}});window.__muAnt=null;await carregar();abrirShow(a.id)}catch(e){alert(e.message)}};
})();
