// ===== A IA confere tudo o que é lançado no app antes de salvar =====
// bzIA({tipo, campos, rotulos, show_id, contexto}) abre uma folha que mostra o texto arrumado pela IA.
// A pessoa confere, mexe se quiser e salva. Devolve {campos, show, acao, ia} ou null se ela voltar.
// Se a IA não mudar nada, nem abre a folha. Se a IA falhar, oferece salvar como foi escrito.
(function(){
const API='https://axbpgfktzmjtlntdhape.supabase.co/functions/v1/bzd';
const h=t=>String(t==null?'':t).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function cod(){try{return (typeof COD!=='undefined'&&COD)||localStorage.getItem('bzd_cod')}catch(e){return null}}
function css(){if(document.getElementById('bzIAcss'))return;const s=document.createElement('style');s.id='bzIAcss';s.textContent=`
#bzIA{position:fixed;inset:0;z-index:10080;background:rgba(0,0,0,.6);display:flex;align-items:flex-end;justify-content:center}
#bzIA .bx{width:100%;max-width:620px;max-height:92vh;overflow:auto;background:var(--sup);color:var(--tx1);border:1px solid var(--linha);border-top:3px solid var(--dest);border-radius:20px 20px 0 0;padding:16px 14px calc(16px + env(safe-area-inset-bottom));font-family:var(--fCorpo)}
#bzIA .ti{font:700 14px/1.2 var(--fCond);letter-spacing:.14em;text-transform:uppercase;color:var(--destL);margin:0 0 4px}
#bzIA .lead{font-size:16px;font-weight:600;margin:0 0 12px;color:var(--tx1)}
#bzIA .cp{margin:0 0 12px}
#bzIA .cp>b{display:block;font:600 13px/1.2 var(--fCond);letter-spacing:.1em;text-transform:uppercase;color:var(--tx2);margin:0 0 4px}
#bzIA textarea{width:100%;box-sizing:border-box;min-height:64px;background:var(--campo,var(--sup2));color:var(--tx1);border:1px solid var(--linha);border-radius:10px;padding:10px;font:16px/1.4 var(--fCorpo);resize:vertical}
#bzIA .ant{font-size:13px;color:var(--tx2);margin:4px 0 0;white-space:pre-wrap;text-decoration:line-through;opacity:.8}
#bzIA .nt{font-size:14px;color:var(--tx2);margin:0 0 10px;padding:0;list-style:none}
#bzIA .nt li{margin:0 0 3px}#bzIA .nt li::before{content:"✓ ";color:var(--okc)}
#bzIA .av li::before{content:"! ";color:var(--atc);font-weight:700}
#bzIA .gr{border:1px solid var(--linha);border-radius:12px;padding:10px 12px;margin:0 0 12px;background:var(--sup2)}
#bzIA .gr>b{display:block;font:600 13px/1.2 var(--fCond);letter-spacing:.1em;text-transform:uppercase;color:var(--destL);margin:0 0 6px}
#bzIA label.ck{display:flex;gap:10px;align-items:flex-start;font-size:15px;line-height:1.35;color:var(--tx1);margin:0;padding:7px 0;cursor:pointer}
#bzIA label.ck input{width:20px;height:20px;margin:1px 0 0;flex:none;accent-color:var(--dest)}
#bzIA label.ck s{color:var(--tx2)}
#bzIA .bt{display:flex;flex-direction:column;gap:8px;margin-top:6px}
#bzIA .wait{display:flex;gap:10px;align-items:center;font-size:15px;color:var(--tx2);padding:10px 0}
#bzIA .bzb{display:block;width:100%;min-height:48px;border-radius:var(--r,6px);border:0;background:var(--dest);color:var(--destTx);font:700 16px/1 var(--fCorpo);cursor:pointer}
#bzIA .bzb.bzs{background:none;border:1px solid var(--linha);color:var(--tx1);font-weight:600}
#bzIA .bzb:focus-visible,#bzIA textarea:focus-visible,#bzIA input:focus-visible{outline:2px solid var(--destL);outline-offset:2px}
#bzIA .bzsp{width:18px;height:18px;border:2px solid var(--linha);border-top-color:var(--destL);border-radius:50%;animation:bzIAg .8s linear infinite;flex:none}
@keyframes bzIAg{to{transform:rotate(360deg)}}
@media (prefers-reduced-motion:reduce){#bzIA .bzsp{animation-duration:2.4s}}
#bzIA .md{font:11px/1 var(--fMono);color:var(--tx2);opacity:.7;margin-top:10px;text-align:right}
`;document.head.appendChild(s)}
function botao(t,cls,fn){const b=document.createElement('button');b.type='button';b.className='bzb'+(cls?' '+cls:'');b.textContent=t;b.onclick=fn;return b}
function folha(){css();let el=document.getElementById('bzIA');if(el)el.remove();el=document.createElement('div');el.id='bzIA';el.setAttribute('role','dialog');el.setAttribute('aria-modal','true');el.setAttribute('aria-label','Conferir antes de salvar');el.innerHTML='<div class="bx"></div>';document.body.appendChild(el);return el}
const NOMES={inicio:'Início do show',fim:'Fim do show',local:'Local (Waze)',hotel:'Hotel',titulo:'Nome do evento'};
async function chamar(o){const ac=new AbortController(),tm=setTimeout(()=>ac.abort(),95000);
  try{const r=await fetch(API,{method:'POST',headers:{'Content-Type':'text/plain'},signal:ac.signal,body:JSON.stringify({acao:'revisar',codigo:cod(),tipo:o.tipo,campos:o.campos,rotulos:o.rotulos||{},show_id:o.show_id||null,contexto:o.contexto||''})});
    const j=await r.json().catch(()=>({erro:'Sem resposta do servidor'}));if(j.erro)throw new Error(j.erro);return j}
  finally{clearTimeout(tm)}}
window.bzIA=function(o){return new Promise(res=>{
  const C0={};for(const k in (o.campos||{}))C0[k]=String(o.campos[k]==null?'':o.campos[k]);
  const temTexto=Object.values(C0).some(v=>v.trim().length>=2);
  if(!temTexto)return res({campos:C0,ia:false});
  const el=folha(),bx=el.querySelector('.bx');let fim=false;const sai=v=>{if(fim)return;fim=true;el.remove();res(v)};
  const comoEscrevi=()=>sai({campos:C0,ia:false});
  bx.innerHTML=`<div class="ti">A IA está conferindo</div><div class="wait"><span class="bzsp"></span> Arrumando o texto e vendo onde cada coisa vai…</div><div class="bt"></div>`;
  bx.querySelector('.bt').append(botao('Salvar como escrevi','bzs',comoEscrevi),botao('Voltar','bzs',()=>sai(null)));
  chamar(o).then(r=>{if(fim)return;
    if(o.soShow){r.mudou=false;r.notas=[];r.campos={...C0}}
    const show=r.show||null,acao=r.acao&&r.cria_acao?r.acao:null,av=r.avisos||[];
    if(o.soShow&&!show&&!acao)return sai({campos:C0,ia:true,nada:true});
    if(!r.mudou&&!show&&!acao&&!av.length)return sai({campos:r.campos||C0,ia:true});
    const ch=[];// mudanças no show: [chave, rótulo, valor, risco]
    if(show){for(const k of ['titulo','inicio','fim','local','hotel'])if(show[k])ch.push(['c:'+k,NOMES[k],show[k]]);
      for(const [k,v] of Object.entries(show.equipamentos||{}))ch.push(['e:'+k,k,v==='SIM'?'o contratante tem':v==='NÃO'?'o contratante não tem':v]);
      (show.info||[]).forEach((l,i)=>ch.push(['i:'+i,'Anotar',l]));
      (show.remover||[]).forEach((l,i)=>ch.push(['r:'+i,'Tirar (ficou velho)',l,1]))}
    let html=`<div class="ti">Confira antes de salvar</div><div class="lead">${o.soShow?'A IA leu o mural inteiro. Marque o que vai para o show.':r.mudou?'A IA arrumou o texto. Mexa se quiser e salve.':'O texto está certo.'}</div>`;
    if((r.notas||[]).length)html+=`<ul class="nt">${r.notas.map(n=>`<li>${h(n)}</li>`).join('')}</ul>`;
    if(av.length)html+=`<ul class="nt av">${av.map(n=>`<li>${h(n)}</li>`).join('')}</ul>`;
    const ks=Object.keys(r.campos||{}).filter(k=>k in C0);
    for(const k of ks){const novo=r.campos[k],mud=novo.trim()!==C0[k].trim();if(!mud)continue;
      html+=`<div class="cp"><b>${h((o.rotulos||{})[k]||k)}</b><textarea data-k="${h(k)}" rows="${Math.min(10,Math.max(2,novo.split('\n').length+1))}">${h(novo)}</textarea>${C0[k].trim()?`<div class="ant">${h(C0[k])}</div>`:''}</div>`}
    if(ch.length)html+=`<div class="gr"><b>Também mudar no show</b>${ch.map(([k,n,v,x])=>`<label class="ck"><input type="checkbox" checked data-c="${h(k)}"><span>${h(n)}: ${x?`<s>${h(v)}</s>`:h(v)}</span></label>`).join('')}</div>`;
    if(acao)html+=`<div class="gr"><b>Criar ação</b><label class="ck"><input type="checkbox" checked data-a="1"><span>${h(acao.texto)}${acao.responsavel?' · '+h(acao.responsavel):''}${acao.prazo_data?' · até '+h(acao.prazo_data.split('-').reverse().slice(0,2).join('/')):''}</span></label></div>`;
    html+=`<div class="bt"></div>${r.modelo?`<div class="md">${h(r.modelo)}</div>`:''}`;
    bx.innerHTML=html;
    const salvar=()=>{const c={...C0,...Object.fromEntries(ks.map(k=>[k,r.campos[k]]))};bx.querySelectorAll('textarea[data-k]').forEach(t=>c[t.dataset.k]=t.value);
      const on=new Set([...bx.querySelectorAll('input[data-c]:checked')].map(x=>x.dataset.c));let s2=null;
      if(show){s2={};for(const k of ['titulo','inicio','fim','local','hotel'])if(show[k]&&on.has('c:'+k))s2[k]=show[k];
        const eq={};for(const [k,v] of Object.entries(show.equipamentos||{}))if(on.has('e:'+k))eq[k]=v;if(Object.keys(eq).length)s2.equipamentos=eq;
        const inf=(show.info||[]).filter((l,i)=>on.has('i:'+i));if(inf.length)s2.info=inf;
        const rem=(show.remover||[]).filter((l,i)=>on.has('r:'+i));if(rem.length)s2.remover=rem;
        if(!Object.keys(s2).length)s2=null}
      const a2=acao&&bx.querySelector('input[data-a]:checked')?acao:null;
      sai({campos:c,show:s2,acao:a2,ia:true,extra:r})};
    bx.querySelector('.bt').append(botao('Salvar','',salvar),botao('Salvar como escrevi','bzs',comoEscrevi),botao('Voltar','bzs',()=>sai(null)));
    const t=bx.querySelector('textarea');if(t&&matchMedia('(pointer:fine)').matches)t.focus();
  }).catch(e=>{if(fim)return;
    bx.innerHTML=`<div class="ti">A IA não respondeu agora</div><div class="lead">${e&&e.name==='AbortError'?'Demorou demais.':h(e&&e.message||'Sem resposta.')} Você pode salvar como escreveu.</div><div class="bt"></div>`;
    bx.querySelector('.bt').append(botao('Salvar como escrevi','',comoEscrevi),botao('Voltar','bzs',()=>sai(null)))});
})};
// Para formulários: confere os campos e devolve os campos aceitos (ou null se a pessoa voltar)
window.bzIACampos=async function(tipo,campos,rotulos,extra){const r=await window.bzIA({tipo,campos,rotulos,...(extra||{})});return r?r.campos:null};
})();
