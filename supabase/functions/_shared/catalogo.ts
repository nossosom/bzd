// @ts-nocheck
// GERADO por ferramentas/catalogo.mjs a partir de agenda/catalogo.js (código igual, inteiro). Não edite aqui.
/* Catálogo único do app BZD: a lista de equipamentos do contratante mora SÓ aqui.
   Usado pela agenda, roteiro, mural, formulário do contratante e (cópia gerada) pelo servidor.
   Mudou algo aqui? Rode: node ferramentas/catalogo.mjs  (gera supabase/functions/_shared/catalogo.ts)
   Campos de cada item:
     chave     identificador fixo (não muda nunca; renomear muda só "nome")
     nome      como aparece no app e nos textos (roteiro, IA, agenda Google)
     grupo     bloco na tela de equipamentos
     mesa      'som' ou 'luz': as duas mesas guardam o modelo, não só sim/não
     campo     (só as mesas) campo de texto livre do formulário do contratante
     form      pergunta no formulário do contratante: [rótulo, campo extra, pergunta extra]
     texto     como a resposta do formulário entra nas informações do show
     le        palavras que o mural reconhece (expressão regular, sem acentos)
     leOrdem   ordem de leitura no mural (os mais específicos primeiro)
     leIA      palavras que o servidor procura no texto que a IA escreveu
   No banco, o show guarda os equipamentos em shows.equip: { chave: "SIM" | "NÃO" }, e a mesa guarda o modelo
   ({ mesa: "Yamaha CL5", mesaluz: "grandMA3" }). Na tela eles viram { nome: valor } com porNome() e voltam com porChave(). */
(function (g) {
  var EQUIP = [
    { chave: 'mesa', nome: 'Mesa de som', grupo: 'Áudio', mesa: 'som', campo: 'mesa' },
    { chave: 'multicabo', nome: 'Multicabo', grupo: 'Áudio', form: ['Multicabo splitado', 'multicabo_vias', 'Quantas vias?'], texto: 'Multicabo splitado',
      le: 'multi ?-?cabos?|multipar\\w*|\\bsnakes?\\b|\\bmedusas?\\b', leOrdem: 1, leIA: 'multi ?cabo|multivia|snake|medusa' },
    { chave: 'monitores', nome: 'Monitores', grupo: 'Áudio', form: ['Monitores de palco', 'monitores_qtd', 'Quantos e quais?'],
      le: '\\bmonitor(es)?\\b|\\bretornos?\\b|\\bwedges?\\b', leOrdem: 3, leIA: 'monitor' },
    { chave: 'sidefill', nome: 'Side fill', grupo: 'Áudio', form: ['Side fill'],
      le: 'side ?-?fills?|\\bsides?\\b', leOrdem: 2, leIA: 'side ?fill' },
    { chave: 'corpo', nome: 'Corpo de bateria', grupo: 'Bateria', form: ['Corpo de bateria'],
      le: 'corpo d[ae] bateria|\\bbateria\\b|\\bbatera\\b', leOrdem: 12, leIA: 'corpo|\\bbateria\\b|\\bbatera\\b' },
    { chave: 'ferragens', nome: 'Ferragens de bateria', grupo: 'Bateria', form: ['Ferragens de bateria'],
      le: 'ferragens?( d[ae] bateria)?|maquina de chimbal|estantes? de pratos?', leOrdem: 4, leIA: 'ferrag' },
    { chave: 'banco', nome: 'Banco de bateria', grupo: 'Bateria',
      le: '\\bbanco( d[ae] bateria)?\\b|\\bbanqueta\\b', leOrdem: 5, leIA: '\\bbanco\\b|banqueta' },
    { chave: 'tapete', nome: 'Tapete para bateria', grupo: 'Bateria',
      le: '\\btapetes?( (de|para|pra|da) bateria)?\\b', leOrdem: 6, leIA: 'tapete' },
    { chave: 'percussao', nome: 'Kit de percussão', grupo: 'Percussão',
      le: 'kit de percussao|\\bpercussao\\b|\\bcongas?\\b|\\btimbales?\\b', leOrdem: 8, leIA: 'percuss' },
    { chave: 'estantes', nome: 'Estantes de percussão', grupo: 'Percussão',
      le: '(estantes?|suportes?|pedestais) (de|da|para|pra) percussao', leOrdem: 7, leIA: 'estante' },
    { chave: 'praticaveis', nome: 'Praticáveis', grupo: 'Palco e luz', form: ['Praticáveis', 'praticaveis_qtd', 'Quantos e de que tamanho?'],
      le: 'praticave(l|is)|\\btablados?\\b|\\brisers?\\b', leOrdem: 9, leIA: 'pratic' },
    { chave: 'luz', nome: 'Luz', grupo: 'Palco e luz', form: ['Iluminação', 'luz_desc', 'O que tem? (moving, par LED, ribalta…)'],
      le: '\\bluz\\b|\\bluzes\\b|iluminac\\w*', leOrdem: 10, leIA: '\\bluz\\b|ilumina' },
    { chave: 'mesaluz', nome: 'Mesa de luz', grupo: 'Palco e luz', mesa: 'luz', campo: 'mesa_luz' },
    { chave: 'camarim', nome: 'Camarim', grupo: 'Palco e luz', form: ['Camarim'],
      le: '\\bcamari(m|ns)\\b', leOrdem: 11, leIA: 'camarim' }
  ];
  /* Mesas de LUZ (consoles de iluminação). Nunca são a "Mesa de som": têm item próprio, a "Mesa de luz".
     Lida em texto sem acento, em minúsculas e sem pontos ("M.A." vira "ma"). */
  var MARCAS_LUZ = 'grand ?ma( ?[123])?|ma( ?[123]| ?onpc)?|dot ?2|avolites|tiger ?touch|titan( mobile| go| one| net)?|chamsys|magic ?q|mq ?\\d{2,3}|(road |full )?hog( ?[234])?|jands|lightshark|daslight|sunlite|onyx|obsidian|etc (eos|ion|gio|element)|eos|gio';
  var MESA_LUZ = '\\b(' + MARCAS_LUZ + '|(mesa|console) de (luz|iluminac\\w*))\\b';
  var RX_LUZ = new RegExp(MESA_LUZ), RX_MARCA = new RegExp('^(' + MARCAS_LUZ + ')$'), RX_GENERICA = /\b(mesa|console) de (luz|iluminac\w*)\b/;
  /* palavras que mostram que a linha fala de luz (sem elas, "MA" pode ser o estado do Maranhão) */
  var RX_CONTEXTO = /\b(mesa|console|luz|iluminac\w*|dmx|lighting|grand ?ma\d?|avolites|chamsys|lightshark)\b/;
  var PARA = /^(no|na|nos|nas|e|com|de|da|do|para|pra|sem|ou|em)$/i;
  function semPonto(t) { return String(t == null ? '' : t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\./g, ''); }
  var tira = function (w) { return w.replace(/[:;,()]+$/, '').replace(/^[(]+/, ''); };
  /* modelo da mesa de luz numa linha: "console GrandMA Command Wing e 2 máquinas" -> "GrandMA Command Wing" */
  function modeloNaLinha(l) {
    var w = String(l).trim().split(/\s+/);
    for (var i = 0; i < w.length; i++) for (var n = 3; n >= 1; n--) {
      if (i + n > w.length || !RX_MARCA.test(semPonto(w.slice(i, i + n).map(tira).join(' ')).replace(/[^a-z0-9 ]/g, ''))) continue;
      var m = w.slice(i, i + n).map(tira), j = i + n;
      if (/[:;,)]$/.test(w[j - 1])) return m.join(' ');
      while (j < w.length && m.length < n + 4 && /^[A-Z0-9]/.test(w[j]) && !PARA.test(tira(w[j]).replace(/\.$/, ''))) {
        m.push(tira(w[j]).replace(/\.$/, '')); if (/[:;,.)]$/.test(w[j])) break; j++;
      }
      return m.join(' ');
    }
    return '';
  }
  /* Os três que todo card de show mostra sempre (Início e Agenda), na mesma ordem: [chave, rótulo]. */
  var BASICOS = [['corpo', 'Bateria'], ['multicabo', 'Multicabo'], ['mesa', 'Mesa de som']];
  var C = {
    equip: EQUIP,
    mesaLuz: MESA_LUZ,
    marcasLuz: MARCAS_LUZ,
    /* o texto cita uma mesa de luz? */
    ehMesaLuz: function (t) { return RX_LUZ.test(semPonto(t)); },
    /* "Yamaha CL5, grandMA2" -> { som: "Yamaha CL5", luz: "grandMA2" }. Sem mesa de luz, devolve o texto como veio. */
    mesaSeparar: function (t) {
      var s = String(t == null ? '' : t).trim();
      if (!C.ehMesaLuz(s)) return { som: s, luz: '' };
      var p = s.split(/\s*(?:[,;+\/]|\s(?:e|com)\s)\s*/).filter(Boolean);
      return { som: p.filter(function (x) { return !C.ehMesaLuz(x); }).join(', '), luz: p.filter(C.ehMesaLuz).join(', ') };
    },
    /* A mesa de luz citada num texto livre (mural, conversa, informações): o modelo, "SIM" (só "mesa de luz") ou ""
       (não cita). Linhas de contato ficam de fora, e a linha precisa falar de luz. */
    mesaLuzDoTexto: function (t) {
      var sim = '';
      var ls = String(t == null ? '' : t).split(/\n/);
      for (var k = 0; k < ls.length; k++) {
        var l = ls[k], n = semPonto(l);
        if (/^\W*contatos?\b/.test(n) || !RX_CONTEXTO.test(n) || !RX_LUZ.test(n)) continue;
        var m = modeloNaLinha(l);
        if (m) return m.slice(0, 80);
        if (RX_GENERICA.test(n)) sim = 'SIM';
      }
      return sim;
    },
    /* a parte de luz que alguém escreveu na Mesa de som vai para a Mesa de luz (se ela ainda está vazia). eq é por chave. */
    mesaMover: function (eq) {
      var o = Object.assign({}, eq || {}), luz = C.mesaSeparar(o.mesa).luz;
      if (luz && !String(o.mesaluz || '').trim()) o.mesaluz = luz;
      return o;
    },
    /* todos os nomes, com as mesas */
    nomes: function () { return EQUIP.map(function (e) { return e.nome; }); },
    /* nomes das mesas (guardam o modelo e têm campo próprio) */
    mesas: function () { return EQUIP.filter(function (e) { return e.mesa; }).map(function (e) { return e.nome; }); },
    /* nomes sem as mesas */
    nomesSimNao: function () { return EQUIP.filter(function (e) { return !e.mesa; }).map(function (e) { return e.nome; }); },
    /* [[grupo, [nomes]]] na ordem da tela, sem as mesas */
    grupos: function () {
      var out = [];
      EQUIP.forEach(function (e) { if (e.mesa) return; var gr = out.find(function (x) { return x[0] === e.grupo; }); if (!gr) out.push(gr = [e.grupo, []]); gr[1].push(e.nome); });
      return out;
    },
    /* [[nome, RegExp]] para o mural, na ordem de leitura */
    leitura: function () {
      return EQUIP.filter(function (e) { return e.le; }).slice().sort(function (a, b) { return a.leOrdem - b.leOrdem; }).map(function (e) { return [e.nome, new RegExp(e.le)]; });
    },
    /* [[chave, rótulo, campo extra, pergunta extra]] para o formulário do contratante */
    formulario: function () {
      return EQUIP.filter(function (e) { return e.form; }).map(function (e) { return [e.chave].concat(e.form); });
    },
    /* valor aceito para um item: "SIM", "NÃO", o modelo (só as mesas) ou "" (vazio = não informado) */
    valor: function (e, v) {
      var t = String(v == null ? '' : v).trim();
      if (!t) return '';
      if (/^s(im)?$/i.test(t)) return 'SIM';
      if (/^n(ão|ao|ã|a)?$/i.test(t)) return 'NÃO';
      if (!e.mesa) return '';
      if (e.mesa === 'luz') return (RX_GENERICA.test(semPonto(t)) && !modeloNaLinha(t) ? 'SIM' : t).slice(0, 80);
      var som = C.mesaSeparar(t).som; /* mesa de luz não é mesa de som */
      return som ? som.slice(0, 80) : '';
    },
    /* shows.equip (por chave) -> [{ chave, rot, tem, modelo }] dos três básicos. Sem informação conta como "não"
       (pedido do Artur, 23/12/2026: "pode vir não como padrão"). modelo só na mesa de som, quando o show diz qual. */
    basicos: function (eq) {
      eq = eq || {};
      return BASICOS.map(function (b) {
        var e = EQUIP.find(function (x) { return x.chave === b[0]; }), v = C.valor(e, eq[b[0]]);
        return { chave: b[0], rot: b[1], tem: !!v && v !== 'NÃO', modelo: e.mesa && v && v !== 'SIM' && v !== 'NÃO' ? v : '' };
      });
    },
    /* os três básicos desenhados para o card (Início e Agenda): ✓ tem / ✕ não tem. esc é o BZD.esc da tela. */
    basicosHtml: function (eq, esc) {
      return '<span class="b3" role="list" aria-label="Equipamento da casa">' + C.basicos(eq).map(function (b) {
        return '<span class="b3i' + (b.tem ? ' sim' : '') + '" role="listitem" aria-label="' + esc(b.rot + (b.tem ? ': tem' + (b.modelo ? ', ' + b.modelo : '') : ': não tem')) + '"><i aria-hidden="true">' + (b.tem ? '✓' : '✕') + '</i>' + esc(b.rot) + (b.modelo ? ' <small>' + esc(b.modelo) + '</small>' : '') + '</span>';
      }).join('') + '</span>';
    },
    /* shows.equip (por chave) -> { nome: valor } na ordem do catálogo */
    porNome: function (eq) {
      var o = {}; eq = eq || {};
      EQUIP.forEach(function (e) { var v = C.valor(e, eq[e.chave]); if (v) o[e.nome] = v; });
      return o;
    },
    /* { nome: valor } da tela -> shows.equip (por chave), só com valores válidos */
    porChave: function (o) {
      var eq = {}; o = o || {};
      EQUIP.forEach(function (e) { var v = String(o[e.nome] == null ? '' : o[e.nome]).trim(); if (v) eq[e.chave] = v; });
      eq = C.mesaMover(eq);
      EQUIP.forEach(function (e) { var v = C.valor(e, eq[e.chave]); if (v) eq[e.chave] = v; else delete eq[e.chave]; });
      return eq;
    }
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = C;
  g.BZD_CAT = C;
})(typeof globalThis !== 'undefined' ? globalThis : this);

export type ItemEquip = { chave: string; nome: string; grupo: string; mesa?: "som" | "luz"; campo?: string; form?: string[]; texto?: string; le?: string; leOrdem?: number; leIA?: string };
const C: any = (globalThis as any).BZD_CAT;
export const EQUIP: ItemEquip[] = C.equip;
/** todos os nomes, com as mesas */
export const EQ_NOMES: string[] = C.nomes();
/** nomes sem as mesas */
export const EQ_NOMES_SIM_NAO: string[] = C.nomesSimNao();
/** nomes das mesas (guardam o modelo) */
export const EQ_MESAS: string[] = C.mesas();
/** [nome, campo do formulário] dos itens que o contratante responde (as mesas são texto livre no formulário) */
export const EQ_FORM: [string, string][] = EQUIP.filter((e) => e.mesa || e.form).map((e) => [e.nome, e.campo || e.chave]);
/** palavras que o servidor procura no texto que a IA escreveu */
export const EQ_LE_IA: Record<string, RegExp> = Object.fromEntries(EQUIP.filter((e) => e.leIA).map((e) => [e.nome, new RegExp(e.leIA as string)]));
/** o texto cita uma mesa de LUZ (grandMA, Avolites, ChamSys, Hog…)? */
export const ehMesaLuz: (t: unknown) => boolean = C.ehMesaLuz;
/** "Yamaha CL5, grandMA2" -> { som: "Yamaha CL5", luz: "grandMA2" } */
export const mesaSeparar: (t: unknown) => { som: string; luz: string } = C.mesaSeparar;
/** mesa de luz citada num texto livre: modelo, "SIM" ou "" */
export const mesaLuzDoTexto: (t: unknown) => string = C.mesaLuzDoTexto;
/** a parte de luz escrita na Mesa de som vai para a Mesa de luz (shows.equip, por chave) */
export const mesaMover: (eq: unknown) => Record<string, string> = C.mesaMover;
/** valor aceito para um item: "SIM", "NÃO", o modelo (só as mesas) ou "" */
export const catValor: (e: ItemEquip, v: unknown) => string = C.valor;
