// Início: utilitários
// Parte da tela index.html (etapa 6: telas em módulos). Script comum: as partes dividem as mesmas variáveis globais
// e são carregadas na ordem em que aparecem na página.
/* ================= UTIL ================= */
const $ = s=>document.querySelector(s);
const esc = BZD.esc;
const pad=n=>String(n).padStart(2,"0");
const now=new Date(); const TODAY=`${now.getFullYear()}-${pad(now.getMonth()+1)}-${pad(now.getDate())}`;
const MES=["jan","fev","mar","abr","mai","jun","jul","ago","set","out","nov","dez"];
const MESF=["Janeiro","Fevereiro","Março","Abril","Maio","Junho","Julho","Agosto","Setembro","Outubro","Novembro","Dezembro"];
const DOW=["dom","seg","ter","qua","qui","sex","sáb"];
const dParts=d=>{const [y,m,dd]=d.split("-").map(Number);const dt=new Date(y,m-1,dd);return {y,m,dd,dow:DOW[dt.getDay()]}};
const ls={get(k,d){try{const v=localStorage.getItem(k);return v?JSON.parse(v):d}catch(e){return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};

