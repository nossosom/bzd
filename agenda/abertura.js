/* Antes de desenhar a tela: modo dia/noite escolhido e a placa de abertura (só na primeira tela da visita).
   O desenho da placa fica em abertura.css. */
try{var m=localStorage.getItem('bzd_modo');if(m==='dia'||m==='noite')document.documentElement.dataset.modo=m}catch(e){}
try{if(!sessionStorage.bzAbriu&&!matchMedia('(prefers-reduced-motion: reduce)').matches){document.documentElement.classList.add('bzAbre');sessionStorage.bzAbriu=1;setTimeout(function(){document.documentElement.classList.remove('bzAbre')},1000)}}catch(e){}
