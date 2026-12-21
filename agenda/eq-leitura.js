// ===== Lê um texto livre (anotações do show) e diz quais "Equipamentos do contratante" ele cita: eqInterp(texto) =====
// Usado ao salvar a edição do show e no "Marcar pelas anotações" (Mais > Relatório). Antes morava no mural (mural-eq.js).
(function(){
const nrm=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'');
// Ordem importa: os mais específicos primeiro (o trecho achado é apagado antes dos próximos)
const RUIDO=/pilhas?|carregador\w*|bateria (aa|9 ?v|extra|reserva|fraca|acabou)|bateria d[oae]s? (radio|celular|microfone|mic|sem fio|bodypack|transmissor|in ?ear|fone|notebook|carro)/g;
const GRUPOS=[[/bateria completa|kit completo de bateria|bateria (toda|inteira)|backline completo/,['Corpo de bateria','Ferragens de bateria','Banco de bateria']],[/percussao completa|kit completo de percussao/,['Kit de percussão','Estantes de percussão']]];
// Itens que, só de serem citados (sem negação), já contam como SIM. Ex.: "multicabo splitado", "bateria só corpo"
const DEF_SIM=new Proxy({},{get:()=>1}); // no mural/informações, item citado sem negação = o contratante tem
const ITENS=BZD_CAT.leitura(); // catálogo único: agenda/catalogo.js (ordem: os mais específicos primeiro)
const MOD=[['Yamaha CL5',/\bcl ?5\b/],['Yamaha QL5',/\bql ?5\b/],['Yamaha QL1',/\bql ?1\b/],['Yamaha PM5D',/\bpm ?5 ?d?\b/],['Yamaha M7CL',/\bm7 ?cl\b/],['Yamaha LS9',/\bls ?9\b/],['Behringer X32',/\bx ?32\b/],['Midas M32',/\bm ?32\b/],['Allen & Heath SQ-5',/\bsq ?-?5\b/],['Allen & Heath SQ-6',/\bsq ?-?6\b/],['Allen & Heath dLive',/\bd ?live\b/],['DiGiCo',/\bdigico\b/],['Digidesign SC48',/\bsc ?48\b/],['Digidesign Venue',/\bvenue\b/],['Soundcraft Vi',/\bsoundcraft\b/],['Violet dMix 128',/\bd ?mix\b|\bviolet\b/],['Yamaha DM3',/\bdm ?3\b/],['Yamaha DM7',/\bdm ?7\b/],['Yamaha TF',/\btf ?[135]?\b/],['Yamaha Rivage',/\brivage\b/],['Behringer Wing',/\bwing\b/],['Allen & Heath SQ-7',/\bsq ?-?7\b/],['Allen & Heath Avantis',/\bavantis\b/]];
const NEG=/\bnao (tem|ha|vai ter|tera|teremos|fornece|vai fornecer|disponibiliza|possui|tem como|inclui|esta incluso)|(banda|benza|benzadeus|\bnos\b|a gente|equipe|voces?) (vai |vamos |precisa |precisam |tem que |temos que |deve |devem )?(leva|levar|levamos|levam|trazer|traz|trazemos)\b|\bprecisa(mos|m)? (levar|trazer)|por nossa conta|por conta da banda|\bnegativo\b|❌|🚫/;
const NLEVA=/\bnao (precisa(mos|m)? )?(leva|levar|trazer)|\bnao vamos levar/;
const POS=/\btem\b|\btera\b|vai ter|\bha\b|fornec|disponi|da casa|do evento|do local|do contratante|da producao|do festival|inclus|incluid|confirmad|\bok\b|✅|✔|\bsim\b|possui|garantid|\bpronto|montad|\bvai estar\b|\bestara\b/;
const PERTO_NAO=/(\bsem|\bmenos|\bexceto|\bnao tem|\bnao ha|\bfalta|\bfaltando)\s+(\S+\s+){0,2}$/;
function frases(t){return nrm(t).split(/\n|(?<=[.!;?])\s+|\s+(?:mas|porem|entretanto)\s+|,?\s+e\s+(?=(?:a |o )?(?:banda|benza|nos|a gente|casa|contratante|producao|eles|voces)\b)|,\s*(?=(?:a |o )?(?:banda|benza|nos|a gente|casa|contratante|producao)\b)/).filter(Boolean)}
window.eqInterp=function(texto){const sug={},mesas=[];let mesaSN='';
  // Cada trecho entre vírgulas tem o seu sim ou não ("luz da casa, banco e tapete a banda leva": luz Sim, banco e tapete Não).
  // Trecho sem sim nem não pega o do trecho seguinte que tiver; se nenhum seguinte tiver, o do anterior.
  const polDe=f=>{const neg=NEG.test(f)&&!NLEVA.test(f),pos=NLEVA.test(f)||POS.test(f);return neg?'NÃO':pos?'SIM':''};
  const trechos=[];
  for(let fr of frases(texto)){fr=fr.trim();if(!fr||/\?\s*$/.test(fr))continue;
    const cl=fr.split(/,\s+/).map(x=>x.replace(RUIDO,' ').trim()).filter(Boolean),pl=cl.map(polDe);
    cl.forEach((f,i)=>{let p=pl[i];for(let j=i+1;!p&&j<cl.length;j++)p=pl[j];for(let j=i-1;!p&&j>=0;j--)p=pl[j];trechos.push([f,p])})}
  for(const [f,pol] of trechos){
    const achou=[];let t=f;
    for(const [re,l] of GRUPOS){const m=t.match(re);if(m){l.forEach(n=>achou.push([n,m.index,m[0].length]));t=t.replace(re,x=>' '.repeat(x.length))}}
    let mesaMods=[];for(const [n,re] of MOD){const m=t.match(re);if(m){mesaMods.push([n,m.index,m[0].length]);t=t.replace(re,x=>' '.repeat(x.length))}}
    const mm=BZD_CAT.ehMesaLuz(t)?null:t.match(/\bmesas?( de som)?\b|\bconsoles?\b/); // "mesa de luz", "mesa MA": não é a de som
    for(const [n,re] of ITENS){const g=new RegExp(re.source,'g');let m;while((m=g.exec(t))){achou.push([n,m.index,m[0].length])}t=t.replace(g,x=>' '.repeat(x.length))}
    const v=(i,n)=>{const d=f.slice(i+(n||0),i+(n||0)+10);if(/^\s*[:=-]?\s*(❌|🚫|nao\b)/.test(d))return 'NÃO';if(/^\s*[:=-]?\s*(✅|✔|sim\b|ok\b)/.test(d))return 'SIM';return PERTO_NAO.test(f.slice(Math.max(0,i-30),i))?'NÃO':pol};
    for(const [n,i,c] of achou){const r=v(i,c)||(DEF_SIM[n]?'SIM':'');if(r)sug[n]=r}
    // "bateria só corpo": o resto da bateria que não foi citado fica Não
    if(/\bso (o )?corpo\b|\bapenas (o )?corpo\b|\bsomente (o )?corpo\b/.test(f))['Ferragens de bateria','Banco de bateria','Tapete para bateria'].forEach(n=>{if(!achou.some(x=>x[0]===n))sug[n]='NÃO'})
    if(mesaMods.length){const r=v(mesaMods[0][1],mesaMods[0][2]);if(r==='NÃO')mesaSN='NÃO';else mesaMods.forEach(x=>{if(!mesas.includes(x[0]))mesas.push(x[0])})}
    else if(mm){const r=v(mm.index,mm[0].length);if(r)mesaSN=r}}
  if(mesas.length)sug['Mesa de som']=mesas.join(', ');else if(mesaSN)sug['Mesa de som']=mesaSN;
  const luz=BZD_CAT.mesaLuzDoTexto(texto);if(luz)sug['Mesa de luz']=luz;
  return sug};
})();
