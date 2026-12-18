// BZD – função "bzd-acoes", parte dos avisos no celular (aviso das 9h com o show do dia e as ações, resumo de segunda,
// ação atrasada concluída). O index.ts atende o app e chama daqui.
import { hojeBR, permDe, sb, somaDias } from './comum.ts';

// ===== Aviso das atrasadas: notificação do próprio app (Web Push com VAPID, sem conteúdo no envio) =====
// O celular recebe só um "toque" e busca o texto em push_aviso. As chaves ficam em bzd_config, criadas aqui no primeiro uso.
const b64u = (u: Uint8Array) => btoa(String.fromCharCode(...u)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
let _VAPID: { pub: string; key: CryptoKey } | null = null;
export async function vapid() {
  if (_VAPID) return _VAPID;
  const ler = async () => { const { data } = await sb.from('bzd_config').select('chave,valor').in('chave', ['vapid_pub', 'vapid_priv']); const m: any = {}; (data || []).forEach((r: any) => m[r.chave] = r.valor); return m; };
  let m = await ler();
  if (!m.vapid_pub || !m.vapid_priv) {
    const kp = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']) as CryptoKeyPair;
    const pub = b64u(new Uint8Array(await crypto.subtle.exportKey('raw', kp.publicKey)));
    const priv = JSON.stringify(await crypto.subtle.exportKey('jwk', kp.privateKey));
    await sb.from('bzd_config').upsert([{ chave: 'vapid_pub', valor: pub }, { chave: 'vapid_priv', valor: priv }], { onConflict: 'chave', ignoreDuplicates: true });
    m = await ler();
  }
  const key = await crypto.subtle.importKey('jwk', JSON.parse(m.vapid_priv), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  _VAPID = { pub: m.vapid_pub, key };
  return _VAPID;
}
const PUSH_HOST = /^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|[a-z0-9.-]+\.push\.apple\.com|[a-z0-9.-]+\.notify\.windows\.com|push\.services\.mozilla\.com)$/;
export function endpointOk(e: string) { try { const u = new URL(e); return u.protocol === 'https:' && PUSH_HOST.test(u.hostname) && e.length < 1000; } catch { return false; } }
async function enviarPush(endpoint: string) {
  const v = await vapid();
  const enc = (o: unknown) => b64u(new TextEncoder().encode(JSON.stringify(o)));
  const ini = enc({ typ: 'JWT', alg: 'ES256' }) + '.' + enc({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: 'https://nossosom.github.io/bzd/' });
  const sig = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, v.key, new TextEncoder().encode(ini)));
  const r = await fetch(endpoint, { method: 'POST', headers: { TTL: '43200', Urgency: 'normal', Authorization: `vapid t=${ini}.${b64u(sig)}, k=${v.pub}`, 'Content-Length': '0' } });
  await r.body?.cancel();
  return r.status;
}
function textoAviso(lista: any[]) {
  const hj = hojeBR();
  const atr = lista.filter((a) => a.prazo_data < hj), vh = lista.filter((a) => a.prazo_data === hj);
  const pl = (n: number, um: string, v: string) => n === 1 ? um : v.replace('N', String(n));
  let titulo: string;
  if (atr.length && vh.length) titulo = `${pl(atr.length, '1 ação sua atrasada', 'N ações suas atrasadas')} e ${pl(vh.length, '1 vence hoje', 'N vencem hoje')}`;
  else if (atr.length) titulo = pl(atr.length, '1 ação sua passou do prazo', 'N ações suas passaram do prazo');
  else titulo = pl(vh.length, '1 ação sua vence hoje', 'N ações suas vencem hoje');
  const ord = [...atr, ...vh], n = ord.length;
  const nomes = ord.slice(0, 3).map((a) => a.acao.length > 40 ? a.acao.slice(0, 38) + '…' : a.acao).join(' · ');
  return { titulo, texto: nomes + (n > 3 ? ` e mais ${n - 3}` : ''), url: atr.length ? 'acoes.html#atrasadas' : 'acoes.html#comvoce', ids: ord.map((a) => a.id), ...(n === 1 ? { st: ord[0].status } : {}) };
}
export async function guardaEEnvia(i: any, aviso: any, campo = 'aviso') {
  await sb.from('push_inscricoes').update({ [campo]: { ...aviso, em: new Date().toISOString() } }).eq('id', i.id);
  const st = await enviarPush(i.endpoint).catch(() => 0);
  if (st === 404 || st === 410) { await sb.from('push_inscricoes').delete().eq('id', i.id); return 'removida'; }
  if (st >= 200 && st < 300) { await sb.from('push_inscricoes').update({ ultimo_envio: new Date().toISOString() }).eq('id', i.id); return 'ok'; }
  console.error('push', st, new URL(i.endpoint).hostname); return 'falhou';
}
// Show do dia no aviso das 9h: título, hora e cidade; tocar abre o Início com o roteiro de hoje
const horaCurta = (v: string) => { const m = String(v || '').match(/(\d{1,2})[:hH](\d{2})?/); return m ? (+m[1]) + 'h' + (m[2] && m[2] !== '00' ? m[2] : '') : ''; };
function textoShow(l: any[]) {
  const s = l[0];
  const cid = String(s.local || '').split(/\s*[,\n]\s*/).filter(Boolean).slice(-1)[0] || '';
  const partes = [s.inicio ? 'Show às ' + horaCurta(s.inicio) : 'Horário a confirmar', cid].filter(Boolean);
  return { titulo: 'Hoje: ' + String(s.titulo || 'show'), texto: partes.join(' · ') + (l.length > 1 ? ` · e mais ${l.length - 1} hoje` : '') + '\nToque para ver horários, endereço e contatos.', url: './', tipo: 'show' };
}
export async function avisoAtrasadas() {
  const { data: ins } = await sb.from('push_inscricoes').select('id,equipe_id,endpoint');
  if (!ins || !ins.length) return { inscricoes: 0, enviados: 0 };
  const ids = [...new Set(ins.map((i: any) => i.equipe_id))];
  const { data: ativos } = await sb.from('equipe').select('id,papel,perfil,perm').in('id', ids).eq('ativo', true);
  const pes: Record<number, any> = {};
  (ativos || []).forEach((x: any) => pes[x.id] = x);
  const { data: ac } = await sb.from('acoes').select('id,acao,responsavel_id,prazo_data,status').in('responsavel_id', ids).neq('status', 'Concluído').lte('prazo_data', hojeBR()).order('prazo_data');
  const por: Record<number, any[]> = {};
  (ac || []).forEach((a: any) => (por[a.responsavel_id] ||= []).push(a));
  // shows de hoje (o mesmo filtro do "Hoje" no Início: sem excluídos, ensaios e lembretes)
  const { data: sh } = await sb.from('shows').select('titulo,inicio,local,status').eq('data', hojeBR()).order('inicio');
  const hoje = (sh || []).filter((s: any) => !/^(EXCLUIDO|ENSAIO|LEMBRETES)$/i.test(String(s.status || '')));
  const avShow = hoje.length ? textoShow(hoje) : null;
  let enviados = 0;
  for (const i of ins) {
    const u = pes[i.equipe_id];
    if (!u) continue;
    const l = por[i.equipe_id];
    // o show do dia vai para quem vê a agenda; fica guardado junto e sai no mesmo toque das ações
    let veShow = false;
    if (avShow) { u._p = await permDe(u); veShow = u.papel === 'admin' || (u._p.agenda || 0) >= 1; }
    if (veShow && l && l.length) await sb.from('push_inscricoes').update({ aviso_show: { ...avShow, em: new Date().toISOString() } }).eq('id', i.id);
    if (l && l.length) { if ((await guardaEEnvia(i, textoAviso(l))) === 'ok') enviados++; }
    else if (veShow) { if ((await guardaEEnvia(i, avShow, 'aviso_show')) === 'ok') enviados++; }
  }
  return { inscricoes: ins.length, enviados, show: !!avShow };
}

// Resumo da semana (segunda, 8h de Brasília): só para admin, com o que atrasou na equipe e de quem é
export async function resumoSemanal() {
  const { data: ins } = await sb.from('push_inscricoes').select('id,equipe_id,endpoint');
  if (!ins || !ins.length) return { inscricoes: 0, enviados: 0 };
  const { data: adm } = await sb.from('equipe').select('id').in('id', [...new Set(ins.map((i: any) => i.equipe_id))]).eq('ativo', true).eq('papel', 'admin');
  const ok = new Set((adm || []).map((x: any) => x.id));
  const alvo = ins.filter((i: any) => ok.has(i.equipe_id));
  if (!alvo.length) return { inscricoes: ins.length, enviados: 0 };
  const hj = hojeBR(), fim = somaDias(hj, 6);
  const { data: ac } = await sb.from('acoes').select('id,responsavel,responsavel_id,prazo_data,status').neq('status', 'Concluído').not('prazo_data', 'is', null).lte('prazo_data', fim);
  const atr = (ac || []).filter((a: any) => a.prazo_data < hj), sem = (ac || []).filter((a: any) => a.prazo_data >= hj).length;
  const por: Record<string, number> = {};
  atr.forEach((a: any) => { const k = String(a.responsavel || 'Sem responsável').split(' (')[0]; por[k] = (por[k] || 0) + 1; });
  const pes = Object.entries(por).sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0]));
  const vs = sem ? `${sem} ${sem === 1 ? 'vence' : 'vencem'} até domingo` : '';
  // o que a equipe concluiu nos últimos 7 dias (pelo histórico; só conta se ainda está concluída)
  const { data: evc } = await sb.from('acao_evolucao').select('acao_id').eq('status_para', 'Concluído').neq('status_de', 'Concluído').gte('criado_em', somaDias(hj, -7) + 'T03:00:00Z');
  const cids = [...new Set((evc || []).map((e: any) => e.acao_id))];
  const { data: cac } = cids.length ? await sb.from('acoes').select('responsavel').in('id', cids).eq('status', 'Concluído') : { data: [] as any[] };
  const pc: Record<string, number> = {};
  (cac || []).forEach((a: any) => { const k = String(a.responsavel || 'Sem responsável').split(' (')[0]; pc[k] = (pc[k] || 0) + 1; });
  const nc = (cac || []).length, top = Object.entries(pc).sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0])).slice(0, 3);
  const cs = nc ? `${nc} ${nc === 1 ? 'concluída' : 'concluídas'} na semana passada (${top.map(([n, c]) => `${n} ${c}`).join(' · ')}${Object.keys(pc).length > 3 ? ' e mais' : ''})` : 'Nenhuma concluída na semana passada';
  const aviso = atr.length
    ? { titulo: `Semana: ${atr.length} ${atr.length === 1 ? 'ação atrasada' : 'ações atrasadas'} na equipe`, texto: pes.slice(0, 4).map(([n, c]) => `${n} ${c}`).join(' · ') + (pes.length > 4 ? ` e mais ${pes.length - 4}` : '') + (vs ? ` · ${vs}` : '') + '\n' + cs + '.', url: 'acoes.html#atrasadas' }
    : { titulo: 'Semana: nenhuma ação atrasada na equipe', texto: (vs ? vs[0].toUpperCase() + vs.slice(1) + '.' : 'Nada vence até domingo.') + '\n' + cs + '.', url: 'acoes.html' };
  let enviados = 0;
  for (const i of alvo) if ((await guardaEEnvia(i, { ...aviso, tipo: 'semanal' }, 'aviso_semanal')) === 'ok') enviados++;
  return { inscricoes: ins.length, enviados };
}

// Aviso ao admin quando alguém conclui uma ação que estava atrasada (não avisa quem concluiu)
export async function avisaConcluida(a: any, quemId: number, quem: string) {
  try {
    if (!a || !a.prazo_data || a.prazo_data >= hojeBR()) return;
    const { data: adm } = await sb.from('equipe').select('id').eq('ativo', true).eq('papel', 'admin').neq('id', quemId);
    const ids = (adm || []).map((x: any) => x.id);
    if (!ids.length) return;
    const { data: ins } = await sb.from('push_inscricoes').select('id,equipe_id,endpoint').in('equipe_id', ids);
    if (!ins || !ins.length) return;
    const nm = String(a.acao || 'Ação'), pz = a.prazo_data.slice(8, 10) + '/' + a.prazo_data.slice(5, 7);
    const aviso = { titulo: `${String(quem || 'Alguém').split(' (')[0]} concluiu uma ação atrasada`, texto: `${nm.length > 50 ? nm.slice(0, 48) + '…' : nm} · o prazo era ${pz}`, url: 'acoes.html#acao-' + a.id, tipo: 'concluida' };
    for (const i of ins) await guardaEEnvia(i, aviso, 'aviso_extra');
  } catch (e) { console.error('aviso concluida', (e as Error).message); }
}
