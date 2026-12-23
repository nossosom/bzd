/**
 * Sync Mídia Sonora -> agenda Google "Benza Deus"
 * Roda sozinho nos servidores do Google (sem computador).
 *
 * Configuração (uma vez só):
 *  1) ⚙️ Configurações do projeto -> Propriedades do script -> adicionar:
 *       MS_USUARIO = (usuário da Mídia Sonora)
 *       MS_SENHA   = (senha da Mídia Sonora)
 *  2) Rode "instalar" uma vez. Depois atualiza só quando pedir (link do app da Web no celular).
 */

var CAL_ID = 'tirnbi0p1rkeba5lk54op642qo@group.calendar.google.com';
var TZ = 'America/Sao_Paulo';
var BASE = 'https://midiasonora.com/agenda/benzadeus%5Fm/';
var LOGIN_URL = BASE + 'login/';
var AGENDA_URL = BASE + 'v2/?cat=all&artista=&grupo=&descart=&obs=Benzadeus';
var MESES_A_FRENTE = 6; // mês atual + 5
var TAG = '[sync-midiasonora]';
var MESES = ['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];

var STATUS_POR_COR = {
  'BAE5A7': 'CONFIRMADO', 'F96AE1': 'ENSAIO', '9FA90C': 'GRAVAÇÃO', 'CB9619': 'LANÇAMENTOS',
  'ADAFEA': 'LEMBRETES', '27C7C2': 'MEDIA DAY', 'F4973A': 'NEGOCIANDO', 'F3FB05': 'ON',
  'D2D2D2': 'OUTROS', 'E2FE72': 'PARTICIPAÇÃO', '2D6AD2': 'RÁDIO/TV', 'E85959': 'RESERVADO'
};
var IGNORAR = { 'LEMBRETES': true }; // feriados etc.
var COR_AGENDA = {
  'CONFIRMADO': '2', 'ON': '5', 'PARTICIPAÇÃO': '10', 'NEGOCIANDO': '6', 'RESERVADO': '11',
  'ENSAIO': '3', 'GRAVAÇÃO': '7', 'MEDIA DAY': '7', 'RÁDIO/TV': '7', 'OUTROS': '8', 'LANÇAMENTOS': '8'
};

/* ===================== instalação ===================== */

// Sem agendamento: roda quando o Artur pedir (link no celular ou pedindo ao Claude).
function instalar() {
  removerAgendamentos();
  var p = PropertiesService.getScriptProperties();
  if (!p.getProperty('CHAVE')) p.setProperty('CHAVE', Utilities.getUuid().replace(/-/g, '').slice(0, 16));
  var r = sincronizar();
  Logger.log('Pronto (sem agendamento).\n' + r);
}

function removerAgendamentos() {
  ScriptApp.getProjectTriggers().forEach(function (t) { ScriptApp.deleteTrigger(t); });
}

// Link do celular: URL do app da Web (abrir logado na conta Google do Artur)
function doGet(e) {
  // acesso: só a conta do Artur (implantação "Apenas eu")
  var r;
  try { r = sincronizar(); } catch (err) { r = 'ERRO: ' + (err && err.message || err); }
  var html = '<meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<div style="font:16px sans-serif;padding:16px"><h3>Agenda Benza Deus</h3><pre style="white-space:pre-wrap">' +
    String(r).replace(/&/g, '&amp;').replace(/</g, '&lt;') + '</pre></div>';
  return HtmlService.createHtmlOutput(html).setTitle('Atualizar agenda BZD');
}

function testarLogin() {
  var c = login_();
  var html = buscarMes_(c, new Date());
  Logger.log('Login OK. Eventos no mês atual: ' + lerEventos_(html, new Date()).length);
}

/* ===================== sincronização ===================== */

function sincronizar() {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) return 'Outra execução em andamento.';
  try {
    return sincronizar_();
  } catch (e) {
    throw e;
  } finally {
    lock.releaseLock();
  }
}

function sincronizar_() {
  var cookies = login_();
  var hoje = hojeStr_();
  var agora = new Date();

  // 1) ler Mídia Sonora
  var itens = [];
  var y = Number(Utilities.formatDate(agora, TZ, 'yyyy'));
  var m = Number(Utilities.formatDate(agora, TZ, 'M')) - 1;
  var fimJanela = null;
  var regras = regrasApp_();
  for (var i = 0; i < MESES_A_FRENTE; i++) {
    var d = new Date(y, m + i, 1, 12);
    var html = buscarMes_(cookies, d);
    lerEventos_(html, d).forEach(function (ev) {
      if (ev.data >= hoje && !IGNORAR[ev.status] && !regras.ignorados[ev.id]) itens.push(ev);
    });
    fimJanela = new Date(y, m + i + 1, 1, 12);
  }

  // 2) ler agenda Google
  var cal = CalendarApp.getCalendarById(CAL_ID);
  if (!cal) throw new Error('Agenda Benza Deus não encontrada.');
  var ini = Utilities.parseDate(hoje + ' 00:00', TZ, 'yyyy-MM-dd HH:mm');
  var eventos = cal.getEvents(ini, fimJanela).filter(function (e) {
    return (e.getDescription() || '').indexOf(TAG) >= 0;
  }).map(function (e) { return { ev: e, tag: lerTag_(e.getDescription()), usado: false }; });

  var mudancas = [];

  // 3) casar e atualizar
  itens.forEach(function (it) {
    var alvo = acharEvento_(eventos, it);
    if (alvo) {
      alvo.usado = true;
      var msg = atualizar_(alvo, it, regras);
      if (msg) mudancas.push(msg);
    } else {
      criar_(cal, it);
      mudancas.push('NOVO: ' + resumo_(it));
    }
  });

  // 4) eventos que sumiram da Mídia Sonora: apaga da agenda (regra do Artur; o app BZD acompanha a agenda)
  eventos.forEach(function (g) {
    if (g.usado || !g.tag || g.tag.data < hoje) return;
    var t = g.ev.getTitle();
    g.ev.deleteEvent();
    mudancas.push('APAGADO (saiu da Mídia Sonora): ' + t + ' – ' + g.tag.data);
  });

  var nApp = atualizarApp_(cal, fimJanela);
  var r = (mudancas.length ? mudancas.join('\n') : 'Agenda Google: tudo em dia.') + '\nApp BZD atualizado (' + nApp + ' eventos com detalhes).';
  Logger.log(r);
  return r;
}

// Regras do app BZD (por id msNNNN). A Mídia Sonora manda em tudo, menos:
//  - ignorados: shows excluídos de propósito no app (ou que caíram) que a Mídia Sonora ainda mostra: não são recriados;
//  - horarioApp: shows com horário mudado no app: o horário daqui não é mexido (data, cidade, casa e status seguem a Mídia Sonora).
// Shows criados no app não têm a marca [sync-midiasonora], então este script nunca mexe neles.
// Se o app não responder, segue sem as regras.
function regrasApp_() {
  try { return AgendaGoogle.msRegras(); }
  catch (e) { Logger.log('Regras do app indisponíveis: ' + (e && e.message || e)); return { ignorados: {}, horarioApp: {} }; }
}

/* ===================== Mídia Sonora ===================== */

function login_() {
  var p = PropertiesService.getScriptProperties();
  var u = p.getProperty('MS_USUARIO'), s = p.getProperty('MS_SENHA');
  if (!u || !s) throw new Error('Faltam MS_USUARIO e MS_SENHA nas Propriedades do script.');
  var jar = {};
  var r1 = UrlFetchApp.fetch(LOGIN_URL, { followRedirects: false, muteHttpExceptions: true });
  guardarCookies_(jar, r1);
  var r2 = UrlFetchApp.fetch(LOGIN_URL, {
    method: 'post', followRedirects: false, muteHttpExceptions: true,
    headers: { Cookie: cookieStr_(jar) },
    payload: { user: u, password: s, submit: 'ENTRAR' }
  });
  guardarCookies_(jar, r2);
  // segue redirecionamentos guardando cookies
  var r = r2, n = 0;
  while ([301, 302, 303].indexOf(r.getResponseCode()) >= 0 && n++ < 4) {
    var loc = cabecalho_(r, 'Location');
    if (!loc) break;
    if (!/^https?:/.test(loc)) loc = LOGIN_URL.replace(/[^\/]*$/, '') + loc.replace(/^\.\//, '');
    r = UrlFetchApp.fetch(loc, { followRedirects: false, muteHttpExceptions: true, headers: { Cookie: cookieStr_(jar) } });
    guardarCookies_(jar, r);
  }
  return jar;
}

function buscarMes_(jar, d) {
  var mes = Number(Utilities.formatDate(d, TZ, 'M'));
  var ano = Utilities.formatDate(d, TZ, 'yyyy');
  var r = UrlFetchApp.fetch(AGENDA_URL, {
    method: 'post', followRedirects: false, muteHttpExceptions: true,
    headers: { Cookie: cookieStr_(jar) },
    payload: { CURDATE_month: MESES[mes - 1], CURDATE_YEAR: ano, CURDATE: '1/' + mes + '/' + ano }
  });
  var html = r.getContentText('UTF-8');
  if (r.getResponseCode() !== 200 || !/logoff/i.test(html) || html.indexOf('titledate') < 0) {
    throw new Error('Login na Mídia Sonora falhou (confira MS_USUARIO e MS_SENHA). HTTP ' + r.getResponseCode());
  }
  return html;
}

function lerEventos_(html, d) {
  var mes = Utilities.formatDate(d, TZ, 'MM'), ano = Utilities.formatDate(d, TZ, 'yyyy');
  var out = [];
  // cada evento pertence ao último <span class="titledate"> antes dele
  var dias = [], rd = /<span class="titledate">(\d+)<\/span>/g, md;
  while ((md = rd.exec(html))) dias.push({ pos: md.index, dia: md[1] });
  var re = /<div id="img(\d+)" class="eventocell[^"]*"([^>]*)>([\s\S]*?)<\/div>/g, mm;
  while ((mm = re.exec(html))) {
    var dia = null;
    for (var q = 0; q < dias.length && dias[q].pos < mm.index; q++) dia = dias[q].dia;
    if (!dia) continue;
    (function () {
      var linhas = mm[3].split(/<br\s*\/?>/i).map(limpar_).filter(String);
      var ev = { id: mm[1], data: ano + '-' + mes + '-' + ('0' + dia).slice(-2),
        status: STATUS_POR_COR[((mm[2].match(/background:\s*#(\w{6})/) || mm[2].match(/onmouseout="[^"]*#(\w{6})/) || [])[1] || '').toUpperCase()] || 'OUTROS', cidade: '', local: '', hora: '', obs: [] };
      linhas.forEach(function (l, k) {
        var a;
        if ((a = l.match(/^Local:\s*(.*)$/i))) ev.local = a[1].trim();
        else if ((a = l.match(/^Hor[aá]rio:\s*(.*)$/i))) ev.hora = a[1].trim();
        else if (k === 0) ev.cidade = l;
        else ev.obs.push(l);
      });
      ev.obs = ev.obs.join(' | ');
      out.push(ev);
    })();
  }
  return out;
}

/* ===================== agenda Google ===================== */

function acharEvento_(lista, it) {
  var livres = lista.filter(function (g) { return !g.usado && g.tag; });
  var a = livres.filter(function (g) { return g.tag.id && g.tag.id === it.id; });
  if (a.length) return a[0];
  a = livres.filter(function (g) {
    return !g.tag.id && g.tag.data === it.data && norm_(g.tag.cidade) === norm_(it.cidade) && norm_(g.tag.local) === norm_(it.local);
  });
  if (a.length) return a[0];
  a = livres.filter(function (g) { return !g.tag.id && g.tag.data === it.data && norm_(g.tag.cidade) === norm_(it.cidade); });
  return a.length === 1 ? a[0] : null;
}

function atualizar_(g, it, regras) {
  var e = g.ev, t = g.tag, notas = [];
  var desc = e.getDescription() || '';
  var titulo = e.getTitle().replace(/^\[SAIU DA MÍDIA\?\]\s*/, '');

  var stAntigo = (desc.match(/^Status:\s*(.*)$/m) || [])[1] || '';
  if (norm_(stAntigo) !== norm_(it.status)) {
    notas.push('status ' + (stAntigo || '?') + ' → ' + it.status);
    desc = trocarLinha_(desc, 'Status', it.status);
    titulo = /^\[[^\]]*\]/.test(titulo) ? titulo.replace(/^\[[^\]]*\]/, '[' + it.status + ']') : '[' + it.status + '] ' + titulo;
    if (COR_AGENDA[it.status]) e.setColor(COR_AGENDA[it.status]);
  }
  var mudouLocal = norm_(t.local) !== norm_(it.local), mudouCidade = norm_(t.cidade) !== norm_(it.cidade);
  if (mudouLocal) {
    notas.push('local ' + (t.local || '?') + ' → ' + it.local);
    desc = trocarLinha_(desc, 'Local', it.local);
  }
  if (mudouCidade) {
    notas.push('cidade ' + t.cidade + ' → ' + it.cidade);
    desc = trocarLinha_(desc, 'Cidade', it.cidade);
  }
  // Casa ou cidade mudou na Mídia Sonora: o título e o local do evento acompanham
  // (troca só a parte da casa/cidade no título; um nome de evento escrito no app fica)
  if (mudouLocal || mudouCidade) {
    titulo = trocarCasaNoTitulo_(titulo, t, it);
    var loc = localFmt_(it);
    if (loc && loc !== (e.getLocation() || '')) e.setLocation(loc);
  } else if (divergeDaMs_(titulo, e.getLocation() || '', it)) {
    // A Mídia Sonora manda (regra do Artur): título/local mudados fora dela (app ou agenda) voltam ao que ela diz
    notas.push('título e local acertados pela Mídia Sonora');
    titulo = tituloPelaMs_(titulo, e.getLocation() || '', it);
    e.setLocation(localFmt_(it));
  }

  // data / horário
  var horaMs = regras && regras.horarioApp[it.id] ? null : horaNum_(it.hora); // horário mudado no app: fica o do app
  var mudouData = t.data !== it.data;
  var horaAtual = e.isAllDayEvent() ? null : Number(Utilities.formatDate(e.getStartTime(), TZ, 'H'));
  if (mudouData || (horaMs !== null && horaMs !== horaAtual)) {
    if (horaMs !== null) {
      var ini = inicio_(it.data, horaMs);
      e.setTime(ini, new Date(ini.getTime() + 2 * 3600000));
      desc = trocarLinha_(desc, 'Horário', it.hora + ' (Mídia Sonora; término não informado)');
    } else if (e.isAllDayEvent()) {
      e.setAllDayDate(diaData_(it.data));
    } else {
      var dur = e.getEndTime() - e.getStartTime();
      var ini2 = inicio_(it.data, horaAtual);
      e.setTime(ini2, new Date(ini2.getTime() + dur));
    }
    if (mudouData) notas.push('data ' + t.data + ' → ' + it.data);
    if (horaMs !== null && horaMs !== horaAtual) notas.push('horário → ' + it.hora);
  }

  var novaTag = tagStr_(it);
  desc = desc.indexOf(TAG) >= 0 ? desc.replace(new RegExp(esc_(TAG) + '.*'), novaTag) : desc + '\n\n' + novaTag;
  if (desc !== e.getDescription()) e.setDescription(desc);
  if (titulo !== e.getTitle()) e.setTitle(titulo);
  return notas.length ? 'ATUALIZADO: ' + titulo + ' – ' + notas.join('; ') : null;
}

function criar_(cal, it) {
  var desc = 'Status: ' + it.status + '\nCidade: ' + it.cidade + '\nLocal: ' + (it.local || 'indefinido') +
    (it.hora ? '\nHorário: ' + it.hora + ' (Mídia Sonora; término não informado)' : '') +
    (it.obs ? '\nObs: ' + it.obs : '') + '\n\n' + tagStr_(it);
  var opts = { description: desc, location: localFmt_(it) };
  var h = horaNum_(it.hora), e;
  if (h !== null) {
    var ini = inicio_(it.data, h);
    e = cal.createEvent(tituloPadrao_(it), ini, new Date(ini.getTime() + 2 * 3600000), opts);
  } else {
    e = cal.createAllDayEvent(tituloPadrao_(it), diaData_(it.data), opts);
  }
  if (COR_AGENDA[it.status]) e.setColor(COR_AGENDA[it.status]);
}

/* ===================== utilidades ===================== */

function tituloPadrao_(it) {
  var partes = [];
  if (it.obs) partes.push(titleCase_(it.obs));
  if (it.local && norm_(it.local) !== 'indefinido') partes.push(titleCase_(it.local));
  partes.push(cidadeFmt_(it.cidade));
  return '[' + it.status + '] ' + partes.join(' – ');
}
// O título não traz a cidade da Mídia Sonora, ou a casa dela não aparece nem no título nem no local do evento?
function divergeDaMs_(titulo, loc, it) {
  var cid = norm_(cidadeFmt_(it.cidade).split('/')[0]);
  var casa = norm_(it.local) && norm_(it.local) !== 'indefinido' ? norm_(titleCase_(it.local)) : '';
  var nt = norm_(titulo), nl = norm_(loc);
  if (cid && nt.indexOf(cid) < 0) return true;
  return !!casa && nt.indexOf(casa) < 0 && nl.indexOf(casa) < 0;
}
// Título que diverge da Mídia Sonora: fica o nome do evento (o que não é cidade nem casa/local antigos do evento)
// e entram a casa e a cidade da Mídia Sonora. Ex.: "Réveillon Maravilha" -> "Réveillon Maravilha – Taiba/CE".
function tituloPelaMs_(titulo, loc, it) {
  var nl = norm_(loc);
  var fica = titulo.replace(/^\[[^\]]*\]\s*/, '').split(' – ').filter(function (p) {
    var n = norm_(p);
    return n && !/\/\s?[a-z]{2}$/.test(n) && nl.indexOf(n) < 0;
  });
  var casa = norm_(it.local) && norm_(it.local) !== 'indefinido' ? titleCase_(it.local) : '';
  if (casa && fica.some(function (p) { return norm_(p) === norm_(casa); })) casa = '';
  return '[' + it.status + '] ' + fica.concat(casa ? [casa] : [], [cidadeFmt_(it.cidade)]).join(' – ');
}
function localFmt_(it) {
  return (norm_(it.local) && norm_(it.local) !== 'indefinido' ? titleCase_(it.local) + ', ' : '') + cidadeFmt_(it.cidade);
}
// Troca no título a casa e a cidade antigas (t = marca antiga do evento) pelas novas (it = Mídia Sonora)
function trocarCasaNoTitulo_(titulo, t, it) {
  var pre = (titulo.match(/^\[[^\]]*\]\s*/) || [''])[0], corpo = titulo.slice(pre.length);
  if (!norm_(t.local) || norm_(t.local) === 'indefinido' || corpo.indexOf('–') < 0) return tituloPadrao_(it);
  var casaVelha = norm_(titleCase_(t.local)), cidVelha = norm_(cidadeFmt_(t.cidade));
  var casaNova = norm_(it.local) && norm_(it.local) !== 'indefinido' ? titleCase_(it.local) : '';
  var partes = corpo.split(' – ').map(function (p) {
    var n = norm_(p);
    if (casaVelha && n === casaVelha) return casaNova;
    if (cidVelha && n === cidVelha) return cidadeFmt_(it.cidade);
    return p;
  }).filter(function (p) { return p; });
  return pre + partes.join(' – ');
}
function resumo_(it) { return tituloPadrao_(it) + ' – ' + it.data + (it.hora ? ' ' + it.hora : ''); }
function tagStr_(it) { return TAG + ' ' + it.data + '|' + it.cidade + '|' + it.local + '|ms' + it.id; }
function lerTag_(desc) {
  var l = (String(desc).match(new RegExp(esc_(TAG) + '\\s*(.*)')) || [])[1];
  if (!l) return null;
  var p = l.split('|');
  return { data: (p[0] || '').trim(), cidade: (p[1] || '').trim(), local: (p[2] || '').trim(),
    id: ((p[3] || '').match(/ms(\d+)/) || [])[1] || '' };
}
function trocarLinha_(desc, campo, valor) {
  var re = new RegExp('^' + campo + ':.*$', 'm');
  if (re.test(desc)) return desc.replace(re, campo + ': ' + valor);
  var i = desc.indexOf('\n\n');
  return i >= 0 ? desc.slice(0, i) + '\n' + campo + ': ' + valor + desc.slice(i) : campo + ': ' + valor + '\n' + desc;
}
function horaNum_(h) { var s = String(h || '').trim(); var m = s.match(/^(\d{1,2})\s*[:h]/i) || s.match(/(?:^|\D)(\d{1,2})\s*h/i); return m ? Number(m[1]) : null; }
// horário de madrugada (antes das 6h) = dia seguinte
function inicio_(data, h) {
  var d = Utilities.parseDate(data + ' ' + ('0' + h).slice(-2) + ':00', TZ, 'yyyy-MM-dd HH:mm');
  if (h < 6) d = new Date(d.getTime() + 24 * 3600000);
  return d;
}
function diaData_(data) { var p = data.split('-'); return new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2])); }
function hojeStr_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'); }
function limpar_(s) {
  return String(s).replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')
    .replace(/&#(\d+);/g, function (_, n) { return String.fromCharCode(n); }).replace(/\s+/g, ' ').trim();
}
function norm_(s) { return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim(); }
function titleCase_(s) {
  var peq = { de: 1, da: 1, do: 1, das: 1, dos: 1, e: 1 };
  return String(s).toLowerCase().split(' ').map(function (w, i) {
    return (i && peq[w]) ? w : w.charAt(0).toUpperCase() + w.slice(1);
  }).join(' ');
}
function cidadeFmt_(c) {
  var p = String(c).split('/');
  return titleCase_(p[0]) + (p[1] ? '/' + p[1].toUpperCase() : '');
}
function esc_(s) { return s.replace(/[.*+?^$(){}|[\]\\]/g, '\\$&'); }
function guardarCookies_(jar, resp) {
  var h = resp.getAllHeaders()['Set-Cookie'];
  if (!h) return;
  (Array.isArray(h) ? h : [h]).forEach(function (c) {
    var kv = c.split(';')[0], i = kv.indexOf('=');
    if (i > 0) jar[kv.slice(0, i).trim()] = kv.slice(i + 1).trim();
  });
}
function cookieStr_(jar) { return Object.keys(jar).map(function (k) { return k + '=' + jar[k]; }).join('; '); }
function cabecalho_(resp, nome) {
  var h = resp.getAllHeaders();
  for (var k in h) if (k.toLowerCase() === nome.toLowerCase()) return Array.isArray(h[k]) ? h[k][0] : h[k];
  return null;
}
function avisar_(assunto, corpo) {
  MailApp.sendEmail(Session.getEffectiveUser().getEmail(), '[BZD] ' + assunto, corpo);
}


/* ===================== app BZD (aba Agenda da planilha) ===================== */

var PLANILHA_ID = '1a886gJnCjGiI1ok7MWl_a7E_-u5LrasL4rr9vLlimnc';
var STATUS_COM_ID = { 'CONFIRMADO': 1, 'ON': 1, 'PARTICIPAÇÃO': 1 };

// Copia todos os eventos da agenda Benza Deus (de hoje em diante) para a aba Agenda do app,
// com as informações completas da descrição. Linhas de dias passados não são mexidas.
function atualizarApp_(cal, fimJanela) {
  var ss = SpreadsheetApp.openById(PLANILHA_ID);
  var aba = ss.getSheetByName('Agenda');
  var hoje = hojeStr_();
  var ult = aba.getLastRow();
  var antigas = ult > 1 ? aba.getRange(2, 1, ult - 1, 8).getDisplayValues() : [];
  var passadas = antigas.filter(function (r) { return r[0] && r[0] < hoje; });
  var futurasAntigas = antigas.filter(function (r) { return r[0] && r[0] >= hoje; });

  var ini = Utilities.parseDate(hoje + ' 00:00', TZ, 'yyyy-MM-dd HH:mm');
  var novas = cal.getEvents(ini, fimJanela).map(function (e) {
    var allDay = e.isAllDayEvent();
    var data = Utilities.formatDate(e.getStartTime(), TZ, 'yyyy-MM-dd');
    var titulo = e.getTitle().replace(/^\[SAIU DA MÍDIA\?\]\s*/, '');
    var st = (titulo.match(/^\[([^\]]+)\]/) || [])[1] || '';
    titulo = titulo.replace(/^\[[^\]]+\]\s*/, '');
    var info = infoDaDescricao_(e.getDescription());
    var velha = acharLinha_(futurasAntigas, data, titulo);
    if (!info && velha && velha[6]) info = velha[6];
    var id = velha && velha[7] ? velha[7] : (STATUS_COM_ID[st] ? data + '-' + slug_(titulo.split(' – ')[0].split('/')[0]) : '');
    return [data,
      allDay ? '' : Utilities.formatDate(e.getStartTime(), TZ, 'HH:mm'),
      allDay ? '' : Utilities.formatDate(e.getEndTime(), TZ, 'HH:mm'),
      st, titulo, e.getLocation() || '', info, id];
  });

  var todas = passadas.concat(novas).sort(function (a, b) {
    return (a[0] + (a[1] || '99')).localeCompare(b[0] + (b[1] || '99'));
  });
  var n = Math.max(todas.length, antigas.length);
  var saida = [];
  for (var i = 0; i < n; i++) saida.push(todas[i] || ['', '', '', '', '', '', '', '']);
  if (n) {
    aba.getRange(2, 1, n, 3).setNumberFormat('@');
    aba.getRange(2, 1, n, 8).setValues(saida);
  }

  // aba Shows: garante o ID dos shows confirmados (checklist usa)
  var shows = ss.getSheetByName('Shows');
  if (shows) {
    var ids = {};
    if (shows.getLastRow() > 1) shows.getRange(2, 1, shows.getLastRow() - 1, 1).getDisplayValues().forEach(function (r) { ids[r[0]] = 1; });
    novas.forEach(function (r) {
      if (r[7] && STATUS_COM_ID[r[3]] && !ids[r[7]]) {
        var lin = shows.getLastRow() + 1;
        shows.getRange(lin, 2).setNumberFormat('@');
        shows.getRange(lin, 1, 1, 3).setValues([[r[7], r[0], r[4]]]);
        ids[r[7]] = 1;
      }
    });
  }
  return novas.length;
}

function infoDaDescricao_(d) {
  var t = String(d || '').replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|li)>/gi, '\n').replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
  return t.split('\n').filter(function (l) {
    return !/^\s*(Status|Cidade|Local):/i.test(l) && l.indexOf(TAG) < 0;
  }).join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

function acharLinha_(linhas, data, titulo) {
  var mesmas = linhas.filter(function (r) { return r[0] === data; });
  var a = mesmas.filter(function (r) { return norm_(r[4]) === norm_(titulo); });
  if (a.length) return a[0];
  return mesmas.length === 1 ? mesmas[0] : null;
}

function slug_(s) { return norm_(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); }
