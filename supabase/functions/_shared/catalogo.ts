// GERADO por ferramentas/catalogo.mjs a partir de agenda/catalogo.js. Não edite aqui.
export type ItemEquip = { chave: string; nome: string; grupo: string; mesa?: boolean; form?: string[]; texto?: string; le?: string; leOrdem?: number; leIA?: string };
export const EQUIP: ItemEquip[] = [
  {
    "chave": "mesa",
    "nome": "Mesa de som",
    "grupo": "Áudio",
    "mesa": true
  },
  {
    "chave": "multicabo",
    "nome": "Multicabo",
    "grupo": "Áudio",
    "form": [
      "Multicabo splitado",
      "multicabo_vias",
      "Quantas vias?"
    ],
    "texto": "Multicabo splitado",
    "le": "multi ?-?cabos?|multipar\\w*|\\bsnakes?\\b|\\bmedusas?\\b",
    "leOrdem": 1,
    "leIA": "multi ?cabo|multivia|snake|medusa"
  },
  {
    "chave": "monitores",
    "nome": "Monitores",
    "grupo": "Áudio",
    "form": [
      "Monitores de palco",
      "monitores_qtd",
      "Quantos e quais?"
    ],
    "le": "\\bmonitor(es)?\\b|\\bretornos?\\b|\\bwedges?\\b",
    "leOrdem": 3,
    "leIA": "monitor"
  },
  {
    "chave": "sidefill",
    "nome": "Side fill",
    "grupo": "Áudio",
    "form": [
      "Side fill"
    ],
    "le": "side ?-?fills?|\\bsides?\\b",
    "leOrdem": 2,
    "leIA": "side ?fill"
  },
  {
    "chave": "corpo",
    "nome": "Corpo de bateria",
    "grupo": "Bateria",
    "form": [
      "Corpo de bateria"
    ],
    "le": "corpo d[ae] bateria|\\bbateria\\b|\\bbatera\\b",
    "leOrdem": 12,
    "leIA": "corpo|\\bbateria\\b|\\bbatera\\b"
  },
  {
    "chave": "ferragens",
    "nome": "Ferragens de bateria",
    "grupo": "Bateria",
    "form": [
      "Ferragens de bateria"
    ],
    "le": "ferragens?( d[ae] bateria)?|maquina de chimbal|estantes? de pratos?",
    "leOrdem": 4,
    "leIA": "ferrag"
  },
  {
    "chave": "banco",
    "nome": "Banco de bateria",
    "grupo": "Bateria",
    "le": "\\bbanco( d[ae] bateria)?\\b|\\bbanqueta\\b",
    "leOrdem": 5,
    "leIA": "\\bbanco\\b|banqueta"
  },
  {
    "chave": "tapete",
    "nome": "Tapete para bateria",
    "grupo": "Bateria",
    "le": "\\btapetes?( (de|para|pra|da) bateria)?\\b",
    "leOrdem": 6,
    "leIA": "tapete"
  },
  {
    "chave": "percussao",
    "nome": "Kit de percussão",
    "grupo": "Percussão",
    "le": "kit de percussao|\\bpercussao\\b|\\bcongas?\\b|\\btimbales?\\b",
    "leOrdem": 8,
    "leIA": "percuss"
  },
  {
    "chave": "estantes",
    "nome": "Estantes de percussão",
    "grupo": "Percussão",
    "le": "(estantes?|suportes?|pedestais) (de|da|para|pra) percussao",
    "leOrdem": 7,
    "leIA": "estante"
  },
  {
    "chave": "praticaveis",
    "nome": "Praticáveis",
    "grupo": "Palco e luz",
    "form": [
      "Praticáveis",
      "praticaveis_qtd",
      "Quantos e de que tamanho?"
    ],
    "le": "praticave(l|is)|\\btablados?\\b|\\brisers?\\b",
    "leOrdem": 9,
    "leIA": "pratic"
  },
  {
    "chave": "luz",
    "nome": "Luz",
    "grupo": "Palco e luz",
    "form": [
      "Iluminação",
      "luz_desc",
      "O que tem? (moving, par LED, ribalta…)"
    ],
    "le": "\\bluz\\b|\\bluzes\\b|iluminac\\w*",
    "leOrdem": 10,
    "leIA": "\\bluz\\b|ilumina"
  },
  {
    "chave": "camarim",
    "nome": "Camarim",
    "grupo": "Palco e luz",
    "form": [
      "Camarim"
    ],
    "le": "\\bcamari(m|ns)\\b",
    "leOrdem": 11,
    "leIA": "camarim"
  }
];
/** todos os nomes, com a Mesa de som */
export const EQ_NOMES: string[] = EQUIP.map((e) => e.nome);
/** nomes sem a Mesa de som */
export const EQ_NOMES_SIM_NAO: string[] = EQUIP.filter((e) => !e.mesa).map((e) => e.nome);
/** [nome, chave do formulário] dos itens que o contratante responde (a Mesa de som é texto livre no formulário) */
export const EQ_FORM: [string, string][] = EQUIP.filter((e) => e.mesa || e.form).map((e) => [e.nome, e.chave]);
/** mesas de LUZ: nunca são a Mesa de som (lido em texto sem acento, minúsculo e sem pontos) */
export const MESA_LUZ: string = "\\b(grand ?ma( ?[123])?|ma( ?[123]| ?onpc)?|dot ?2|avolites|tiger ?touch|titan( mobile| go| one| net)?|chamsys|magic ?q|mq ?\\d{2,3}|(road |full )?hog( ?[234])?|jands|lightshark|daslight|sunlite|onyx|obsidian|etc (eos|ion|gio|element)|eos|gio|(mesa|console) de (luz|iluminac\\w*))\\b";
/** palavras que o servidor procura no texto que a IA escreveu */
export const EQ_LE_IA: Record<string, RegExp> = Object.fromEntries(EQUIP.filter((e) => e.leIA).map((e) => [e.nome, new RegExp(e.leIA as string)]));
