/* PRÉVIA: dados de demonstração. Não fala com o servidor e não mexe no login de ninguém. Apagar depois. */
(function(){
  var perfil=(location.search.match(/[?&]p=([a-z]+)/)||[])[1]||'admin';
  var mem={};try{mem=JSON.parse(sessionStorage.getItem('prev_ls_'+perfil)||'{}')}catch(e){}
  function sv(){try{sessionStorage.setItem('prev_ls_'+perfil,JSON.stringify(mem))}catch(e){}}
  var LS={getItem:function(k){return k in mem?mem[k]:null},setItem:function(k,v){mem[k]=String(v);sv()},removeItem:function(k){delete mem[k];sv()},clear:function(){mem={};sv()},key:function(i){return Object.keys(mem)[i]||null},get length(){return Object.keys(mem).length}};
  try{Object.defineProperty(window,'localStorage',{value:LS,configurable:true})}catch(e){}
  var PERM={admin:{},banda:{mais:0,acoes:1,mural:2,rider:1,agenda:1,equipe:0,lancar:0,contatos:1,checklist:2}}[perfil]||{};
  var papel=perfil==='admin'?'admin':'equipe';
  LS.setItem('bzd_cod','0000');LS.setItem('bzd_eu',JSON.stringify({nome:'Prévia',papel:papel,perm:PERM}));LS.setItem('bzd_perm',JSON.stringify(PERM));
  if(navigator.serviceWorker){try{Object.defineProperty(navigator,'serviceWorker',{value:{register:function(){return Promise.resolve()},addEventListener:function(){},controller:null,ready:new Promise(function(){})}})}catch(e){}}
  var d=function(n){return new Date(Date.now()-3*36e5+n*864e5).toISOString().slice(0,10)};
  var T=['Festival de Verão – Brasília/DF','Casa do Samba – Goiânia/GO','Aniversário da cidade – Formosa/GO','Teatro Nacional – Brasília/DF','Arena Sul – Uberlândia/MG','Clube do Choro – Brasília/DF'];
  var shows=T.map(function(t,i){return {id:'p'+i,data:d([2,5,9,13,20,27][i]),inicio:['21:00','22:30','20:00','19:00','23:00','18:00'][i],fim:'',titulo:t,local:t.split(' – ')[1],status:['CONFIRMADO','CONFIRMADO','A CONFIRMAR','CONFIRMADO','A CONFIRMAR','CONFIRMADO'][i],info:'Mesa de som: SIM\nPA: SIM\nHotel: Ibis Centro',hotel:'Ibis Centro',alertas:i===0?[{id:'a1',nivel:'aviso',texto:'Som da casa só chega às 16h.',quem:['Prévia'],por:'Artur',em:d(0)}]:[],contatos_evento:{},contatos_evento_det:{}}});
  var ck={total:42,por:{p0:{'ida-origem':42,'ida-destino':30},p1:{'ida-origem':10}}};
  var items=[];['Mesa e racks','Microfones','Cabos','Backline'].forEach(function(c,ci){for(var k=0;k<(ci===0?6:12);k++)items.push({cat:c,name:c+' '+(k+1),id:'i'+ci+'_'+k,fixo:ci===0})});
  var marks={};items.forEach(function(it,k){if(k<42)marks['p0__ida-origem__'+it.id]={checked:true,quem:'Raul',quando:'13/12 10:00'};if(k<30)marks['p0__ida-destino__'+it.id]={checked:true,quem:'Raul',quando:'13/12 15:00'};if(k<10)marks['p1__ida-origem__'+it.id]={checked:true,quem:'Raul',quando:'13/12 10:00'}});
  var acoes=[
{id:1,ordem:1,acao:'Trocar cabo XLR do bumbo',responsavel:'Prévia',responsavel_id:1,prazo:'Antes do ensaio',prazo_data:d(-2),status:'A fazer',tema:'Técnica',setor:'Técnica',atualizado_em:d(-3)},
{id:2,ordem:2,acao:'Orçar in-ear novo para a voz',responsavel:'Raul',responsavel_id:2,prazo:'Antes de São Paulo',prazo_data:d(4),status:'Em andamento',tema:'Técnica',setor:'Técnica',atualizado_por:'Raul',atualizado_em:d(-1)},
{id:3,ordem:3,acao:'Revisar rider da Casa do Samba',responsavel:'Prévia',responsavel_id:1,prazo:'A definir',status:'Concluído',tema:'Show',setor:'Técnica',atualizado_em:d(-5)},
{id:4,ordem:4,acao:'Confirmar horário de passagem de som em Goiânia',responsavel:'Ana',responsavel_id:3,prazo:'Semana que vem',status:'A fazer',tema:'Horários',setor:'Produção',atualizado_em:d(-2)},
{id:5,ordem:5,acao:'Mandar setlist atualizado para a equipe',responsavel:'Prévia',responsavel_id:1,prazo:'Semana que vem',status:'Em andamento',tema:'Comunicação',setor:'Direção musical',atualizado_em:d(-1)},
{id:6,ordem:6,acao:'Criar grupo de avisos da turnê',responsavel:'Ana',responsavel_id:3,prazo:'A definir',status:'Concluído',tema:'Comunicação',setor:'Produção',atualizado_em:d(-6)},
{id:8,ordem:8,acao:'Testar microfone sem fio reserva',responsavel:'Prévia',responsavel_id:1,prazo:'A definir',prazo_data:d(1),status:'A fazer',tema:'Técnica',setor:'Técnica',atualizado_em:d(-1)},
{id:7,ordem:7,acao:'Ensaiar entradas do bloco 2',responsavel:'Banda',responsavel_id:4,prazo:'Próximo ensaio',status:'A fazer',tema:'Show',setor:'Banda',atualizado_em:d(-1)}];
  var R={login:{nome:'Prévia',papel:papel,perfil:'',perm:PERM},shows:{shows:shows,ck:ck,eqNomes:['Artur','Prévia','Raul']},contatos:{contatos:[{id:1,nome:'Raul (PA)',telefone:'61999990000',funcao:'Técnico de PA',grupo:'Equipe'},{id:2,nome:'Casa do Samba',telefone:'62988880000',funcao:'Produção local',grupo:'Casas'}]},mural_listar:{itens:[]},equipe:{equipe:[]},perfis:{perfis:[]},ics_link:{url:'https://exemplo.invalid/bzd?ics=1&t=x'}};
  var GS={getData:{items:items,shows:shows.map(function(s){return{id:s.id,date:s.data,name:s.titulo,alertas:s.alertas}}),marks:marks,user:{email:'Prévia',nome:'Prévia',canEdit:true},pends:[]},getMarks:marks,getAgenda:shows.map(function(s){return{date:s.data,ini:s.inicio,fim:'',status:s.status,title:s.titulo,local:s.local,det:s.info,showId:s.id}})};
  var fetch0=window.fetch;
  window.fetch=function(u,o){u=String(u);if(!/supabase\.co\/functions/.test(u))return fetch0.apply(this,arguments);var b={};try{b=JSON.parse(o&&o.body||'{}')}catch(e){}
    var r;if(!window.__EVS)window.__EVS=[{acao_id:2,autor:'Raul',criado_em:d(-1),texto:'Pedi orçamento em duas lojas, respondem até sexta.',status_de:'A fazer',status_para:'Em andamento',fotos:[]}];if(/bzd-acoes/.test(u)&&b.acao==='acao_prazo'){acoes.forEach(function(a){if(a.id===b.id){var f=function(pd,pz){return pd?pd.slice(8,10)+'/'+pd.slice(5,7):(pz&&pz!=='A definir'?pz:'sem prazo')};window.__EVS.unshift({acao_id:a.id,autor:'Prévia',criado_em:new Date().toISOString(),texto:b.desfazer?'Desfez a troca de prazo (voltou para '+f(b.prazo_data,b.prazo)+')':'Mudou o prazo de '+f(a.prazo_data,a.prazo)+' para '+f(b.prazo_data,b.prazo),status_de:a.status,status_para:a.status,fotos:[]});a.prazo=b.prazo;a.prazo_data=b.prazo_data}});r={ok:true}}else if(/bzd-acoes/.test(u)&&b.acao==='acao_status'){acoes.forEach(function(a){if(a.id===b.id)a.status=b.status});r={ok:true}}else if(/bzd-acoes/.test(u))r={eu:{id:1,nome:'Prévia',papel:papel,perfil:'tecnica',editaTudo:papel==='admin',veTudo:true},acoes:acoes,evolucoes:window.__EVS,pessoas:[],respSetor:{},fotosUrl:{}};else if(b.acao==='gs')r={r:GS[b.fn]!==undefined?GS[b.fn]:{}};else r=R[b.acao]||{ok:true};
    var txt=JSON.stringify(r);return new Promise(function(ok){setTimeout(function(){ok(new Response(txt,{status:200,headers:{'Content-Type':'application/json'}}))},120)})};
})();
