// IA: um lugar só para colar, importar, escrever ou falar (21/12/2026, pedido do Artur: "Acabei com o mural.
// Quero uma parte de IA única, onde transporto, importo e escrevo coisas. Ela interpreta e completa os campos do evento").
// Entra por aqui: o menu de baixo (IA), o Início, o botão "IA neste show", o Compartilhar > BZD, o Falar (voz.js) e o
// formulário técnico do contratante. A IA (ação analisar) devolve, por show, só o que muda; a pessoa confere linha por
// linha e o servidor (ação aplicar) grava cada coisa pelo seu caminho. Ação para a equipe vai para a bzd-acoes e os
// arquivos para a aba Arquivos do show (arquivos.js). O rider da casa continua podendo ser comparado com o nosso.
// Parte da tela agenda.html (etapa 6: telas em módulos): script comum, divide as variáveis globais com as outras partes.
let IA={show:null,anx:[],res:null,trab:null};
const IA_MAX=6,IA_LER=4;
const IA_HOR=[['chegada','Chegada'],['montagem','Montagem'],['passagem','Passagem de som'],['abertura','Abertura da casa']];
const iaEhPdf=f=>f.type==='application/pdf'||/\.pdf$/i.test(f.name||'');
const iaLe=a=>!!(a.ia||a.pdf);
const iaEhTxt=f=>/^text\/(plain|x-vcard|vcard)$/.test(f.type||'')||/\.(txt|vcf)$/i.test(f.name||'');
function iaLerTexto(f){return new Promise((ok,er)=>{const r=new FileReader();r.onload=()=>ok(String(r.result||''));r.onerror=er;r.readAsText(f)})}

/* ---------- entrada: o que a pessoa trouxe ---------- */
async function iaArq(fs){for(const f of [...fs]){try{
    if(iaEhTxt(f)){const t=await iaLerTexto(f);if(/BEGIN:VCARD/i.test(t)){const vc=lerVcards(t);if(vc.length){receberContatoCel(vc[0],vc.length);continue}}$('txt').value=[$('txt').value.trim(),limparConversa(t)].filter(Boolean).join('\n');continue}
    if(IA.anx.length>=IA_MAX){aviso('amsg','No máximo '+IA_MAX+' arquivos de cada vez.','er');break}
    if(f.size>50*1024*1024){aviso('amsg','"'+f.name+'" passa de 50 MB. Suba no Google Drive e cole o link aqui.','er');continue}
    const lidos=IA.anx.filter(iaLe).length;let ia=null,pdf=false;
    if(/^image\//.test(f.type||'')&&lidos<IA_LER){if(window.bzCm&&!IA.anx.length&&await bzCm.receber({texto:'',imgs:[f],pdfs:[]}))continue;ia=await reduz(f)}
    else if(iaEhPdf(f)&&lidos<IA_LER&&f.size<=14*1024*1024)pdf=true; /* PDF sobe inteiro para o armazenamento e o servidor manda para a IA */
    IA.anx.push({nome:f.name||'arquivo',mime:f.type||'',tam:f.size,ia,pdf,arq:f})}catch(e){aviso('amsg','Não consegui abrir '+(f.name||'o arquivo')+'.','er')}}
  iaAnx()}
function iaAnx(){const d=$('iaAnx');if(!d)return;
  d.innerHTML=IA.anx.map((a,i)=>`<button type="button" class="iaCh" onclick="IA.anx.splice(${i},1);iaAnx()" aria-label="Tirar ${esc(a.nome)}">${a.ia&&a.ia.mime!=='application/pdf'?`<img src="data:${a.ia.mime};base64,${a.ia.b64}" alt="">`:`<span aria-hidden="true">${iaEhPdf(a)?'📄':'📎'}</span>`}<span class="iaChN">${esc(a.nome)}</span><span aria-hidden="true">✕</span></button>`).join('')+
    (IA.anx.some(a=>!iaLe(a))?`<div class="sub">${IA.anx.filter(a=>!iaLe(a)).length===1?'Um arquivo':'Alguns arquivos'} a IA não lê (só guarda no show).</div>`:'')}
function iaCola(e){const fs=[...((e.clipboardData&&e.clipboardData.items)||[])].filter(x=>x.type.startsWith('image/')).map(x=>x.getAsFile()).filter(Boolean);if(fs.length){e.preventDefault();iaArq(fs)}}
async function iaColaClip(){try{const its=await navigator.clipboard.read();const bs=[];for(const it of its){const t=it.types.find(x=>x.startsWith('image/'));if(t){const b=await it.getType(t);bs.push(new File([b],'print.'+(t.split('/')[1]||'png'),{type:t}))}}if(bs.length){await iaArq(bs);return true}}catch(e){}return false}
async function colar(){try{const c=await navigator.clipboard.readText().catch(()=>'');if(!c.trim()&&await iaColaClip())return analisar();if(!c.trim())return aviso('amsg','A área de transferência está vazia. No WhatsApp, segure a mensagem e toque em Copiar.','er');$('txt').value=c;analisar()}catch(e){$('txt').focus();aviso('amsg','Não consegui ler a cópia. Toque e segure na caixa e escolha Colar.','q')}}
/* Compartilhar > BZD: texto, prints e PDFs que chegaram de outro app (vCard e cartão de embarque já foram tratados antes) */
async function iaReceber(o){aba('lancar');if(o.texto)$('txt').value=limparConversa(o.texto);
  await iaArq([...(o.imgs||[]).map((b,i)=>new File([b],'imagem '+(i+1)+'.'+((b.type||'image/jpeg').split('/')[1]||'jpg'),{type:b.type||'image/jpeg'})),...(o.pdfs||[]).map((b,i)=>new File([b],'documento '+(i+1)+'.pdf',{type:'application/pdf'}))]);
  if($('txt').value.trim()||IA.anx.some(iaLe))analisar();else aviso('amsg','Não consegui ler o que foi compartilhado.','er')}

/* ---------- a IA preso a um show (botão "IA neste show", formulário do contratante) ---------- */
function iaDoShow(id,texto){iaLimpar();IA.show=id;aba('lancar');iaPara();if(texto){$('txt').value=texto;analisar()}else{const t=$('txt');if(t&&matchMedia('(pointer:fine)').matches)t.focus()}}
function iaSolta(){IA.show=null;iaPara()}
function iaPara(){const d=$('iaPara');if(!d)return;const s=IA.show&&SHOWS.find(x=>x.id===IA.show);d.hidden=!s;d.innerHTML=s?`<span>Neste show: <b>${esc(rDt(s.data))} · ${esc(s.titulo)}</b></span><button type="button" class="rsLk" onclick="iaSolta()" aria-label="Não prender a um show">trocar</button>`:''}
/* formulário técnico respondido: a resposta mais nova vai para a IA, já preso ao show */
async function iaForm(id,b){const t0=b&&b.textContent;try{if(b){b.disabled=true;b.innerHTML='<span class="spin"></span> Buscando…'}const r=await api('ia_historico',{show_id:id});const f=(r.itens||[]).find(x=>/^Formul[áa]rio/.test(x.autor||''));if(!f)return alert('Não achei a resposta do formulário deste show.');iaDoShow(id,f.texto)}catch(e){alert(e instanceof TypeError?'Sem internet agora.':e.message)}finally{if(b&&document.body.contains(b)){b.disabled=false;b.textContent=t0}}}

/* ---------- interpretar ---------- */
/* PDF (da locadora, rider, contrato) sobe inteiro para o armazenamento: o servidor lê de lá e manda todas as páginas para a IA */
async function iaSobe(f){const ext=(String(f.name||'').match(/\.([a-z0-9]{1,5})$/i)||[,'pdf'])[1].toLowerCase();const u=await api('ia_upload_url',{ext,tamanho:f.size});const r=await fetch(u.signedUrl,{method:'PUT',headers:{'Content-Type':f.type||'application/pdf'},body:f});if(!r.ok)throw new Error('Não consegui enviar '+f.name+'. Tente de novo.');return u.path}
/* A leitura roda no servidor em segundo plano (ação ia_ler; ia-fundo.js acompanha): dá para sair da tela, ir para o
   Início ou fechar o app, e ao voltar a IA está lendo ainda ou com o resultado pronto (23/12, pedido do Artur).
   Fotos e PDFs sobem antes para o armazenamento, assim o servidor lê de lá e, ao salvar, só move o arquivo para o show. */
function iaFoto(a){const m=a.ia.mime||'image/jpeg',bin=atob(a.ia.b64),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);
  return new File([u],String(a.nome||'imagem').replace(/\.[^.]*$/,'')+'.'+(m.split('/')[1]==='png'?'png':m.split('/')[1]==='webp'?'webp':'jpg'),{type:m})}
function iaBt(lendo){const b=$('bAn');if(!b)return;b.disabled=!!lendo;if(lendo)b.innerHTML='<span class="spin"></span> Lendo…';else b.textContent='Interpretar'}
function iaLendo(){iaBt(1);$('iaRes').innerHTML=`<div class="card iaLe" role="status"><span class="spin"></span><div><b>A IA está lendo.</b><div class="sub">Pode ir para outras telas ou fechar o app: a leitura continua e o resultado aparece aqui.</div></div></div>`}
async function analisar(){let t=$('txt').value.trim();const ler=IA.anx.filter(iaLe);if(!t&&!ler.length){if(IA.anx.length)aviso('amsg','A IA não lê esses arquivos. Escreva o que eles são ou mande um PDF ou uma foto.','q');return}
  t=t?limparConversa(t):'';const b=$('bAn');b.disabled=true;b.innerHTML='<span class="spin"></span> '+(ler.length?'Enviando '+(ler.length>1?'os arquivos':'o arquivo')+'…':'Enviando…');aviso('amsg','');$('iaRes').innerHTML='';IA.res=null;
  try{for(const a of ler)if(!a.caminho)a.caminho=await iaSobe(a.pdf?a.arq:iaFoto(a));
    const r=await api('ia_ler',{texto:t,arquivos:ler.map(a=>({caminho:a.caminho})),arquivos_nomes:IA.anx.map(a=>a.nome),show_id:IA.show||undefined});
    IA.trab=r.trabalho;BZD.iaTrab.comeca({id:r.trabalho,show:IA.show||'',texto:t.slice(0,30000),anx:IA.anx.map(a=>({nome:a.nome,mime:a.mime,caminho:a.caminho||''})),desde:Date.now()});iaLendo()}
  catch(e){iaBt(0);aviso('amsg',e instanceof TypeError?'Sem internet agora. Tente de novo quando o sinal voltar.':e.message,'er')}}
/* terminou (ia-fundo.js avisa) ou a pessoa voltou para a tela de IA: mostra o que já tem */
function iaFim(t,r){if(r.estado==='pronto'&&r.resultado){IA.trab=t.id;IA.res=r.resultado;iaBt(0);iaMostra(IA.res);BZD.iaTrab.visto();return}
  if(r.estado==='erro')iaParou(t,r)}
/* a leitura parou (24/12): a mensagem volta para a caixa e um toque manda de novo; nada some até mandar outra ou descartar */
function iaParou(t,r){iaBt(0);const tx=$('txt'),m=r.texto||t.texto||'';if(tx&&m&&tx.value.trim().length<m.length)tx.value=m;
  if(!IA.anx.length&&Array.isArray(r.arquivos))IA.anx=r.arquivos.filter(a=>a&&a.caminho).map((a,i)=>({nome:((t.anx||[])[i]||{}).nome||'arquivo',mime:'application/pdf',caminho:a.caminho,pdf:true,arq:{name:'arquivo',type:'application/pdf'}}));iaAnx();
  $('iaRes').innerHTML=`<div class="card iaLe iaParou" role="alert"><div><b>A leitura parou.</b><div class="sub">${esc(r.motivo||r.erro||t.erro||'O servidor não terminou.')} Sua mensagem continua na caixa acima.</div><button class="btn" type="button" onclick="analisar()">Mandar de novo</button></div></div>`;
  BZD.iaTrab.visto()}
async function iaRetoma(){const t=BZD.iaTrab&&BZD.iaTrab.ler();if(!t||(IA.trab===t.id&&(IA.res||t.estado==='lendo')))return;
  /* a página foi recarregada ou veio do Início: refaz a entrada com o que ficou guardado */
  IA.trab=t.id;if(t.show&&!IA.show)IA.show=t.show;const tx=$('txt');if(tx&&!tx.value.trim()&&t.texto)tx.value=t.texto;
  if(!IA.anx.length)IA.anx=(t.anx||[]).filter(a=>a.caminho).map(a=>({nome:a.nome,mime:a.mime,caminho:a.caminho,pdf:true,arq:{name:a.nome,type:a.mime}}));iaAnx();iaPara();
  if(t.estado==='lendo'){iaLendo();BZD.iaTrab.olhar();return}
  if(t.estado==='erro'&&t.visto)return iaParou(t,{});
  try{iaFim(t,await api('ia_trabalho',{id:t.id}))}catch(e){if(/não encontrada/i.test(e.message||''))BZD.iaTrab.limpar();else if(e.dados&&e.dados.estado)iaFim(t,e.dados)}}
if(window.BZD&&BZD.iaTrab)BZD.iaTrab.ouvir((t,r)=>{if(typeof ABA0!=='undefined'&&ABA0==='lancar'){IA.trab=null;iaRetoma()}else brinde(r.estado==='pronto'?'A IA terminou de ler. Toque em IA para conferir.':'A leitura da IA parou. Toque em IA para mandar de novo.')});

/* ---------- conferir: uma linha por mudança, cada uma com caixa ---------- */
function iaLin(k,rot,val,antes,o={}){const ed=o.ed!==false;
  return `<label class="iaR${o.cls?' '+o.cls:''}"><input type="checkbox" class="iaC" data-k="${esc(k)}"${o.off?'':' checked'}><span class="iaB"><span class="iaN">${esc(rot)}</span>${o.html?o.html:ed?`<input class="iaV" data-v="${esc(k)}" value="${esc(val)}" aria-label="${esc(rot)}"${o.tipo?` type="${o.tipo}"`:''}>`:`<span class="iaT">${esc(val)}</span>`}${antes?`<s class="iaA">${esc(antes)}</s>`:''}</span></label>`}
function iaBloco(tit,h){return h?`<div class="iaBl"><div class="iaBt">${esc(tit)}</div>${h}</div>`:''}
const IA_EQ=v=>v==='SIM'?'a casa tem':v==='NÃO'?'a casa não tem (a banda leva)':v;
function iaItem(r,it,i,n){const a=it.atual||{},op=r.opcoes||[],dt=d=>rDt(d),cev=k=>((CEV.find(x=>x[0]===k)||[])[1]||k);
  const fixo=i===0&&IA.show&&SHOWS.find(x=>x.id===IA.show);if(fixo&&it.show_id!==IA.show){it.motivo='Você abriu a IA neste show. '+(it.motivo||'');it.show_id=IA.show;it.atual=a}
  const novo=!it.show_id&&/^\d{4}-\d{2}-\d{2}$/.test(it.data_show||'');
  const sel=`<select class="iaSh" aria-label="Show" onchange="iaNovoTog(${i})">${novo?`<option value="__novo">➕ Criar show ${esc(dt(it.data_show))}${it.titulo_sugerido?' · '+esc(it.titulo_sugerido):''}</option>`:''}<option value="">Escolha o show</option>${!novo?'<option value="__novo">➕ Criar show novo</option>':''}${op.map(o=>`<option value="${esc(o.id)}"${o.id===it.show_id?' selected':''}>${esc(dt(o.data))} · ${esc(o.titulo)}</option>`).join('')}${fixo&&!op.some(o=>o.id===fixo.id)?`<option value="${esc(fixo.id)}" selected>${esc(dt(fixo.data))} · ${esc(fixo.titulo)}</option>`:''}</select>
    <div class="iaNovo${novo?'':' hide'}"><label>Data do show novo<input class="iaND" type="date" value="${esc(/^\d{4}-\d{2}-\d{2}$/.test(it.data_show||'')?it.data_show:'')}"></label><label>Nome do show novo<input class="iaNT" value="${esc(it.nome_evento||it.titulo_sugerido||'')}" placeholder="Ex.: Flamengo"></label></div>`;
  let h='';
  const show=[];
  if(it.nome_evento&&!novo)show.push(iaLin('titulo','Nome do evento',it.nome_evento,a.titulo));
  if(it.casa)show.push(iaLin('casa','Casa de show',it.casa,a.casa));
  if(it.endereco)show.push(iaLin('endereco','Local (abre no Waze)',it.endereco,a.local));
  if(it.inicio||it.fim)show.push(iaLin('hora','Horário do show','',[a.inicio,a.fim].filter(Boolean).join('–'),{html:`<span class="iaHr"><input class="iaV" data-v="inicio" type="time" value="${esc(it.inicio||a.inicio||'')}" aria-label="Início do show"><input class="iaV" data-v="fim" type="time" value="${esc(it.fim||a.fim||'')}" aria-label="Fim do show"></span>`}));
  for(const [k,rot] of IA_HOR)if((it.horarios||{})[k])show.push(iaLin('h:'+k,rot,it.horarios[k],(a.horarios||{})[k]));
  if(it.hotel)show.push(iaLin('hotel','Hotel',it.hotel,a.hotel));
  if(it.transporte)show.push(iaLin('transporte','Transporte',it.transporte,a.transporte));
  h+=iaBloco('No show',show.join(''));
  h+=iaBloco('Equipamentos do contratante',Object.entries(it.equip||{}).map(([k,v])=>/^Mesa de (som|luz)$/.test(k)&&!/^(SIM|NÃO)$/.test(v)?iaLin('e:'+k,k,v,(it.equip_antes||{})[k]):iaLin('e:'+k,k,IA_EQ(v),IA_EQ((it.equip_antes||{})[k]||''),{ed:false})).join(''));
  if(r.edita){
    h+=iaBloco('Pessoas do evento',(it.contatos||[]).map((c,j)=>iaLin('c:'+j,cev(c.papel),c.nome+(c.telefone?' · '+c.telefone:''),'',{ed:false,html:`<span class="iaT">${esc(c.nome)}${c.telefone?' · '+esc(c.telefone):''} <em class="iaTg">${c.contato_id?'já está nos contatos':r.cria_contato?'contato novo':'vai para as anotações'}</em></span>`})).join(''));
    h+=iaBloco('Alertas do show',(it.alertas||[]).map((x,j)=>iaLin('a:'+j,x.nivel==='critico'?'Alerta importante':'Alerta',x.texto,'',{cls:x.nivel==='critico'?'iaCr':''})).join(''));
    if(it.ficha){const f=it.ficha,L=[['pa','PA'],['mesa','Mesas'],['monitores','Monitores'],['energia','Energia'],['outros','Outros']].filter(([k])=>f[k]);h+=iaBloco('Ficha da casa',iaLin('ficha',f.nome,'','',{ed:false,html:`<span class="iaT">${L.map(([k,rot])=>`<b>${esc(rot)}:</b> ${esc(f[k])}`).join('<br>')}</span>`}))}
  }
  if(it.registro)h+=iaBloco('Anotações do show',iaLin('reg','Vai para as anotações','','',{html:`<textarea class="iaV" data-v="reg" rows="${Math.min(8,Math.max(2,it.registro.split('\n').length))}" aria-label="Anotações">${esc(it.registro)}</textarea>`}));
  h+=iaBloco('Sai das anotações (ficou velho)',(it.remover||[]).map((l,j)=>iaLin('r:'+j,'Tirar','','',{ed:false,html:`<s class="iaT">${esc(l)}</s>`})).join(''));
  if(it.acao&&r.cria_acao){const x=it.acao;h+=iaBloco('Ação para a equipe',iaLin('acao',x.setor,x.texto+(x.responsavel?' · '+x.responsavel:'')+(x.prazo_data?' · até '+dt(x.prazo_data):''),'',{ed:false}))}
  if(i===0&&r.edita&&IA.anx.length)h+=iaBloco('Arquivos',iaLin('arq','Guardar na aba Arquivos do show',IA.anx.length===1?IA.anx[0].nome:IA.anx.length+' arquivos','',{ed:false})+`<label class="iaSo"><input type="checkbox" class="iaRs"> Só produção (some para quem não edita shows)</label>`);
  if(!h)h='<div class="sub">A IA não achou nada novo para este show.</div>';
  return `<div class="card iaIt" id="mi${i}">${n>1?`<label class="iaUsa"><input type="checkbox" class="iaOn" checked> Usar este</label>`:''}${sel}${it.motivo||it.confianca?`<div class="sub iaMot">${it.confianca&&it.confianca!=='alta'?'Confiança '+esc(it.confianca)+'. ':''}${esc(it.motivo||'')}</div>`:''}${h}</div>`}
function iaMostra(r){const L=r.itens||[],real=IA.anx.length&&IA.anx.every(a=>a.arq instanceof Blob),vg=r.viagem&&window.bzVo&&pode('agenda',2)&&real?'<button class="btn sec" onclick="iaViagem()">🧳 Lançar como viagem (passagem ou cartão)</button>':'';
  if(!L.length){$('iaRes').innerHTML=vg?`<div class="card iaFim"><div class="sub">É uma passagem ou cartão de embarque.</div>${vg}</div>`:'';return aviso('amsg',vg?'':'A IA não achou informação de show nisso.'+(r.pergunta?' '+r.pergunta:''),'q')}
  const pdf=real&&IA.anx.some(iaLe)&&(IA.anx.some(iaEhPdf)||L.some(x=>x.ficha)); /* arquivo guardado de antes (app reaberto) já não está no celular: sem viagem nem comparar rider */
  $('iaRes').innerHTML=`<div class="card iaTop"><div class="tt">Confira antes de salvar</div><div class="sub">${L.length>1?L.length+' shows nesta mensagem. ':''}Desmarque o que não quiser. Toque num texto para mudar.</div>${r.pergunta?`<div class="msg q">❓ ${esc(r.pergunta)}</div>`:''}</div>`+
    L.map((it,i)=>iaItem(r,it,i,L.length)).join('')+
    `<div class="card iaFim"><button class="btn" id="bIA" onclick="iaSalvar()">${L.length>1?'Salvar nos shows marcados':'Salvar no show'}</button>${vg}${pdf?'<button class="btn sec" onclick="iaRider()">Comparar com o nosso rider</button>':''}<button class="btn sec" onclick="iaLimpar()">Descartar</button></div>`;
  $('iaRes').firstElementChild.scrollIntoView({behavior:'smooth',block:'start'})}
function iaNovoTog(i){const c=$('mi'+i);if(c)c.querySelector('.iaNovo').classList.toggle('hide',c.querySelector('.iaSh').value!=='__novo')}
/* passagem ou cartão de embarque: vai para o Lançar viagem (voos.js) com os mesmos arquivos */
async function iaViagem(){const a=await Promise.all(IA.anx.map(x=>bzVo.lerArq(x.arq)));bzVo.folha(IA.show||'',a)}
/* rider da casa: os PDFs e fotos vão para a comparação com o nosso rider (agenda-lancar.js) */
async function iaRider(){const n=4-RC.length;for(const a of IA.anx.filter(iaLe).slice(0,n))RC.push(a.ia?{...a.ia,nome:a.nome}:{mime:'application/pdf',b64:await rcLer(a.arq),nome:a.nome});rcMostra();const s=$('rcShow'),id=IA.show||(IA.res&&IA.res.itens&&IA.res.itens[0]&&IA.res.itens[0].show_id);if(s&&id)s.value=id}

/* ---------- salvar o que ficou marcado ---------- */
function iaLer(c,it){const on=k=>!!c.querySelector(`.iaC[data-k="${CSS.escape(k)}"]:checked`),v=k=>{const e=c.querySelector(`.iaV[data-v="${CSS.escape(k)}"]`);return e?e.value.trim():''};
  const d={};if(on('titulo'))d.titulo=v('titulo');if(on('casa'))d.casa=v('casa');if(on('endereco'))d.endereco=v('endereco');if(on('hora')){d.inicio=v('inicio');d.fim=v('fim')}
  if(on('hotel'))d.hotel=v('hotel');if(on('transporte'))d.transporte=v('transporte');
  const h={};for(const [k] of IA_HOR)if(on('h:'+k))h[k]=v('h:'+k);if(Object.keys(h).length)d.horarios=h;
  const eq={};for(const [k,x] of Object.entries(it.equip||{}))if(on('e:'+k))eq[k]=c.querySelector(`.iaV[data-v="${CSS.escape('e:'+k)}"]`)?v('e:'+k):x;if(Object.keys(eq).length)d.equip=eq;
  d.contatos=(it.contatos||[]).filter((x,j)=>on('c:'+j));d.alertas=(it.alertas||[]).map((x,j)=>on('a:'+j)?{nivel:x.nivel,texto:v('a:'+j)}:null).filter(x=>x&&x.texto);
  if(it.ficha&&on('ficha'))d.ficha=it.ficha;if(on('reg'))d.registro=v('reg');d.remover=(it.remover||[]).filter((x,j)=>on('r:'+j));
  return {d,acao:it.acao&&on('acao')?it.acao:null,arq:on('arq'),rs:!!(c.querySelector('.iaRs')||{}).checked}}
async function iaSalvar(){const r=IA.res;if(!r)return;const b=$('bIA');b.disabled=true;b.innerHTML='<span class="spin"></span> Salvando…';
  const ok=[],er=[];let abre=null,casa='';
  for(let i=0;i<r.itens.length;i++){const c=$('mi'+i),it=r.itens[i];if(!c||(c.querySelector('.iaOn')&&!c.querySelector('.iaOn').checked))continue;
    let id=c.querySelector('.iaSh').value;const x=iaLer(c,it),nome=n=>'show '+(r.itens.length>1?(i+1)+' ':'')+n;
    if(!id){er.push(nome('sem show escolhido'));continue}
    try{if(id==='__novo'){const data=c.querySelector('.iaND').value;if(!/^\d{4}-\d{2}-\d{2}$/.test(data)){er.push(nome('novo sem data'));continue}const nv=await novoNaAgenda({data,titulo:c.querySelector('.iaNT').value.trim()||it.titulo_sugerido||'Show',local:x.d.endereco||''});id=nv.id;casa+=casaMsg(nv.r)}
      const g=await api('aplicar',{show_id:id,entrada_id:r.entrada_id,...x.d});const f=[...(g.feito||[])];
      if(x.acao)try{await BZD.chamar('bzd-acoes','acao_salvar',{dados:{acao:x.acao.texto,setor:x.acao.setor,tema:'Show',responsavel_id:x.acao.responsavel_id||undefined,prazo:x.acao.prazo_data?'Até '+rDt(x.acao.prazo_data):'A definir',prazo_data:x.acao.prazo_data||undefined}},{codigo:COD});f.push('ação')}catch(e){er.push('ação: '+e.message)}
      if(x.arq)for(const a of IA.anx)try{await bzArqSubir(id,a.arq,x.rs,a.caminho);a.caminho=null;f.push('arquivo')}catch(e){er.push(a.nome+': '+(e instanceof TypeError?'sem internet':e.message))}
      ok.push([id,f]);if(IA.show===id||r.itens.length===1)abre=id}
    catch(e){er.push(nome(e instanceof TypeError?'sem internet':e.message))}}
  b.disabled=false;b.textContent=r.itens.length>1?'Salvar nos shows marcados':'Salvar no show';
  if(!ok.length)return aviso('amsg','Nada foi salvo. '+er.join('; '),'er');
  const n=(f,k,u,p)=>{const q=f.filter(x=>x===k).length;return q?(q>1?q+' '+p:u):''};
  const tx=ok.map(([id,f])=>{const s=SHOWS.find(y=>y.id===id);const p=[f.includes('show')?'campos do show':'',n(f,'contato','1 contato','contatos'),n(f,'alerta','1 alerta','alertas'),f.includes('ficha')?'ficha da casa':'',n(f,'ação','1 ação','ações'),n(f,'arquivo','1 arquivo','arquivos')].filter(Boolean);return (s?s.titulo:'show novo')+(p.length?': '+p.join(', '):'')}).join(' · ');
  const msg='Salvo. '+tx+'.'+casa+(er.length?' Faltou: '+er.join('; '):'');iaLimpar();await carregar();if(abre&&SHOWS.find(y=>y.id===abre)){abrirShow(abre);brinde(msg)}else aviso('amsg',msg,er.length?'q':'ok')}
function iaLimpar(){IA.anx=[];IA.res=null;IA.show=null;IA.trab=null;if(BZD.iaTrab)BZD.iaTrab.limpar();if($('txt'))$('txt').value='';if($('iaRes'))$('iaRes').innerHTML='';iaAnx();iaPara()}
