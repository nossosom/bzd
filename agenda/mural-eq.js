// ===== Interpreta o texto (mural / anotações) e marca os botões de "Equipamentos do contratante" =====
(function(){
const nrm=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'');
// Ordem importa: os mais específicos primeiro (o trecho achado é apagado antes dos próximos)
const RUIDO=/pilhas?|carregador\w*|bateria (aa|9 ?v|extra|reserva|fraca|acabou)|bateria d[oae]s? (radio|celular|microfone|mic|sem fio|bodypack|transmissor|in ?ear|fone|notebook|carro)/g;
const GRUPOS=[[/bateria completa|kit completo de bateria|bateria (toda|inteira)|backline completo/,['Corpo de bateria','Ferragens de bateria','Banco de bateria']],[/percussao completa|kit completo de percussao/,['Kit de percussão','Estantes de percussão']]];
// Itens que, só de serem citados (sem negação), já contam como SIM. Ex.: "multicabo splitado", "bateria só corpo"
const DEF_SIM=new Proxy({},{get:()=>1}); // no mural/informações, item citado sem negação = o contratante tem
const ITENS=[
  ['Multicabo',/multi ?-?cabos?|multipar\w*|\bsnakes?\b|\bmedusas?\b/],
  ['Side fill',/side ?-?fills?|\bsides?\b/],
  ['Monitores',/\bmonitor(es)?\b|\bretornos?\b|\bwedges?\b/],
  ['Ferragens de bateria',/ferragens?( d[ae] bateria)?|maquina de chimbal|estantes? de pratos?/],
  ['Banco de bateria',/\bbanco( d[ae] bateria)?\b|\bbanqueta\b/],
  ['Tapete para bateria',/\btapetes?( (de|para|pra|da) bateria)?\b/],
  ['Estantes de percussão',/(estantes?|suportes?|pedestais) (de|da|para|pra) percussao/],
  ['Kit de percussão',/kit de percussao|\bpercussao\b|\bcongas?\b|\btimbales?\b/],
  ['Praticáveis',/praticave(l|is)|\btablados?\b|\brisers?\b/],
  ['Luz',/\bluz\b|\bluzes\b|iluminac\w*/],
  ['Camarim',/\bcamari(m|ns)\b/],
  ['Corpo de bateria',/corpo d[ae] bateria|\bbateria\b|\bbatera\b/]
];
const MOD=[['Yamaha CL5',/\bcl ?5\b/],['Yamaha QL5',/\bql ?5\b/],['Yamaha QL1',/\bql ?1\b/],['Yamaha PM5D',/\bpm ?5 ?d?\b/],['Yamaha M7CL',/\bm7 ?cl\b/],['Yamaha LS9',/\bls ?9\b/],['Behringer X32',/\bx ?32\b/],['Midas M32',/\bm ?32\b/],['Allen & Heath SQ-5',/\bsq ?-?5\b/],['Allen & Heath SQ-6',/\bsq ?-?6\b/],['Allen & Heath dLive',/\bd ?live\b/],['DiGiCo',/\bdigico\b/],['Digidesign SC48',/\bsc ?48\b/],['Digidesign Venue',/\bvenue\b/],['Soundcraft Vi',/\bsoundcraft\b/],['Violet dMix 128',/\bd ?mix\b|\bviolet\b/],['Yamaha DM3',/\bdm ?3\b/],['Yamaha DM7',/\bdm ?7\b/],['Yamaha TF',/\btf ?[135]?\b/],['Yamaha Rivage',/\brivage\b/],['Behringer Wing',/\bwing\b/],['Allen & Heath SQ-7',/\bsq ?-?7\b/],['Allen & Heath Avantis',/\bavantis\b/]];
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
    for(const [n,i,c] of achou){const r=v(i,c)||(DEF_SIM[n]?'SIM':'');if(r)sug[n]=r}
    // "bateria só corpo": o resto da bateria que não foi citado fica Não
    if(/\bso (o )?corpo\b|\bapenas (o )?corpo\b|\bsomente (o )?corpo\b/.test(f))['Ferragens de bateria','Banco de bateria','Tapete para bateria'].forEach(n=>{if(!achou.some(x=>x[0]===n))sug[n]='NÃO'})
    if(mesaMods.length){const r=v(mesaMods[0][1],mesaMods[0][2]);if(r==='NÃO')mesaSN='NÃO';else mesaMods.forEach(x=>{if(!mesas.includes(x[0]))mesas.push(x[0])})}
    else if(mm){const r=v(mm.index,mm[0].length);if(r)mesaSN=r}}
  if(mesas.length)sug['Mesa de som']=mesas.join(', ');else if(mesaSN)sug['Mesa de som']=mesaSN;
  return sug};
// ===== Interpreta horário, endereço e hotel do texto do mural =====
const fH=h=>{const m=String(h).match(/(\d{1,2})(?:\s*[:hH]\s*(\d{2})?)?/);if(!m)return '';const H=+m[1],M=m[2]&&m[2]!=='00'?m[2]:'';if(H>29)return '';return H+'h'+M};
const HR='\\d{1,2}\\s*(?::\\s*\\d{2}(?:\\s*h(?:rs?|s|oras?)?)?|[hH](?:rs?|s|oras?)?\\s*\\d{0,2})';
const NAO_SHOW=/passagem|soundcheck|\bpassa(r)? o som|chegad|chegar|saida|sair\b|\bvan\b|\bvoo\b|embarque|check.?in|check.?out|montagem|carga|descarga|jantar|almoco|cafe|camarim|acesso|portao|abertura (dos|da) port|abre (os|a) port/;
const E_SHOW=/\bshow\b|apresenta|inicio|comeca|come[cç]o|\btoca(r|mos|m)?\b|horario|\bsobe\b|subir|palco|\bset\b|entrada da banda|benza/;
const RE_TIT=/^(nome do evento|nome do show|nome da festa|t[ií]tulo(?: do (?:evento|show))?|evento)\s*[:\-–=]\s*(.+)$/i,RE_TIT_SO=/^\W*(nome do evento|nome do show|nome da festa|t[ií]tulo do (?:evento|show))\W*$/i;
// Novo título: mantém o " – Cidade/UF" do título antigo quando o nome novo não traz a cidade
window.tituloNovo=function(velho,nome){nome=String(nome||'').replace(/\s+/g,' ').trim().slice(0,90);if(!nome)return velho;const m=String(velho||'').match(/\s[–—-]\s*([^–—-]*\/\s?[A-Z]{2})\s*$/);return m&&!/\/\s?[A-Z]{2}\b/.test(nome)?nome+' – '+m[1].trim():nome};
window.muInfo=function(texto){const out={};const L=String(texto||'').split(/\n+/).map(x=>x.trim()).filter(Boolean);
  // horário
  let best=null,fimK='';for(const ln of L){for(const f of ln.split(/(?<=[.;!])\s+/)){const n=nrm(f);const r=new RegExp('('+HR+'|\\d{1,2}(?=\\s*(?:[–—-]|as|ate)\\s*'+HR+'))(?:\\s*(?:[–—-]|as|a|ate)\\s*('+HR+'|\\d{1,2}\\b))?','g');let m;
      while((m=r.exec(n))){const pre=n.slice(Math.max(0,m.index-3),m.index);if(/\d[\/.]$/.test(pre))continue;const pos=n.slice(m.index+m[0].length,m.index+m[0].length+14),ant=n.slice(Math.max(0,m.index-12),m.index);if(/^\s*(de (show|duracao|apresentacao|set)|corridas?|seguidas?)/.test(pos)||/(\bde|duracao|durante|por)\s*$/.test(ant))continue;if(/(termino|\bfim\b|final|encerra\w*|acaba\w*|\bate\b)\W*(as\s*)?$/.test(n.slice(Math.max(0,m.index-18),m.index))&&!m[2]){const f2=fH(m[1]);if(f2)fimK=f2;continue}const cx=n.slice(0,m.index).split(/[,;]|\d{1,2}\s*(?::\d{2}|h\d{0,2})/).pop()+' '+pos;const cs=E_SHOW.test(cx)||(!NAO_SHOW.test(cx)&&E_SHOW.test(n)),cn=NAO_SHOW.test(cx);const sc=(cs?2:0)-(cn?3:0)+(E_SHOW.test(n)?1:0);
        if(cn&&!cs)continue;const c={ini:fH(m[1]),fim:m[2]?fH(m[2]):'',sc};if(!c.ini)continue;if(!best||c.sc>best.sc)best=c}}}
  if(best){out.inicio=best.ini;if(best.fim||fimK)out.fim=best.fim||fimK}
  // endereço
  const RE_END=/^(endere[cç]o|local( do show)?|onde)\s*[:\-–]\s*/i,RE_LOG=/^(rua|r\.|av\.?|avenida|rodovia|rod\.|estrada|alameda|travessa|pra[cç]a|setor|quadra|q\.|qd\.?|sh[sn]|sc[sn]|sia|saan|sga[sn]|scl[sn]|sh[ci][sn]?|cln|cls|qi|ql|qs|qn|eqs|eqn|sqs|sqn|trecho|conjunto|lote|br-?\d)/i;
  for(let i=0;i<L.length;i++){const ln=/^\W*(endere[cç]o|local( do show)?)\W*$/i.test(L[i])&&L[i+1]?'Endereço: '+L[i+1]:L[i];const t=ln.replace(/^[📍🗺️🏠➡️•\-*\s]+/u,'');let v='';
    const mE=t.match(/(?:^|[\s.;])endere[cç]o\s*[:\-–]\s*(.+)$/i);if(mE)v=mE[1].split(/[.;]\s+(?=[A-ZÀ-Ú])/)[0];else if(RE_END.test(t))v=t.replace(RE_END,'');else if(/(maps\.app\.goo\.gl|google\.[a-z.]+\/maps|waze\.com)/i.test(t))v=(t.match(/https?:\/\/\S+/)||[''])[0];else if(RE_LOG.test(t)&&/\d/.test(t)&&!/hotel/i.test(t))v=t;else{const mF=t.match(/\b(?:fica|ser[aá]|vai ser|[eé]) (?:no|na|em) ((?:shopping|clube|setor|quadra|rua|av\.?|avenida|est[aá]dio|gin[aá]sio|parque|hotel|espa[cç]o|bodytech|academia)\b[^.;\n]*)/i);if(mF&&!/^hotel/i.test(mF[1]))v=mF[1]}
    if(v){out.local=v.trim().replace(/[.;]+$/,'');break}}
  // nome do evento (vira o título do show)
  for(let i=0;i<L.length;i++){const t=L[i].replace(/^[🏷️🎉📌•\-*\s]+/u,'');let v='';const m=t.match(RE_TIT);
    if(m)v=m[2];else if(RE_TIT_SO.test(t)&&L[i+1]&&!RE_TIT_SO.test(L[i+1]))v=L[i+1];
    v=String(v||'').replace(/^["'“”*_\s]+|["'“”*_.;\s]+$/g,'').replace(/\s+/g,' ').trim();
    if(v.length>=2&&v.length<=80&&/[a-zà-ú]/i.test(v)&&!/^(a definir|indefinido|\?)$/i.test(v)&&!/^\d{1,2}\s*(?:[:h]\d{0,2})?\s*(?:h|hs|hrs|horas)?$/i.test(v)){out.titulo=v;break}}
  // hotel
  for(const ln of L){const m=ln.match(/^\W*hot[eé]l\s*[:\-–]\s*(.+)$/i)||ln.match(/^\W*(?:hospedagem|hospedados? (?:no|na|em))\s*[:\-–]?\s*(.+)$/i);if(m){out.hotel=m[1].trim();break}}
  return out};
// Junta o valor da mesa sem perder modelos já marcados
function mesaJunta(a,b){if(b==='NÃO'||!a||a==='NÃO')return b;if(b==='SIM')return a;const l=String(a).split(/\s*,\s*/).filter(x=>x&&!/^(sim|n[ãa]o)$/i.test(x));String(b).split(/\s*,\s*/).forEach(x=>{if(!l.includes(x))l.push(x)});return l.join(', ')||b}
const rot=v=>v==='SIM'?'Sim':v==='NÃO'?'Não':v;
window.muEq=async function(id,tx,inf0){try{if(typeof pode==='function'&&!pode('agenda',2))return false;const s=SHOWS.find(x=>x.id===id);if(!s||!tx)return false;const sug=eqInterp(tx),inf=inf0||muInfo(tx);
  const base={...eqEf(s).o},o={...base},mud=[];
  for(const k in sug){const v=k==='Mesa de som'?mesaJunta(o[k],sug[k]):sug[k];if(o[k]!==v){o[k]=v;mud.push([k,v])}}
  const novo={...s};const NOM={inicio:'Início',fim:'Fim',local:'Endereço',hotel:'Hotel'};
  if(inf.titulo){const t=tituloNovo(s.titulo,inf.titulo);if(t&&t!==s.titulo){novo.titulo=t;mud.push(['Título',t])}}
  for(const k of ['inicio','fim','local','hotel'])if(inf[k]&&String(s[k]||'').trim()!==inf[k]){novo[k]=inf[k];mud.push([NOM[k],inf[k]])}
  if(inf.inicio&&!inf.fim&&s.fim&&s.inicio!==inf.inicio){novo.fim='';}
  // tudo o que veio no mural e ainda não está nas informações entra no fim (o mural alimenta o evento inteiro)
  const resto=eqTirar(s.info).trim(),jaTem=nrm(resto).replace(/\s+/g,' ');
  const novas=String(tx).split(/\n+/).map(l=>l.replace(/^\[[^\]]*\]\s*[^:]{1,40}:\s*/,'').trim()).filter(l=>l&&!RE_TIT.test(l)&&!RE_TIT_SO.test(l)&&!(inf.titulo&&nrm(l)===nrm(inf.titulo))&&!jaTem.includes(nrm(l).replace(/\s+/g,' ')));
  const unic=[...new Set(novas)];
  let extra='';if(unic.length){const d=new Date().toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit'});extra='\n\nDo mural ('+d+'):\n'+unic.join('\n');mud.push(['Informações',unic.length+' linha(s)'])}
  if(!mud.length)return false;
  if(Object.keys(sug).length||extra){const ms=o['Mesa de som'];const L=(ms?['Mesa de som: '+ms]:[]).concat(EQN.filter(k=>o[k]).map(k=>k+': '+o[k]));novo.info=(L.length?'Equipamentos do contratante:\n'+L.join('\n')+'\n\n':'')+(resto+extra).trim()}
  // Prévia: a IA mostra o que muda e só salva quando a pessoa confirma
  window.__muPend={id,novo,mud,antes:{...s}};
  if(typeof shAba==='function')shAba('mur');
  const el=$('shMural');if(!el)return false;const v0=$('muPrevia');if(v0)v0.remove();const a0=$('muAuto');if(a0)a0.remove();
  el.insertAdjacentHTML('afterbegin','<div class="msg q" id="muPrevia" style="margin:0 0 10px"><b>A IA leu o mural e sugere mudar no show:</b><ul style="margin:6px 0 10px 18px;padding:0">'+mud.map(([k,v])=>'<li><b>'+esc(k)+'</b>: '+esc(rot(v))+'</li>').join('')+'</ul><button class="btn" onclick="muConfirmar(this)">Salvar no show</button><button class="btn sec" onclick="muDescartar()">Deixar como está</button></div>');
  if(typeof muCarregar==='function')muCarregar(id);
  {const hd=document.querySelector('.shTop')||document.querySelector('header');setTimeout(()=>scrollTo(0,el.getBoundingClientRect().top+scrollY-(hd?hd.getBoundingClientRect().bottom:80)-8),30)}
  return true}catch(e){console.warn('muEq',e);return false}};
window.muDescartar=function(){window.__muPend=null;const v=$('muPrevia');if(v)v.remove()};
window.muConfirmar=async function(b){const P=window.__muPend;if(!P)return;if(b){b.disabled=true;b.innerHTML='<span class="spin"></span> Salvando…'}
  try{const {id,novo,mud}=P;await api('salvar_show',{show:novo});window.__muPend=null;window.__muAnt={id,show:P.antes};await carregar();abrirShow(id);
  if(typeof shAba==='function')shAba('mur');const el=$('shMural');if(el){el.insertAdjacentHTML('afterbegin','<div class="msg ok" id="muAuto" style="margin:0 0 10px">✅ Salvo no show: '+mud.map(([k,v])=>'<b>'+esc(k)+'</b>: '+esc(rot(v))).join(' · ')+' · <a href="#" style="color:inherit" onclick="muDesfazer();return false">desfazer</a></div>')}}
  catch(e){alert(e instanceof TypeError?'Sem internet agora. Tente de novo quando o sinal voltar.':e.message);if(b&&document.body.contains(b)){b.disabled=false;b.textContent='Salvar no show'}}};
// A IA leu a mensagem do mural e a pessoa já conferiu o que muda no show (folha "Confira antes de salvar"): grava direto
window.muAplicarIA=async function(id,ia,acao){const s=SHOWS.find(x=>x.id===id);if(!s)return;const mud=[],novo={...s};const NOM={inicio:'Início',fim:'Fim',local:'Local',hotel:'Hotel'};
  if(ia){if(ia.titulo){const t=tituloNovo(s.titulo,ia.titulo);if(t&&t!==s.titulo){novo.titulo=t;mud.push(['Título',t])}}
    for(const k of ['inicio','fim','local','hotel'])if(ia[k]&&String(s[k]||'').trim()!==ia[k]){novo[k]=ia[k];mud.push([NOM[k],ia[k]])}
    const base={...eqEf(s).o},o={...base};let eqMud=false;
    for(const [k,v0] of Object.entries(ia.equipamentos||{})){const v=k==='Mesa de som'?mesaJunta(o[k],v0):v0;if(o[k]!==v){o[k]=v;eqMud=true;mud.push([k,v])}}
    const rem=new Set((ia.remover||[]).map(x=>String(x).trim()));let resto=eqTirar(s.info).split('\n').filter(l=>!rem.has(l.trim())).join('\n').replace(/\n{3,}/g,'\n\n').trim();
    if(rem.size)mud.push(['Tirado',rem.size+' linha(s) velha(s)']);
    if((ia.info||[]).length){const d=new Date().toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit'});resto=(resto+'\n\nDo mural ('+d+'):\n'+ia.info.join('\n')).trim();mud.push(['Informações',ia.info.length+' linha(s)'])}
    if(eqMud||rem.size||(ia.info||[]).length){const ms=o['Mesa de som'];const L=(ms?['Mesa de som: '+ms]:[]).concat(EQN.filter(k=>o[k]).map(k=>k+': '+o[k]));novo.info=((L.length?'Equipamentos do contratante:\n'+L.join('\n')+'\n\n':'')+resto).trim()}}
  let erA='';
  if(acao){try{const x=await fetch('https://axbpgfktzmjtlntdhape.supabase.co/functions/v1/bzd-acoes',{method:'POST',headers:{'Content-Type':'text/plain'},body:JSON.stringify({acao:'acao_salvar',codigo:COD,dados:{acao:acao.texto,prazo:acao.prazo_texto||'',prazo_data:acao.prazo_data||null,tema:acao.tema||'Show',setor:acao.setor||'Produção',responsavel_id:acao.responsavel_id||null}})});const j=await x.json().catch(()=>({erro:'sem resposta'}));if(j.erro)throw new Error(j.erro);mud.push(['Ação criada',acao.texto])}catch(e){erA=' Não consegui criar a ação: '+e.message}}
  try{if(novo!==s&&JSON.stringify(novo)!==JSON.stringify(s)){await api('salvar_show',{show:novo});window.__muAnt={id,show:{...s}}}}
  catch(e){alert(e instanceof TypeError?'Sem internet agora. A mensagem foi para o mural, mas o show não mudou.':e.message);return}
  await carregar();abrirShow(id);if(typeof shAba==='function')shAba('mur');
  const el=$('shMural');if(el&&(mud.length||erA))el.insertAdjacentHTML('afterbegin','<div class="msg '+(erA?'q':'ok')+'" id="muAuto" style="margin:0 0 10px">✅ '+mud.map(([k,v])=>'<b>'+esc(k)+'</b>: '+esc(rot(v))).join(' · ')+esc(erA)+(window.__muAnt&&window.__muAnt.id===id?' · <a href="#" style="color:inherit" onclick="muDesfazer();return false">desfazer no show</a>':'')+'</div>')};
window.muDesfazer=async function(){const a=window.__muAnt;if(!a)return;const s=SHOWS.find(x=>x.id===a.id);if(!s)return;try{await api('salvar_show',{show:{...s,...a.show}});window.__muAnt=null;await carregar();abrirShow(a.id)}catch(e){alert(e.message)}};
})();

window.muReler=async function(id,b){const t0=b&&b.textContent;try{if(b){b.disabled=true;b.innerHTML='<span class="spin"></span> Lendo…'}const r=await api('mural_listar',{show_id:id});const it=(r.itens||[]).filter(m=>m.texto).sort((a,c)=>String(a.criado_em).localeCompare(String(c.criado_em)));
  if(!it.length){alert('Não tem texto no mural deste show.');return}
  // junta do mais antigo ao mais novo: o mais novo prevalece
  const tx=it.map(m=>m.texto).join('\n');
  if(typeof bzIA==='function'){const IA=await bzIA({tipo:'mural',soShow:true,campos:{texto:tx.slice(-7500)},rotulos:{texto:'Mural inteiro'},show_id:id,contexto:'É o mural inteiro do show, da mensagem mais antiga para a mais nova; a mais nova prevalece. Não reescreva o texto: só diga o que vai para o show.'});
    if(!IA)return;if(IA.ia){if(IA.show||IA.acao)await muAplicarIA(id,IA.show,IA.acao);else alert('Nada novo para atualizar pelo mural.');return}}
  const inf={};it.forEach(m=>Object.assign(inf,muInfo(m.texto)));
  const ok=await muEq(id,tx,inf);if(!ok)alert('Nada novo para atualizar pelo mural.')}catch(e){alert(e.message)}finally{if(b&&document.body.contains(b)){b.disabled=false;b.textContent=t0}}};
