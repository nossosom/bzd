// Início: aviso para instalar o app
// Parte da tela index.html (etapa 6: telas em módulos), carregada no mesmo lugar onde o código ficava.
(function(){var b=document.getElementById('instBox'),t=document.getElementById('instTxt'),btn=document.getElementById('instBtn'),h=document.getElementById('instHome'),ev=null,ua=navigator.userAgent;
var st=window.matchMedia('(display-mode: standalone)').matches||navigator.standalone;
function msg(){if(/FBAN|FBAV|Instagram|WhatsApp|; wv\)/i.test(ua))return 'Você abriu pelo navegador do WhatsApp. Toque nos <b>⋮</b> e escolha <b>Abrir no Chrome</b>; lá toque de novo em <b>Instalar app</b>.';if(/iPhone|iPad|iPod/.test(ua))return 'No <b>Safari</b>, toque em <b>Compartilhar</b> (quadrado com seta ↑) e depois em <b>Adicionar à Tela de Início</b>.';return 'No Chrome, toque nos <b>⋮</b> lá em cima e escolha <b>Instalar app</b> (ou <b>Adicionar à tela inicial</b>).'}
function show(){if(ev){try{ev.prompt();ev.userChoice.then(function(){b.style.display='none';ev=null});return}catch(e){}}t.innerHTML=msg();btn.style.display='none';b.style.display='block'}
window.addEventListener('beforeinstallprompt',function(e){e.preventDefault();ev=e;if(h)h.style.display=''});
window.addEventListener('appinstalled',function(){if(h)h.style.display='none';b.style.display='none'});
if(h){h.onclick=show;if(!st)h.style.display=''}
btn.onclick=show;
if('serviceWorker' in navigator){navigator.serviceWorker.register('sw.js');navigator.serviceWorker.register('../sw.js')}})();
