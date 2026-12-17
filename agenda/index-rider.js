// Início: telas do rider (input list, bandejas, saídas e resumo)
// Parte da tela index.html (etapa 6: telas em módulos). Script comum: as partes dividem as mesmas variáveis globais
// e são carregadas na ordem em que aparecem na página.
                                                                                                                                                                                                                               /* ================= INPUT ================= */
                                                                                                                                                                                                                               function renderInput(){
const COR={"BATERIA":BZD.COR.dest,"PERCUSSÃO":"#ff8a3d","HARMONIA":"#4cc38a","TECLADO/VS":"#b78cff","VOZES":"#6ea8fe","COMUNICAÇÃO":"#ff6b8a","CLICK/TIME":BZD.COR.tx2};
let html="",g="";
INPUT.forEach(([c,i,m,p,gr])=>{
if(gr!==g){if(g)html+="</div>";g=gr;const n=INPUT.filter(r=>r[4]===gr).length;html+=`<div class="ig" style="--c:${COR[gr]||"#8f8f8a"}"><div class="igh"><span>${esc(gr)}</span><em>${n} ${n>1?"canais":"canal"}</em></div>`;}
const wl=/sem fio/i.test(m);
html+=`<div class="ic${wl?" wl":""}"><div class="icn">${c}</div><div class="icb"><div class="ici">${esc(i)}</div><div class="icm">${wl?`<span class="sf">SEM FIO</span>`:esc(m)}<span class="icp">${esc(p)}</span></div></div></div>`;
});
if(g)html+="</div>";
$("#inputTbl").innerHTML=html;
}
function openPrint(){
                                                                                                                                                                                                                                      const half=Math.ceil(INPUT.length/2);
                                                                                                                                                                                                                                        const tb=rows=>`<table><tr><th>CH</th><th>Instrumento</th><th>Mic / DI</th><th>Ped.</th></tr>${rows.map(([c,i,m,p])=>`<tr><td class="ch">${c}</td><td><b>${esc(i)}</b></td><td>${esc(m)}</td><td>${esc(p)}</td></tr>`).join("")}</table>`;
                                                                                                                                                                                                                                          $("#printSheet").innerHTML=`<div class="ph"><b>BENZADEUS · INPUT LIST</b><span style="font-size:11px">Rider 2026 (16/11) · 38 CH</span></div>
                                                                                                                                                                                                                                             <div class="cols">${tb(INPUT.slice(0,half))}${tb(INPUT.slice(half))}</div>
                                                                                                                                                                                                                                                <div style="font-size:10px;margin-top:6px">Prod. técnica: Artur Senna (61) 9826-8888</div>
                                                                                                                                                                                                                                                   <button class="close" id="closePrint">Fechar</button>`;
                                                                                                                                                                                                                                                     $("#printSheet").classList.add("on");
                                                                                                                                                                                                                                                       $("#closePrint").addEventListener("click",()=>$("#printSheet").classList.remove("on"));
                                                                                                                                                                                                                                                       }
                                                                                                                                                                                                                                                       $("#printBtn").addEventListener("click",openPrint);

                                                                                                                                                                                                                                                       /* ================= BANDEJAS ================= */
                                                                                                                                                                                                                                                       function renderBandejas(){
const byCh=Object.fromEntries(INPUT.map(r=>[r[0],r]));
const norm=s=>s.toUpperCase().replace(/\(.*\)/,"").replace(/\s+/g," ").trim();
let flags=0;
let html=BANDEJAS.map(b=>`<div class="bj"><div class="bjh">${esc(b.nome)}</div>${
b.ch.map(([n,inp],i)=>{const r=byCh[inp];const ok=r&&norm(r[1]).startsWith(norm(n));if(!ok)flags++;
return `<div class="br"><div class="brv">${i+1}</div><div class="brn">${esc(n)}${ok?"":`<div class="flag">⚠ no input list é ${esc(r?r[1]:"?")}</div>`}</div><div class="brc"><small>CH</small>${inp}</div></div>`}).join("")
}</div>`).join("");
const used=new Set(BANDEJAS.flatMap(b=>b.ch.map(c=>c[1])));
const wl=INPUT.filter(r=>!used.has(r[0]));
html+=`<div class="bj fora"><div class="bjh">Fora das bandejas</div><div class="muted" style="padding:10px 14px;font-size:15px">Canais sem bandeja (sem fio → racks / receptores):</div>${
wl.map(r=>`<div class="br"><div class="brc"><small>CH</small>${r[0]}</div><div class="brn">${esc(r[1])}<div class="muted" style="font-size:15px;font-weight:500">${esc(r[2])}</div></div></div>`).join("")}</div>`;
if(flags)html=`<div class="banner warn">⚠ ${flags} vias apontam para inputs com outro nome no input list. Confira antes de patchar.</div>`+html;
$("#bandejas").innerHTML=html;
}

/* ================= OUTPUT ================= */
                                                                                                                                                                                                                                                                                         function renderOutput(){
$("#outputTbl").innerHTML=OUTPUT.map(([c,d,t])=>`<div class="oc ${/POWER/.test(t)?"pp":"iem"}"><div class="icn">${c}</div><div class="icb"><div class="ici">${esc(d)}</div><div class="icm"><span class="tag ${/POWER/.test(t)?"pp":"iem"}">${esc(t)}</span></div></div></div>`).join("");
}

/* ================= RIDER ================= */
                                                                                                                                                                                                                                                                                              
let RESUMO = {"pa_texto": "Estéreo, alinhado, 3+ vias, 110 dB SPL contínuos na house mix. Front fill independente, delay se solicitado, intercom FOH–palco.", "pa": [["Homologados", "L-Acoustics K1/K2, d&b, Meyer, Adamson, JBL VTX, EAW"], ["Proibido", "Mono, KF, caseiras"], ["Monitor", "PM5D · M32 · DM7 · CL5"], ["P.A.", "Avid Venue · DiGiCo · Vi3000 · DM7"]], "palco": [["Palco mín.", "10 × 8 m · pé-direito 7 m"], ["Praticáveis", "4 à esquerda (bateria/baixo) · 5 à direita (violão/cavaco/percussão) · vão central c/ 120 V"], ["Área de montagem", "4 × 3 m (periféricos)"], ["Energia", "Gerador 260 ou 180 kVA exclusivo"], ["Carregadores", "5 exclusivos"], ["Efeitos", "4 máq. CO2 + 4 cilindros"]], "backline": [["08", "Praticáveis 2×1 c/ rodinhas e saia"], ["01", "Tapete de bateria"], ["01", "Bateria (Pearl Decade/Vision/Export, Yamaha Stage Custom ou DW) · tons 10-12-14/16, bumbo 20/22 · peles novas"], ["06", "Estantes de prato"], ["01", "Máquina de hi-hat"], ["01", "Estante de caixa"], ["01", "Pedal de bumbo DW2000"], ["01", "Side fill L/R"], ["02", "Réguas AC 127 V aterradas"], ["16", "Pedestais grandes c/ cachimbo"], ["03", "Subsnakes 12 vias"], ["20", "Cabos XLR 10 m"], ["20", "Cabos XLR 5 m"]], "luz_texto": "Grid 10×8 m (pé-direito mín. 5 m) · 3 traves de teto de 11 m · painel LED central 6×4 m · *5 elipsoidais obrigatórios* · Light design: Pedro Fernandes", "luz": [["32", "Beam 14R"], ["16", "Robin LEDWash 600"], ["19", "Par LED RGBW"], ["15", "Strobo RGB"], ["08", "Mini Brutt"], ["08", "COB LED"], ["05", "Elipsoidais (obrigatório)"], ["02", "Haze"], ["01", "Console MA2 Full"]], "diretrizes": ["Modificações só com consulta prévia à produção", "Todos os itens são responsabilidade da locadora", "Estruturas aterradas (4 pontos: piso, estrutura, P.A., FOH)", "1 pessoa de produção local de apoio", "Mín. 5 carregadores exclusivos (sem dupla função)", "30 águas geladas no palco na passagem", "Camarim pronto na abertura dos portões", "Ninguém mexe em mic/instrumento após o som passado"], "contatos": [["Vaz · Produtor Geral", "(61) 9 9901-5654"], ["Artur Senna · Produtor Técnico", "(61) 9826-8888"], ["Pedro · Técnico de Luz", "(61) 98617-5737"], ["Pedro Fernandes · Light Designer", "(61) 9 9429-4251"]]};
function riderResumoHtml(){const R=RESUMO||{};const e=BZD.esc;
const kv=l=>(l||[]).map(([k,v])=>`<div class="kv"><span class="muted">${e(k)}</span><span style="text-align:right">${e(v)}</span></div>`).join('');
const q=l=>(l||[]).map(([n,d])=>`<div class="kv q"><b>${e(n)}</b><span>${e(d)}</span></div>`).join('');
const dest=t=>e(t).replace(/\*([^*]+)\*/g,'<b style="color:var(--atc)">$1</b>');
const tel=(n,num)=>`<div class="kv"><span>${e(n)}</span><a href="tel:+55${String(num).replace(/\D/g,"")}">${e(num)}</a></div>`;
return `<h3>P.A. & Consoles</h3><div class="card">${R.pa_texto?`<div class="small" style="margin-bottom:8px">${dest(R.pa_texto)}</div>`:''}${kv(R.pa)}</div>
<h3>Palco · Energia · Efeitos</h3><div class="card">${kv(R.palco)}</div>
<h3>Backline</h3><div class="card">${q(R.backline)}</div>
<h3>Luz</h3><div class="card">${R.luz_texto?`<div class="small" style="margin-bottom:8px">${dest(R.luz_texto)}</div>`:''}${q(R.luz)}</div>
<h3>Diretrizes</h3><div class="card"><ul class="l">${(R.diretrizes||[]).map(x=>`<li>${e(x)}</li>`).join('')}</ul></div>
<h3>Contatos</h3><div class="card">${(R.contatos||[]).map(([n,t])=>tel(n,t)).join('')}</div>`}
function renderRider(){
  const tel=(n,num)=>`<div class="kv"><span>${n}</span><a href="tel:+55${num.replace(/\D/g,"")}">${num}</a></div>`;
  const PDF_ID="1MTtB6Gha3q4SG8uSXyvN72b3HTLUdT-X";
  const SL=String.fromCharCode(47);
  const dl="https:"+SL+SL+"drive.google.com"+SL+"uc?export=download&id="+PDF_ID;
  const view="https:"+SL+SL+"drive.google.com"+SL+"file"+SL+"d"+SL+PDF_ID+SL+"view";
  const pasta="https:"+SL+SL+"drive.google.com"+SL+"drive"+SL+"folders"+SL+"1mH7SfJg_ihVb4MEslzz610QLDwoaBMBo";
  $("#riderBody").innerHTML=`
  <div class="card" style="text-align:center;padding:20px 16px;border:2px solid var(--destL)">
    <div style="font-family:'Arquivo';font-size:22px;margin-bottom:14px">Rider Técnico Benzadeus 2026</div>
    
    <a href="${view}" onclick="if(navigator.share){event.preventDefault();navigator.share({title:'Rider Técnico Benzadeus 2026',text:'Rider técnico Benzadeus 2026 (PDF):',url:this.href}).catch(function(){})}" target="_blank" rel="noopener" style="display:block;padding:15px;border-radius:12px;background:var(--dest);color:var(--destTx);font-weight:800;font-size:17px;text-decoration:none;margin-bottom:10px">📤 Compartilhar rider (PDF)</a>
    <a href="${view}" target="_blank" rel="noopener" style="display:block;padding:12px;border-radius:12px;border:1px solid var(--linha);color:var(--tx1);font-weight:600;text-decoration:none">Ver o PDF no Google Drive</a>
    
  </div>
  ${riderResumoHtml()}
<p class="muted small">Fonte: Rider Técnico Benzadeus 2026 (PDF de 21/11/2026, com equipamentos do contratante) · <a href="${pasta}" target="_blank" rel="noopener" style="color:inherit">pasta Rider no Google Drive</a></p>`;
}

