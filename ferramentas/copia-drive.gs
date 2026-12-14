/* Cópia semanal do app BZD no Google Drive do Artur.
   - Toda segunda, às 8h (Brasília), baixa a última cópia do app e guarda num arquivo .json.
   - A pasta "BZD – cópias de segurança" é privada: só o dono do Drive vê. Este script desfaz qualquer compartilhamento dela.
   - Guarda só as últimas 8 semanas; as mais antigas vão para a lixeira.
   Para ligar: em https://script.google.com crie um projeto, cole este arquivo inteiro no lugar do código que aparece,
   troque SEU_CODIGO, salve, escolha a função "instalar" e toque em Executar (só uma vez), autorizando o acesso.
   Antes de executar, troque SEU_CODIGO abaixo pelo seu código de acesso do app BZD (o de administrador).
   O código fica só neste script, no seu Drive. Nunca coloque este arquivo com o código no git. */
var CODIGO = 'SEU_CODIGO';
var API = 'https://axbpgfktzmjtlntdhape.supabase.co/functions/v1/bzd';
var PASTA = 'BZD – cópias de segurança';
var GUARDAR = 8;

/* liga a cópia semanal e já faz a primeira */
function instalar() {
  if (!CODIGO || CODIGO === 'SEU_CODIGO') throw new Error('Troque SEU_CODIGO, no começo do script, pelo seu código de acesso do app BZD e salve antes de executar.');
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'copiar') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('copiar').timeBased().onWeekDay(ScriptApp.WeekDay.MONDAY).atHour(8).create();
  var nome = copiar();
  Logger.log('Pronto. Primeira cópia: ' + nome + '. As próximas saem toda segunda às 8h.');
}

/* desliga a cópia semanal (as cópias já guardadas continuam na pasta) */
function desligar() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'copiar') ScriptApp.deleteTrigger(t);
  });
  Logger.log('Cópia semanal desligada.');
}

function copiar() {
  var r = UrlFetchApp.fetch(API, {
    method: 'post',
    contentType: 'application/json',
    payload: JSON.stringify({ acao: 'backup_baixar', codigo: CODIGO }),
    muteHttpExceptions: true
  });
  var txt = r.getContentText();
  if (r.getResponseCode() !== 200) throw new Error('O app não entregou a cópia (' + r.getResponseCode() + '): ' + txt.slice(0, 200));
  var j = JSON.parse(txt);
  if (!j.tabelas || !Object.keys(j.tabelas).length) throw new Error('A cópia veio vazia.');
  var pasta = pastaPrivada();
  var nome = 'bzd-copia-' + Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'yyyy-MM-dd') + '.json';
  var igual = pasta.getFilesByName(nome);
  while (igual.hasNext()) igual.next().setTrashed(true);
  var f = pasta.createFile(nome, txt, 'application/json');
  privado(f);
  limpar(pasta);
  return nome;
}

/* usa a pasta "BZD – cópias de segurança" (cria se não existir) e guarda o id dela */
function pastaPrivada() {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty('PASTA_ID'), pasta = null;
  if (id) { try { pasta = DriveApp.getFolderById(id); if (pasta.isTrashed()) pasta = null; } catch (e) { pasta = null; } }
  if (!pasta) { var achou = DriveApp.getFoldersByName(PASTA); while (achou.hasNext() && !pasta) { var p = achou.next(); if (!p.isTrashed()) { pasta = p; props.setProperty('PASTA_ID', p.getId()); } } }
  if (!pasta) { pasta = DriveApp.createFolder(PASTA); props.setProperty('PASTA_ID', pasta.getId()); }
  privado(pasta);
  return pasta;
}

/* nunca deixa público nem compartilhado */
function privado(x) {
  if (x.getSharingAccess() !== DriveApp.Access.PRIVATE) x.setSharing(DriveApp.Access.PRIVATE, DriveApp.Permission.NONE);
  x.getEditors().forEach(function (u) { x.removeEditor(u); });
  x.getViewers().forEach(function (u) { x.removeViewer(u); });
}

/* deixa só as últimas semanas */
function limpar(pasta) {
  var it = pasta.getFiles(), l = [];
  while (it.hasNext()) { var f = it.next(); if (/^bzd-copia-\d{4}-\d{2}-\d{2}\.json$/.test(f.getName())) l.push(f); }
  l.sort(function (a, b) { return a.getName() < b.getName() ? 1 : -1; });
  l.slice(GUARDAR).forEach(function (f) { f.setTrashed(true); });
}
