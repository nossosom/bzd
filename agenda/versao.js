/* Versão nova do app (23/12/2026). Toda publicação grava agenda/versao.json com a versão da cópia publicada
   (a mesma de BZD.VER, carimbada por ferramentas/versoes.mjs). Esta parte compara o que está rodando com o que
   está publicado, direto da internet e sem passar por cópia guardada:
   ao abrir, ao voltar para a aba ou para a janela (no PC trocar de janela não esconde a aba, então conta o foco),
   ao voltar o sinal e a cada 5 minutos com a tela aberta. Achou versão mais nova: recarrega quando ninguém está
   digitando; com algo escrito e não gravado, mostra o aviso com o botão Atualizar e recarrega sozinha quando a
   pessoa terminar (fechar o editor ou gravar). Cópia local e testes (BZD.VER = 'dev') não conferem. */
(function () {
  if (window.bzNovaV || !window.BZD) return; window.bzNovaV = 1;
  var pend = false, ult = 0, ultSw = 0, CADA = 300000;
  function versao(v) { return /^\d{12}$/.test(String(v || '')); }
  /* só conta o que a pessoa escreveu e ainda não gravou: campo aberto com o valor de sempre (folha de horários, edição do show)
     não segura a versão nova, senão a cópia antiga continua gravando (Confra Sabin, 18/12/2026) */
  function mexido(x) {
    if (!x.offsetParent && x !== document.activeElement) return false;
    if (x.tagName === 'SELECT') return [].some.call(x.options, function (o) { return o.selected !== o.defaultSelected; });
    if (x.type === 'checkbox' || x.type === 'radio') return x.checked !== x.defaultChecked;
    if (/^(hidden|button|submit|file)$/.test(x.type)) return false;
    return x.value !== x.defaultValue;
  }
  function digitando() { return [].some.call(document.querySelectorAll('input,textarea,select'), mexido); }
  /* no máximo uma recarga sozinha a cada 30 s: se a internet ainda entregar a página velha logo depois da publicação, não fica piscando */
  function recarrega() {
    try { var t = +sessionStorage.getItem('bzdRec') || 0; if (Date.now() - t < 30000) return false; sessionStorage.setItem('bzdRec', Date.now()); } catch (e) {}
    BZD.atualizar(); return true;
  }
  function aviso() {
    if (document.getElementById('bzNova')) return;
    var st = document.createElement('style');
    st.textContent = '#bzNova{position:fixed;left:50%;top:calc(10px + env(safe-area-inset-top));z-index:2147483001;transform:translateX(-50%);display:flex;align-items:center;gap:10px;background:var(--dest);color:var(--destTx);border-radius:6px;padding:8px 10px 8px 16px;font:600 14px/1.3 Arquivo,system-ui,sans-serif;box-shadow:0 8px 20px rgba(0,0,0,.5);max-width:92vw}#bzNova button{min-height:44px;border:0;background:var(--destTx);color:var(--destL);font:700 15px Painel,Arquivo,sans-serif;letter-spacing:.05em;text-transform:uppercase;border-radius:4px;padding:0 14px;cursor:pointer}';
    document.head.appendChild(st);
    var n = document.createElement('div'); n.id = 'bzNova'; n.setAttribute('role', 'status');
    n.innerHTML = '<span>Tem versão nova do app.</span><button type="button">Atualizar</button>';
    n.querySelector('button').onclick = function () { BZD.atualizar(); };
    document.body.appendChild(n);
    if (window.bzFita) try { window.bzFita(n, 'cola'); } catch (e) {}
  }
  function tenta() { if (document.visibilityState === 'visible' && !digitando() && recarrega()) return; aviso(); }
  function confere(forca) {
    if (document.visibilityState !== 'visible') return;
    if (pend) { tenta(); return; }
    if (!versao(BZD.VER)) return;
    var agora = Date.now(); if (!forca && agora - ult < 20000) return; ult = agora;
    /* o próprio service worker também confere se mudou (no máximo a cada 5 min) */
    if (agora - ultSw > CADA && 'serviceWorker' in navigator) { ultSw = agora; navigator.serviceWorker.getRegistration().then(function (r) { if (r) return r.update(); }).catch(function () {}); }
    fetch(new URL('versao.json?t=' + agora, location.href).href, { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) { if (j && versao(j.ver) && j.ver > BZD.VER) { pend = true; tenta(); } })
      .catch(function () {});
  }
  document.addEventListener('visibilitychange', function () { confere(); });
  window.addEventListener('focus', function () { confere(); });
  window.addEventListener('online', function () { confere(true); });
  setTimeout(function () { confere(true); }, 3000);
  /* aberto o dia todo no PC: confere a cada 5 min; com versão nova esperando alguém terminar de digitar, tenta a cada 30 s */
  setInterval(function () { if (pend) confere(); else if (Date.now() - ult >= CADA) confere(true); }, 30000);
})();
