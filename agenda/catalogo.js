/* Catálogo único do app BZD: a lista de equipamentos do contratante mora SÓ aqui.
   Usado pela agenda, roteiro, mural, formulário do contratante e (cópia gerada) pelo servidor.
   Mudou algo aqui? Rode: node ferramentas/catalogo.mjs  (gera supabase/functions/_shared/catalogo.ts)
   Campos de cada item:
     chave     identificador fixo (não muda nunca; renomear muda só "nome")
     nome      como aparece no app e nos textos (roteiro, IA, agenda Google)
     grupo     bloco na tela de equipamentos
     mesa      true só para a Mesa de som (guarda o modelo, não só sim/não)
     form      pergunta no formulário do contratante: [rótulo, campo extra, pergunta extra]
     texto     como a resposta do formulário entra nas informações do show
     le        palavras que o mural reconhece (expressão regular, sem acentos)
     leOrdem   ordem de leitura no mural (os mais específicos primeiro)
     leIA      palavras que o servidor procura no texto que a IA escreveu
   No banco, o show guarda os equipamentos em shows.equip: { chave: "SIM" | "NÃO" }, e a mesa guarda o modelo
   ({ mesa: "Yamaha CL5" }). Na tela eles viram { nome: valor } com porNome() e voltam com porChave(). */
(function (g) {
  var EQUIP = [
    { chave: 'mesa', nome: 'Mesa de som', grupo: 'Áudio', mesa: true },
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
    { chave: 'camarim', nome: 'Camarim', grupo: 'Palco e luz', form: ['Camarim'],
      le: '\\bcamari(m|ns)\\b', leOrdem: 11, leIA: 'camarim' }
  ];
  /* Mesas de LUZ (consoles de iluminação). Nunca são a "Mesa de som": quando aparecem ali, a parte de luz sai do
     campo e vira a linha "Mesa de luz: ..." nas informações do show (o servidor faz isso em eqNormalizar).
     Lida em texto sem acento, em minúsculas e sem pontos ("M.A." vira "ma"). */
  var MESA_LUZ = '\\b(grand ?ma( ?[123])?|ma( ?[123]| ?onpc)?|dot ?2|avolites|tiger ?touch|titan( mobile| go| one| net)?|chamsys|magic ?q|mq ?\\d{2,3}|(road |full )?hog( ?[234])?|jands|lightshark|daslight|sunlite|onyx|obsidian|etc (eos|ion|gio|element)|eos|gio|(mesa|console) de (luz|iluminac\\w*))\\b';
  var RX_LUZ = new RegExp(MESA_LUZ);
  function semPonto(t) { return String(t == null ? '' : t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\./g, ''); }
  var C = {
    equip: EQUIP,
    mesaLuz: MESA_LUZ,
    /* o texto cita uma mesa de luz? */
    ehMesaLuz: function (t) { return RX_LUZ.test(semPonto(t)); },
    /* "Yamaha CL5, grandMA2" -> { som: "Yamaha CL5", luz: "grandMA2" }. Sem mesa de luz, devolve o texto como veio. */
    mesaSeparar: function (t) {
      var s = String(t == null ? '' : t).trim();
      if (!C.ehMesaLuz(s)) return { som: s, luz: '' };
      var p = s.split(/\s*(?:[,;+\/]|\s(?:e|com)\s)\s*/).filter(Boolean);
      return { som: p.filter(function (x) { return !C.ehMesaLuz(x); }).join(', '), luz: p.filter(C.ehMesaLuz).join(', ') };
    },
    /* todos os nomes, com a Mesa de som */
    nomes: function () { return EQUIP.map(function (e) { return e.nome; }); },
    /* nomes sem a Mesa de som (que guarda o modelo e tem campo próprio) */
    nomesSimNao: function () { return EQUIP.filter(function (e) { return !e.mesa; }).map(function (e) { return e.nome; }); },
    /* [[grupo, [nomes]]] na ordem da tela, sem a Mesa de som */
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
    /* valor aceito para um item: "SIM", "NÃO", o modelo (só a mesa) ou "" (vazio = não informado) */
    valor: function (e, v) {
      var t = String(v == null ? '' : v).trim();
      if (!t) return '';
      if (/^s(im)?$/i.test(t)) return 'SIM';
      if (/^n(ão|ao|ã|a)?$/i.test(t)) return 'NÃO';
      if (!e.mesa) return '';
      var som = C.mesaSeparar(t).som; /* mesa de luz não é mesa de som */
      return som ? som.slice(0, 80) : '';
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
      EQUIP.forEach(function (e) { var v = C.valor(e, o[e.nome]); if (v) eq[e.chave] = v; });
      return eq;
    }
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = C;
  g.BZD_CAT = C;
})(typeof globalThis !== 'undefined' ? globalThis : this);
