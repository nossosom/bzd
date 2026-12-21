/* BZD: aba Arquivos do show (21/12/2026). Substitui o antigo mural: o que chega (mensagem, print, PDF, foto, voz)
   entra pela IA (agenda-ia.js), que preenche os campos do show; aqui ficam os arquivos guardados do show e o que já
   passou pela IA. Onde cada coisa fica no servidor:
   - arquivos: tabela show_arquivos (fotos e vídeos do antigo mural no balde "mural", o resto em "bzd-pastas");
     arquivo "Só produção" só aparece para quem edita shows
   - o que passou pela IA e os recados do antigo mural: tabela entradas (ação ia_historico) */
(function () {
  var MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  var SEMSINAL = 'Sem internet agora. Tente de novo quando o sinal voltar.';
  var D = {};

  function E(s) { return BZD.esc(s); }
  function tamTx(n) { n = +n || 0; if (n < 1048576) return Math.max(1, Math.round(n / 1024)) + ' KB'; if (n < 1073741824) return (n / 1048576).toLocaleString('pt-BR', { maximumFractionDigits: n < 1e7 ? 1 : 0 }) + ' MB'; return (n / 1073741824).toLocaleString('pt-BR', { maximumFractionDigits: 2 }) + ' GB'; }
  function quando(t) { var d = new Date(t), h = new Date(); var dia = d.toDateString() === h.toDateString() ? 'hoje' : d.getDate() + ' ' + MES[d.getMonth()]; return dia + ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); }
  function icone(x) { var t = String(x.tipo || ''); if (x.link) return '🔗'; if (/pdf/.test(t)) return '📄'; if (/sheet|excel|csv/.test(t)) return '📊'; if (/presentation|powerpoint/.test(t)) return '📽️'; if (/^audio\//.test(t)) return '🎵'; if (/^video\//.test(t)) return '🎬'; return '📝'; }
  function sinal(e) { return e instanceof TypeError ? SEMSINAL : (e && e.message) || 'Algo deu errado.'; }

  /* foto grande fica menor antes de subir (PDF, documento e vídeo vão como estão) */
  async function comprime(f) {
    if (!/^image\/(jpeg|png|webp|heic|heif)$/i.test(f.type) || f.size < 400 * 1024) return f;
    try {
      var im = await createImageBitmap(f), k = Math.min(1, 2000 / Math.max(im.width, im.height));
      var cv = document.createElement('canvas'); cv.width = Math.round(im.width * k); cv.height = Math.round(im.height * k);
      cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height);
      var b = await new Promise(function (ok) { cv.toBlob(ok, 'image/jpeg', 0.82); });
      if (!b || b.size >= f.size) return f;
      return new File([b], f.name.replace(/\.[^.]+$/, '') + '.jpg', { type: 'image/jpeg' });
    } catch (e) { return f; }
  }
  /* guardar um arquivo no show (a IA chama depois que a pessoa confere) */
  /* caminho: o arquivo já subiu para a IA ler (ia_upload_url); o servidor só muda para a pasta do show */
  window.bzArqSubir = async function (id, f, rs, caminho) {
    if (caminho) { await api('pasta_salvar', { show_id: id, caminho: caminho, nome: f.name, tipo: f.type || 'application/pdf', restrito: !!rs }); if (D.id === id) D = {}; return; }
    f = await comprime(f); var tipo = f.type || 'application/octet-stream';
    var u = await api('pasta_upload_url', { show_id: id, nome: f.name, tipo: tipo, tamanho: f.size });
    var r = await fetch(u.signedUrl, { method: 'PUT', headers: { 'Content-Type': tipo }, body: f });
    if (!r.ok) throw new Error('Falha ao enviar ' + f.name);
    await api('pasta_salvar', { show_id: id, caminho: u.path, nome: f.name, tipo: tipo, restrito: !!rs });
    if (D.id === id) D = {};
  };

  /* o cartão da aba: a entrada para a IA, os arquivos e o que já passou pela IA */
  window.arqCard = function (id) {
    var ia = typeof pode === 'function' && pode('lancar');
    return '<div class="card arqC">' +
      (ia ? '<button type="button" class="btn arqIA" onclick="iaDoShow(\'' + E(id) + '\')">✨ Mandar para a IA</button><div class="sub arqDica">Mensagem, print, PDF, foto ou áudio: a IA lê, preenche o show e guarda o arquivo aqui.</div>' : '') +
      '<div id="arqLista" role="list"><span class="sub">Carregando…</span></div></div>' +
      '<details class="card arqH" id="arqHist" ontoggle="if(this.open)arqHist(\'' + E(id) + '\')"><summary>O que já chegou pela IA</summary><div id="arqHistL"><span class="sub">Carregando…</span></div></details>';
  };
  window.arqCarregar = async function (id) {
    var el = $('arqLista'); if (!el) return;
    if (D.id === id && D.it) desenha(); else D = { id: id };
    try { var r = await api('pasta_listar', { show_id: id }); if (D.id !== id) return; D = { id: id, it: r.itens || [], uso: r.uso }; }
    catch (e) { if (D.id !== id) return; D = { id: id, it: D.it || [], er: e }; }
    desenha();
  };
  function desenha() {
    var el = $('arqLista'); if (!el || !D.it) return; var id = D.id;
    var it = D.it.slice().sort(function (a, b) { return new Date(b.criado_em) - new Date(a.criado_em); });
    var h = it.map(function (x) {
      var foto = !x.link && /^image\//.test(x.tipo || ''), video = !x.link && /^video\//.test(x.tipo || ''), href = x.link || x.url || '#';
      var meta = [x.autor, quando(x.criado_em), x.link ? 'link' : tamTx(x.tamanho)].filter(Boolean).join(' · ');
      return '<div class="arqI" role="listitem">' +
        (foto && x.url ? '<a class="arqF" href="' + E(x.url) + '" target="_blank" rel="noopener"><img src="' + E(x.url) + '" alt="' + E(x.nome) + '" loading="lazy"></a>' : '') +
        (video && x.url ? '<video class="arqF" src="' + E(x.url) + '" controls playsinline preload="metadata"></video>' : '') +
        '<div class="arqL"><a class="arqD" href="' + E(href) + '" target="_blank" rel="noopener"><span class="ic" aria-hidden="true">' + (foto ? '🖼️' : icone(x)) + '</span><span class="arqTx"><span class="nm">' + E(x.nome) + '</span><span class="mt">' + E(meta) + (x.restrito ? ' · <span class="arqRs">só produção</span>' : '') + '</span></span></a>' +
        (x.apaga ? '<button type="button" class="arqX" onclick="arqApagar(' + Number(x.id) + ',\'' + E(id) + '\')" aria-label="Apagar ' + E(x.nome) + '">×</button>' : '') + '</div></div>';
    }).join('');
    if (!it.length) h = '<span class="sub">' + (D.er ? E(sinal(D.er)) : 'Nenhum arquivo guardado neste show.') + '</span>';
    if (D.uso && D.uso.bytes / D.uso.limite > 0.5) h += '<div class="sub">Espaço dos arquivos: ' + tamTx(D.uso.bytes) + ' de ' + tamTx(D.uso.limite) + '</div>';
    el.innerHTML = h;
  }
  window.arqApagar = async function (aid, id) { if (!confirm('Apagar este arquivo do show? Ele fica 30 dias na lixeira.')) return; try { await api('pasta_excluir', { id: aid }); D = {}; arqCarregar(id); } catch (e) { alert(sinal(e)); } };
  window.arqHist = async function (id) {
    var el = $('arqHistL'); if (!el) return;
    try {
      var r = await api('ia_historico', { show_id: id }), L = r.itens || [];
      el.innerHTML = L.length ? L.map(function (x) {
        return '<div class="arqHi"><div class="arqHh"><b>' + E(x.autor || '') + '</b> · ' + E(quando(x.criado_em)) + (x.aplicado ? '' : ' · <span class="arqRs">não salvo</span>') + '</div><div class="txi">' + E(String(x.texto || '').slice(0, 600)) + (String(x.texto || '').length > 600 ? '…' : '') + '</div></div>';
      }).join('') : '<span class="sub">Nada ainda.</span>';
    } catch (e) { el.innerHTML = '<span class="sub">' + E(sinal(e)) + '</span>'; }
  };
})();
