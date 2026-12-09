/* BZD — imagens compartilhadas em tamanho de tela de celular (9:16).
   Imagens altas são cortadas em várias telas, sem cortar texto no meio,
   para abrirem em tela cheia no WhatsApp. Vale para todo navigator.share do app. */
(function () {
  if (!navigator.share || navigator.__bzTelas) return;
  navigator.__bzTelas = true;
  var original = navigator.share.bind(navigator);
  var RAZAO = 16 / 9, FOLGA = 1.08, MARGEM = 48, RODAPE = 64;

  function linhaQuieta(d, w) {
    // linha "vazia": sem saltos bruscos de cor entre amostras vizinhas (fundo ou gradiente)
    var passo = 6, ant = -1;
    for (var x = 0; x < w; x += passo) {
      var i = x * 4, v = d[i] + d[i + 1] + d[i + 2];
      if (ant >= 0 && Math.abs(v - ant) > 24) return false;
      ant = v;
    }
    return true;
  }

  async function fatiar(file) {
    var bmp;
    try { bmp = await createImageBitmap(file); } catch (e) { return [file]; }
    var w = bmp.width, h = bmp.height, telaH = Math.round(w * RAZAO);
    if (h <= telaH * FOLGA) return [file];
    var src = document.createElement('canvas'); src.width = w; src.height = h;
    var sx = src.getContext('2d'); sx.drawImage(bmp, 0, 0);
    var util = telaH - MARGEM * 2 - RODAPE, cortes = [], ini = 0;
    while (ini < h) {
      var fim = ini + util;
      if (fim >= h) {
        // sobra só fundo vazio? não vira tela nova
        var resto = sx.getImageData(0, ini, w, h - ini).data, lw2 = w * 4, vazio = true;
        for (var yy = 0; yy < h - ini; yy += 3) { if (!linhaQuieta(resto.subarray(yy * lw2, (yy + 1) * lw2), w)) { vazio = false; break; } }
        if (!vazio || !cortes.length) cortes.push([ini, h]);
        break;
      }
      var achou = -1, limite = Math.max(ini + util * 0.45, fim - 900), seq = 0;
      var blocoY = Math.floor(limite), bloco = sx.getImageData(0, blocoY, w, fim - blocoY + 1).data, lw = w * 4;
      for (var y = fim; y > limite; y--) {
        var linha = bloco.subarray((y - blocoY) * lw, (y - blocoY + 1) * lw);
        if (linhaQuieta(linha, w)) { seq++; if (seq >= 12) { achou = y + 6; break; } } else seq = 0;
      }
      if (achou < 0) achou = fim;
      cortes.push([ini, achou]); ini = achou;
    }
    var nomeBase = (file.name || 'BZD.png').replace(/\.png$/i, ''), total = cortes.length, saida = [];
    for (var k = 0; k < total; k++) {
      var a = cortes[k][0], b = cortes[k][1];
      var c = document.createElement('canvas'); c.width = w; c.height = telaH;
      var x = c.getContext('2d');
      var px = sx.getImageData(2, Math.max(0, b - 2), 1, 1).data;
      x.fillStyle = 'rgb(' + px[0] + ',' + px[1] + ',' + px[2] + ')'; x.fillRect(0, 0, w, telaH);
      x.drawImage(src, 0, a, w, b - a, 0, MARGEM, w, b - a);
      x.fillStyle = '#a59d8e'; x.font = '600 ' + Math.round(w / 34) + 'px Inter, system-ui, sans-serif'; x.textAlign = 'right';
      x.fillText((k + 1) + ' / ' + total, w - MARGEM, telaH - MARGEM / 2 - 8);
      x.fillStyle = 'rgba(165,157,142,.25)'; x.fillRect(MARGEM, telaH - MARGEM / 2 - 22, w - MARGEM * 2 - 140, 6); x.fillStyle = '#fdbe00'; x.fillRect(MARGEM, telaH - MARGEM / 2 - 22, (w - MARGEM * 2 - 140) * (k + 1) / total, 6);
      var blob = await new Promise(function (r) { c.toBlob(r, 'image/png'); });
      saida.push(new File([blob], nomeBase + ' (' + (k + 1) + ' de ' + total + ').png', { type: 'image/png' }));
    }
    return saida;
  }

  navigator.share = async function (dados) {
    try {
      if (dados && dados.files && dados.files.length) {
        var out = [];
        for (var i = 0; i < dados.files.length; i++) {
          var f = dados.files[i];
          if (f && /^image\/(png|jpe?g)$/.test(f.type)) out = out.concat(await fatiar(f)); else out.push(f);
        }
        var novo = {}; for (var k in dados) novo[k] = dados[k]; novo.files = out;
        if (!navigator.canShare || navigator.canShare(novo)) dados = novo;
      }
    } catch (e) {}
    return original(dados);
  };
  window.bzTelas = fatiar;
})();
