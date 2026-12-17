// BZD – função "bzd-acoes" (publicada pelo GitHub Actions)
import { createClient } from 'jsr:@supabase/supabase-js@2';

const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Max-Age': '86400',
};
const resp = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...CORS, 'Content-Type': 'application/json' } });

// Quais setores cada perfil enxerga (null = tudo). Só o admin cria/edita; o responsável registra a evolução.
const VE: Record<string, string[] | null> = {
  producao: null,
  artistas: null,
  tecnica: ['Técnica'],
  banda: ['Direção musical', 'Banda'],
};
// Responsável fixo por setor (Capas e Banda: escolhido na ação)
const RESP_SETOR: Record<string, string> = {
  'Produção': 'Vaz (Produção geral)',
  'Técnica': 'Artur Senna',
  'Direção musical': 'Júnior Alvarenga',
};
const isAdmin = (u: any) => u.papel === 'admin' || ((u._p && u._p.acoes) || 0) >= 3;
const PDEF: Record<string, number> = { agenda: 2, lancar: 1, mural: 2, contatos: 1, checklist: 2, rider: 1, acoes: 1, mais: 0, equipe: 0 };
async function permDe(u: any) {
  if (u.papel === 'admin') return { acoes: 3, setores: null };
  const { data: pf } = await sb.from('perfis').select('perm,setores').eq('chave', u.perfil || '').maybeSingle();
  const p: any = { ...PDEF, ...((pf && pf.perm) || {}), ...(u.perm || {}) };
  p.setores = pf ? (pf.setores || []) : (VE[u.perfil || ''] || []);
  return p;
}
const podeVer = (u: any, setor: string) => {
  if (isAdmin(u)) return true;
  const n = (u._p && u._p.acoes) || 0;
  if (n >= 2) return true;
  if (n < 1) return false;
  const l = (u._p && u._p.setores) || [];
  return l.includes(setor);
};

// Texto do prazo para o histórico: data dd/mm (com o combinado, se houver) ou o combinado
function descPrazo(pd: string | null, pz: string | null) {
  const t = String(pz || '').trim();
  if (pd) { const d = pd.slice(8, 10) + '/' + pd.slice(5, 7); return t && t !== 'A definir' && t !== d ? d + ' (' + t + ')' : d; }
  return t && t !== 'A definir' ? t : 'sem prazo';
}
async function registraPrazo(a: any, pd: string | null, pz: string, autor: string, desfazer = false) {
  const antes = descPrazo(a.prazo_data || null, a.prazo), depois = descPrazo(pd, pz);
  if (antes === depois) return;
  const texto = desfazer ? 'Desfez a troca de prazo (voltou para ' + depois + ')' : 'Mudou o prazo de ' + antes + ' para ' + depois;
  const { error } = await sb.from('acao_evolucao').insert({ acao_id: a.id, autor, status_de: a.status, status_para: a.status, texto, fotos: [] });
  if (error) console.error('historico prazo', error.message);
}
// Setor de cada perfil: quando o responsável muda para alguém de outro setor, a ação vai junto (Artistas não muda o setor)
const SETOR_DO_PERFIL: Record<string, string> = { tecnica: 'Técnica', producao: 'Produção', diretor_musical: 'Direção musical', banda: 'Banda' };
// Responsável: quem o admin escolher; sem escolha, o padrão do setor (Técnica, Produção, Direção musical) ou "A definir"
async function responsavelPara(setor: string, rid: any) {
  if (rid) {
    const { data } = await sb.from('equipe').select('id,nome,perfil,ativo').eq('id', rid).maybeSingle();
    if (data && data.ativo !== false && (setor !== 'Capas' || data.perfil === 'artistas')) return { responsavel_id: data.id, responsavel: data.nome };
  }
  const fixo = RESP_SETOR[setor];
  if (fixo) {
    const { data } = await sb.from('equipe').select('id,nome').eq('nome', fixo).maybeSingle();
    return data ? { responsavel_id: data.id, responsavel: data.nome } : { responsavel_id: null, responsavel: fixo };
  }
  return { responsavel_id: null, responsavel: 'A definir' };
}
async function registraResp(a: any, novo: string, autor: string) {
  const antes = String(a.responsavel || 'A definir'), depois = String(novo || 'A definir');
  if (antes === depois) return;
  const { error } = await sb.from('acao_evolucao').insert({ acao_id: a.id, autor, status_de: a.status, status_para: a.status, texto: 'Mudou o responsável de ' + antes + ' para ' + depois, fotos: [] });
  if (error) console.error('historico responsavel', error.message);
}

// Fotos das ações: bucket privado "acoes"; o app só manda caminhos que o próprio servidor gerou
const FOTO_RE = /^a\/[a-z0-9_-]{1,20}\/[0-9]{10,15}-[a-z0-9]{4,10}\.(jpg|jpeg|png|webp)$/;
const MAX_FOTOS = 8;
const limpaFotos = (x: unknown): string[] => [...new Set((Array.isArray(x) ? x : []).map(String).filter((f) => FOTO_RE.test(f)))].slice(0, MAX_FOTOS);
async function assinar(paths: string[]) {
  const mp: Record<string, string> = {};
  for (let i = 0; i < paths.length; i += 100) {
    const { data } = await sb.storage.from('acoes').createSignedUrls(paths.slice(i, i + 100), 6 * 3600);
    (data || []).forEach((x: any) => { if (x.signedUrl && x.path) mp[x.path] = x.signedUrl; });
  }
  return mp;
}


// ===== Aviso das atrasadas: notificação do próprio app (Web Push com VAPID, sem conteúdo no envio) =====
// O celular recebe só um "toque" e busca o texto em push_aviso. As chaves ficam em bzd_config, criadas aqui no primeiro uso.
const b64u = (u: Uint8Array) => btoa(String.fromCharCode(...u)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
let _VAPID: { pub: string; key: CryptoKey } | null = null;
async function vapid() {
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
function endpointOk(e: string) { try { const u = new URL(e); return u.protocol === 'https:' && PUSH_HOST.test(u.hostname) && e.length < 1000; } catch { return false; } }
async function enviarPush(endpoint: string) {
  const v = await vapid();
  const enc = (o: unknown) => b64u(new TextEncoder().encode(JSON.stringify(o)));
  const ini = enc({ typ: 'JWT', alg: 'ES256' }) + '.' + enc({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: 'https://nossosom.github.io/bzd/' });
  const sig = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, v.key, new TextEncoder().encode(ini)));
  const r = await fetch(endpoint, { method: 'POST', headers: { TTL: '43200', Urgency: 'normal', Authorization: `vapid t=${ini}.${b64u(sig)}, k=${v.pub}`, 'Content-Length': '0' } });
  await r.body?.cancel();
  return r.status;
}
const hojeBR = () => new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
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
async function guardaEEnvia(i: any, aviso: any, campo = 'aviso') {
  await sb.from('push_inscricoes').update({ [campo]: { ...aviso, em: new Date().toISOString() } }).eq('id', i.id);
  const st = await enviarPush(i.endpoint).catch(() => 0);
  if (st === 404 || st === 410) { await sb.from('push_inscricoes').delete().eq('id', i.id); return 'removida'; }
  if (st >= 200 && st < 300) { await sb.from('push_inscricoes').update({ ultimo_envio: new Date().toISOString() }).eq('id', i.id); return 'ok'; }
  console.error('push', st, new URL(i.endpoint).hostname); return 'falhou';
}
async function avisoAtrasadas() {
  const { data: ins } = await sb.from('push_inscricoes').select('id,equipe_id,endpoint');
  if (!ins || !ins.length) return { inscricoes: 0, enviados: 0 };
  const ids = [...new Set(ins.map((i: any) => i.equipe_id))];
  const { data: ativos } = await sb.from('equipe').select('id').in('id', ids).eq('ativo', true);
  const ok = new Set((ativos || []).map((x: any) => x.id));
  const { data: ac } = await sb.from('acoes').select('id,acao,responsavel_id,prazo_data,status').in('responsavel_id', ids).neq('status', 'Concluído').lte('prazo_data', hojeBR()).order('prazo_data');
  const por: Record<number, any[]> = {};
  (ac || []).forEach((a: any) => (por[a.responsavel_id] ||= []).push(a));
  let enviados = 0;
  for (const i of ins) {
    const l = por[i.equipe_id];
    if (!ok.has(i.equipe_id) || !l || !l.length) continue;
    if ((await guardaEEnvia(i, textoAviso(l))) === 'ok') enviados++;
  }
  return { inscricoes: ins.length, enviados };
}

// Resumo da semana (segunda, 8h de Brasília): só para admin, com o que atrasou na equipe e de quem é
const somaDias = (iso: string, n: number) => new Date(Date.parse(iso + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
async function resumoSemanal() {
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
async function avisaConcluida(a: any, quemId: number, quem: string) {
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

let _ACAO = '';
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  try {
    const q = new URL(req.url).searchParams;
    // "ping" do agendador (pg_cron): mantém a função acordada, sem tocar no banco
    if (req.method === 'GET' && q.get('ping')) return new Response('ok');
    // Agendador (pg_cron, 9h de Brasília): aviso das atrasadas para quem ligou a notificação
    if (q.get('cron') === 'atrasadas' || q.get('cron') === 'semanal') {
      const { data: c } = await sb.from('bzd_config').select('valor').eq('chave', 'cron_atrasadas').maybeSingle();
      if (!c || req.headers.get('x-bzd-cron') !== c.valor) return new Response('não', { status: 403 });
      return resp(q.get('cron') === 'semanal' ? await resumoSemanal() : await avisoAtrasadas());
    }
    const b = req.method === 'GET' ? { acao: q.get('acao'), token: q.get('token') } as any : await req.json();
    const cod = String(b.codigo || '').trim();
    _ACAO = String(b.acao || '');
    // IP real: o da Cloudflare não pode ser forjado pelo cabeçalho X-Forwarded-For
    const ip = (req.headers.get('cf-connecting-ip') || req.headers.get('x-real-ip') || (req.headers.get('x-forwarded-for') || '').split(',').pop() || '').trim() || '?';
    // quem está pedindo: já começa a buscar junto com a contagem de tentativas (um pedido a menos na espera)
    const euP: any = cod ? Promise.resolve(sb.from('equipe').select('id,nome,papel,perfil,ativo,perm').eq('codigo', cod).eq('ativo', true).maybeSingle()) : Promise.resolve({ data: null });
    const { count: falhas } = await sb.from('login_falhas').select('id', { count: 'exact', head: true }).eq('ip', ip).gte('quando', new Date(Date.now() - 15 * 60e3).toISOString());
    if ((falhas || 0) >= 10) return resp({ erro: 'Muitas tentativas com código errado. Espere 15 minutos.' }, 429);
    // Foto mandada ao Claude no chat: o Claude grava a imagem na tabela foto_import (só o banco escreve lá) com um token
    // de uso único; esta chamada sobe a imagem para o bucket e anexa na ação. Sem código de login.
    if (b.acao === 'foto_importar') {
      const tk = String(b.token || '');
      if (!/^[a-f0-9]{32,64}$/.test(tk)) return resp({ erro: 'Token inválido' });
      const { data: fi } = await sb.from('foto_import').select('*').eq('token', tk).gte('criado_em', new Date(Date.now() - 3600e3).toISOString()).maybeSingle();
      if (!fi) { await sb.from('login_falhas').insert({ ip, funcao: 'bzd-acoes' }); return resp({ erro: 'Token inválido' }); }
      await sb.from('foto_import').delete().eq('id', fi.id);
      const { data: a } = await sb.from('acoes').select('id,fotos').eq('id', fi.acao_id).maybeSingle();
      if (!a) return resp({ erro: 'Ação não encontrada' });
      const tipo = ['image/png', 'image/webp'].includes(fi.tipo) ? fi.tipo : 'image/jpeg';
      const path = 'a/' + a.id + '/' + Date.now() + '-' + Math.random().toString(36).slice(2, 8).padEnd(4, '0') + '.' + (tipo === 'image/png' ? 'png' : tipo === 'image/webp' ? 'webp' : 'jpg');
      let bytes: Uint8Array;
      if (fi.b64) bytes = Uint8Array.from(atob(fi.b64), (c) => c.charCodeAt(0));
      else if (/^https:\/\/raw\.githubusercontent\.com\/nossosom\//.test(fi.url || '')) {
        const r = await fetch(fi.url); if (!r.ok) return resp({ erro: 'Não consegui baixar a foto (' + r.status + ')' });
        bytes = new Uint8Array(await r.arrayBuffer());
      } else return resp({ erro: 'Foto sem conteúdo' });
      if (bytes.length > 10e6) return resp({ erro: 'Foto grande demais' });
      const { error: eu1 } = await sb.storage.from('acoes').upload(path, bytes, { contentType: tipo });
      if (eu1) throw eu1;
      const { error: eu2 } = await sb.from('acoes').update({ fotos: [...(a.fotos || []), path].slice(-MAX_FOTOS) }).eq('id', a.id);
      if (eu2) throw eu2;
      return resp({ ok: true, path });
    }
    // O celular recebeu o "toque" da notificação e busca o texto do aviso (sem código: o endereço da inscrição é a chave)
    if (b.acao === 'push_aviso') {
      const ep = String(b.endpoint || '');
      if (!endpointOk(ep)) return resp({ erro: 'Inscrição inválida' });
      const { data: i } = await sb.from('push_inscricoes').select('aviso,aviso_semanal,aviso_extra,aviso_conversa').eq('endpoint', ep).maybeSingle();
      const rec = (a: any) => a && (!a.em || Date.now() - Date.parse(a.em) < 14 * 3600e3);
      const todos = [i && i.aviso, i && i.aviso_semanal, i && i.aviso_extra, i && i.aviso_conversa].filter(rec).sort((x: any, y: any) => String(y.em || '').localeCompare(String(x.em || '')));
      if (!todos.length) return resp({ titulo: 'BZD', texto: 'Abra as Ações para ver o que está com você.', url: 'acoes.html', lista: [] });
      // mostra só o que este celular ainda não mostrou (o resumo de segunda não repete no aviso das 9h)
      let lista = todos.filter((a: any) => !a.visto);
      if (!lista.length) lista = [todos[0]];
      const up: any = {};
      if (i.aviso && !i.aviso.visto) up.aviso = { ...i.aviso, visto: true };
      if (i.aviso_semanal && !i.aviso_semanal.visto) up.aviso_semanal = { ...i.aviso_semanal, visto: true };
      if (i.aviso_extra && !i.aviso_extra.visto) up.aviso_extra = { ...i.aviso_extra, visto: true };
      if (i.aviso_conversa && !i.aviso_conversa.visto) up.aviso_conversa = { ...i.aviso_conversa, visto: true };
      if (Object.keys(up).length) await sb.from('push_inscricoes').update(up).eq('endpoint', ep);
      return resp({ ...lista[0], lista });
    }
    // Botões da notificação de uma ação: "Feito" conclui; "Em andamento" marca que começou; "Adiar para amanhã" passa o prazo para amanhã (tudo fica no histórico)
    if (b.acao === 'push_adiar' || b.acao === 'push_feito' || b.acao === 'push_andamento') {
      const ep = String(b.endpoint || ''), id = Number(b.acao_id);
      if (!endpointOk(ep) || !id) return resp({ erro: 'Inscrição inválida' });
      const { data: i } = await sb.from('push_inscricoes').select('equipe_id,aviso').eq('endpoint', ep).maybeSingle();
      if (!i || !i.aviso || !(i.aviso.ids || []).includes(id)) return resp({ erro: 'Este aviso não é mais válido' });
      const { data: pe } = await sb.from('equipe').select('nome').eq('id', i.equipe_id).eq('ativo', true).maybeSingle();
      const { data: a } = await sb.from('acoes').select('id,acao,status,prazo,prazo_data,responsavel_id').eq('id', id).maybeSingle();
      if (!pe || !a || a.responsavel_id !== i.equipe_id) return resp({ erro: 'Sem acesso a esta ação' });
      // Botão "Feito": conclui a ação e registra no histórico, como o toque no status dentro do app
      if (b.acao === 'push_feito') {
        if (a.status === 'Concluído') return resp({ ok: true, acao: a.acao, nada: true });
        const { error: e1 } = await sb.from('acao_evolucao').insert({ acao_id: a.id, autor: pe.nome, status_de: a.status, status_para: 'Concluído', texto: 'Concluiu pelo aviso do celular', fotos: [] });
        if (e1) throw e1;
        const { error: e2 } = await sb.from('acoes').update({ status: 'Concluído', atualizado_em: new Date().toISOString(), atualizado_por: pe.nome }).eq('id', a.id);
        if (e2) throw e2;
        await avisaConcluida(a, i.equipe_id, pe.nome);
        return resp({ ok: true, acao: a.acao });
      }
      // Botão "Em andamento": muda o status e registra no histórico; o prazo continua o mesmo
      if (b.acao === 'push_andamento') {
        if (a.status === 'Concluído' || a.status === 'Em andamento') return resp({ ok: true, acao: a.acao, nada: a.status, atrasada: !!a.prazo_data && a.prazo_data <= hojeBR() });
        const { error: e1 } = await sb.from('acao_evolucao').insert({ acao_id: a.id, autor: pe.nome, status_de: a.status, status_para: 'Em andamento', texto: 'Começou, marcado pelo aviso do celular', fotos: [] });
        if (e1) throw e1;
        const { error: e2 } = await sb.from('acoes').update({ status: 'Em andamento', atualizado_em: new Date().toISOString(), atualizado_por: pe.nome }).eq('id', a.id);
        if (e2) throw e2;
        return resp({ ok: true, acao: a.acao, atrasada: !!a.prazo_data && a.prazo_data <= hojeBR() });
      }
      const hj = hojeBR(), pd = somaDias(hj, 1);
      if (a.status === 'Concluído' || !a.prazo_data || a.prazo_data > hj) return resp({ ok: true, acao: a.acao, nada: true });
      const dmA = (d: string) => d.slice(8, 10) + '/' + d.slice(5, 7);
      const t = String(a.prazo || '').trim();
      const pz = t && t !== 'A definir' && !/^\d{1,2}\/\d{1,2}$/.test(t) && t !== dmA(a.prazo_data) ? t : dmA(pd);
      const { error } = await sb.from('acoes').update({ prazo_data: pd, prazo: pz, atualizado_em: new Date().toISOString(), atualizado_por: pe.nome }).eq('id', a.id);
      if (error) throw error;
      await registraPrazo(a, pd, pz, pe.nome);
      return resp({ ok: true, acao: a.acao });
    }
    if (!cod) return resp({ erro: 'Código inválido' });
    let { data: eu } = await euP;
    if (!eu) { await sb.from('login_falhas').insert({ ip, funcao: 'bzd-acoes' }); return resp({ erro: 'Código inválido' }); }
    // "Ver como": só o admin, só para olhar
    if (b.como != null && b.como !== '') {
      if (eu.papel !== 'admin') return resp({ erro: 'Só o admin usa o modo ver como.' });
      const { data: alvo } = await sb.from('equipe').select('id,nome,papel,perfil,ativo,perm').eq('id', Number(b.como)).eq('ativo', true).maybeSingle();
      if (!alvo) return resp({ erro: 'Essa pessoa não está mais ativa na equipe.' });
      if (!['acoes_listar', 'acoes_buscar', 'push_chave'].includes(String(b.acao))) return resp({ erro: 'Você está vendo o app como ' + alvo.nome + '. Neste modo nada é salvo. Saia do modo para mexer.' });
      eu = alvo;
    }
    eu._p = await permDe(eu);
    const me = { id: eu.id, nome: eu.nome, papel: eu.papel, perfil: eu.perfil || '', editaTudo: isAdmin(eu), veTudo: isAdmin(eu) || (eu._p.acoes || 0) >= 2, nivel: eu._p.acoes || 0 };

    // Aviso das atrasadas às 9h: cada pessoa liga ou desliga no próprio celular
    if (b.acao === 'push_chave') return resp({ chave: (await vapid()).pub });
    if (b.acao === 'push_inscrever') {
      const ep = String(b.endpoint || '');
      if (!endpointOk(ep)) return resp({ erro: 'Este navegador não aceita o aviso' });
      const { data: i, error } = await sb.from('push_inscricoes').upsert({ equipe_id: eu.id, endpoint: ep }, { onConflict: 'endpoint' }).select('id,endpoint').single();
      if (error) throw error;
      // Confirmação na hora, para a pessoa ver que chegou
      const st = await guardaEEnvia(i, { titulo: 'Aviso das atrasadas ligado', texto: 'Todo dia às 9h, se alguma ação sua atrasar ou vencer no dia, o aviso chega aqui.', url: 'acoes.html' });
      return resp({ ok: true, teste: st });
    }
    if (b.acao === 'push_cancelar') {
      await sb.from('push_inscricoes').delete().eq('endpoint', String(b.endpoint || '')).eq('equipe_id', eu.id);
      return resp({ ok: true });
    }

    // Busca geral: só as ações que a pessoa já vê na lista
    if (b.acao === 'acoes_buscar') {
      const nz = (t: any) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      const q = nz(b.q).replace(/\s+/g, ' ').trim().slice(0, 60);
      if (q.length < 2) return resp({ acoes: [] });
      const tk = q.split(' ').filter(Boolean);
      const { data, error } = await sb.from('acoes').select('id,codigo,acao,responsavel,responsavel_id,prazo,prazo_data,status,tema,setor').order('ordem');
      if (error) throw error;
      const l = (data || []).filter((a) => (podeVer(eu, a.setor) || a.responsavel_id === eu.id) && tk.every((t) => nz([a.acao, a.responsavel, a.tema, a.setor, a.codigo, '#' + (a.codigo || ''), String(a.codigo || '').replace('-', '')].join(' ')).includes(t)));
      l.sort((a: any, c: any) => (a.status === 'Concluído' ? 1 : 0) - (c.status === 'Concluído' ? 1 : 0));
      return resp({ acoes: l.slice(0, 8) });
    }

    if (b.acao === 'acoes_listar') {
      const { data, error } = await sb.from('acoes').select('id,ordem,codigo,acao,responsavel,responsavel_id,prazo,prazo_data,status,tema,setor,atualizado_em,atualizado_por,fotos').order('ordem');
      if (error) throw error;
      const acoes = (data || []).filter((a) => podeVer(eu, a.setor) || a.responsavel_id === eu.id);
      const ids = acoes.map((a) => a.id);
      // tudo de uma vez (antes era um pedido depois do outro)
      const [{ data: ev }, { data: pessoas }, { data: msgs }] = await Promise.all([
        ids.length ? sb.from('acao_evolucao').select('id,acao_id,criado_em,autor,status_de,status_para,texto,fotos').in('acao_id', ids).order('criado_em', { ascending: false }) : Promise.resolve({ data: [] }),
        sb.from('equipe').select('id,nome,perfil').eq('ativo', true).not('perfil', 'is', null).order('nome'),
        ids.length ? sb.from('acao_mensagens').select('id,acao_id,autor_id,autor,texto,mencoes,criado_em').in('acao_id', ids).order('criado_em') : Promise.resolve({ data: [] }),
      ] as any[]);
      const paths = [...new Set([...acoes.flatMap((a: any) => a.fotos || []), ...(ev || []).flatMap((e: any) => e.fotos || [])])];
      const fotosUrl = paths.length ? await assinar(paths) : {};
      return resp({ eu: me, acoes, evolucoes: ev || [], mensagens: msgs || [], pessoas: pessoas || [], respSetor: RESP_SETOR, fotosUrl });
    }

    // Conversa na ação: quem vê a ação escreve; quem for marcado com @ (e também vê a ação) recebe aviso do app
    if (b.acao === 'acao_conversar' || b.acao === 'mensagem_apagar') {
      if (b.acao === 'mensagem_apagar') {
        const { data: m } = await sb.from('acao_mensagens').select('*').eq('id', Number(b.id)).maybeSingle();
        if (!m) return resp({ erro: 'Mensagem não encontrada' });
        if (m.autor_id !== eu.id && !isAdmin(eu)) return resp({ erro: 'Só quem escreveu (ou o admin) apaga a mensagem' });
        const { data: ax } = await sb.from('acoes').select('acao').eq('id', m.acao_id).maybeSingle();
        await sb.from('lixeira').insert({ tipo: 'mensagem', rotulo: ('Mensagem em “' + ((ax && ax.acao) || 'ação') + '”: ' + String(m.texto || '')).slice(0, 200), dados: m, apagado_por: eu.nome });
        const { error } = await sb.from('acao_mensagens').delete().eq('id', m.id);
        if (error) throw error;
        return resp({ ok: true });
      }
      const { data: a } = await sb.from('acoes').select('id,acao,setor,responsavel_id').eq('id', Number(b.id)).maybeSingle();
      if (!a || !(podeVer(eu, a.setor) || a.responsavel_id === eu.id)) return resp({ erro: 'Ação não encontrada' });
      const texto = String(b.texto || '').trim().slice(0, 2000);
      if (!texto) return resp({ erro: 'Escreva a mensagem' });
      const pedidos = [...new Set((Array.isArray(b.mencoes) ? b.mencoes : []).map(Number).filter((x: number) => x && x !== eu.id))];
      let ok: any[] = [], fora: string[] = [];
      if (pedidos.length) {
        const { data: gente } = await sb.from('equipe').select('id,nome,papel,perfil,perm,ativo').in('id', pedidos).eq('ativo', true);
        for (const g of (gente || []) as any[]) { g._p = await permDe(g); if (podeVer(g, a.setor) || a.responsavel_id === g.id) ok.push(g); else fora.push(String(g.nome).split(' (')[0]); }
      }
      const autor = String(eu.nome || '').split(' (')[0];
      const { data: m, error } = await sb.from('acao_mensagens').insert({ acao_id: a.id, autor_id: eu.id, autor, texto, mencoes: ok.map((g) => g.id) }).select('id,acao_id,autor_id,autor,texto,mencoes,criado_em').single();
      if (error) throw error;
      let semCel: string[] = [];
      if (ok.length) {
        const { data: ins } = await sb.from('push_inscricoes').select('id,equipe_id,endpoint').in('equipe_id', ok.map((g) => g.id));
        const nm = String(a.acao || 'Ação'), tx = texto.length > 90 ? texto.slice(0, 88) + '…' : texto;
        const aviso = { titulo: `${autor} marcou você`, texto: `${nm.length > 40 ? nm.slice(0, 38) + '…' : nm}: ${tx}`, url: 'acoes.html#conversa-' + a.id, tipo: 'conversa' };
        await Promise.all((ins || []).map((i: any) => guardaEEnvia(i, aviso, 'aviso_conversa').catch(() => {})));
        const com = new Set((ins || []).map((i: any) => i.equipe_id));
        semCel = ok.filter((g) => !com.has(g.id)).map((g) => String(g.nome).split(' (')[0]);
      }
      return resp({ ok: true, mensagem: m, naoVe: fora, semAviso: semCel });
    }

    if (b.acao === 'foto_upload_url') {
      // admin anexa em qualquer ação; o responsável anexa na evolução da própria ação
      let pasta = 'nova';
      if (b.id) {
        const { data: a } = await sb.from('acoes').select('id,responsavel_id').eq('id', b.id).maybeSingle();
        if (!a) return resp({ erro: 'Ação não encontrada' });
        if (!isAdmin(eu) && a.responsavel_id !== eu.id) return resp({ erro: 'Só a pessoa responsável (ou o admin) anexa fotos nesta ação' });
        pasta = String(a.id);
      } else if (!isAdmin(eu)) return resp({ erro: 'Só o admin cria ações' });
      const ext = ({ 'image/png': 'png', 'image/webp': 'webp' } as Record<string, string>)[String(b.tipo || '')] || 'jpg';
      const path = 'a/' + pasta + '/' + Date.now() + '-' + Math.random().toString(36).slice(2, 8).padEnd(4, '0') + '.' + ext;
      const { data, error } = await sb.storage.from('acoes').createSignedUploadUrl(path);
      if (error) throw error;
      return resp({ path, signedUrl: data.signedUrl });
    }

    if (b.acao === 'evo_editar') return resp({ erro: 'O histórico de evolução não pode ser editado' });
    if (b.acao === 'acao_evoluir') {
      const texto = String(b.texto || '').trim();
      if (!texto) return resp({ erro: 'Escreva o que foi feito' });
      const { data: a } = await sb.from('acoes').select('*').eq('id', b.id).maybeSingle();
      if (!a || !(podeVer(eu, a.setor) || a.responsavel_id === eu.id)) return resp({ erro: 'Sem acesso a esta ação' });
      if (!isAdmin(eu) && a.responsavel_id !== eu.id) return resp({ erro: 'Só o responsável pela ação (ou o admin) registra a evolução' });
      const novo = ['A fazer', 'Em andamento', 'Concluído'].includes(b.status) ? b.status : a.status;
      const fotos = limpaFotos(b.fotos);
      const { error: e1 } = await sb.from('acao_evolucao').insert({ acao_id: a.id, autor: eu.nome, status_de: a.status, status_para: novo, texto, fotos });
      if (e1) throw e1;
      const { error: e2 } = await sb.from('acoes').update({ status: novo, atualizado_em: new Date().toISOString(), atualizado_por: eu.nome }).eq('id', a.id);
      if (e2) throw e2;
      if (novo === 'Concluído' && a.status !== 'Concluído') await avisaConcluida(a, eu.id, eu.nome);
      return resp({ ok: true });
    }

    // Status num toque na lista: grava no histórico como uma evolução curta
    if (b.acao === 'acao_status') {
      const novo = String(b.status || '');
      if (!['A fazer', 'Em andamento', 'Concluído'].includes(novo)) return resp({ erro: 'Status inválido' });
      const { data: a } = await sb.from('acoes').select('id,acao,setor,status,responsavel_id,prazo_data').eq('id', b.id).maybeSingle();
      if (!a || !(podeVer(eu, a.setor) || a.responsavel_id === eu.id)) return resp({ erro: 'Sem acesso a esta ação' });
      if (!isAdmin(eu) && a.responsavel_id !== eu.id) return resp({ erro: 'Só o responsável pela ação (ou o admin) muda o status' });
      if (a.status === novo) return resp({ ok: true });
      const texto = b.desfazer ? 'Desfez a troca de status' : 'Mudou o status para ' + novo;
      const { error: e1 } = await sb.from('acao_evolucao').insert({ acao_id: a.id, autor: eu.nome, status_de: a.status, status_para: novo, texto, fotos: [] });
      if (e1) throw e1;
      const { error: e2 } = await sb.from('acoes').update({ status: novo, atualizado_em: new Date().toISOString(), atualizado_por: eu.nome }).eq('id', a.id);
      if (e2) throw e2;
      if (novo === 'Concluído' && !b.desfazer) await avisaConcluida(a, eu.id, eu.nome);
      return resp({ ok: true });
    }

    // Prazo rápido no cartão (hoje, amanhã, sexta, outra data ou sem data): admin ou o responsável pela própria ação.
    // Toda troca de prazo fica no histórico da ação, com quem mudou e quando.
    if (b.acao === 'acao_prazo') {
      const { data: a } = await sb.from('acoes').select('id,setor,status,prazo,prazo_data,responsavel_id').eq('id', b.id).maybeSingle();
      if (!a || !(podeVer(eu, a.setor) || a.responsavel_id === eu.id)) return resp({ erro: 'Sem acesso a esta ação' });
      if (!isAdmin(eu) && a.responsavel_id !== eu.id) return resp({ erro: 'Só o responsável pela ação (ou o admin) muda o prazo' });
      const pd = /^\d{4}-\d{2}-\d{2}$/.test(String(b.prazo_data || '')) ? String(b.prazo_data) : null;
      const pz = String(b.prazo || '').trim().slice(0, 120) || 'A definir';
      if ((a.prazo_data || null) === pd && (a.prazo || 'A definir') === pz) return resp({ ok: true });
      const { error } = await sb.from('acoes').update({ prazo_data: pd, prazo: pz, atualizado_em: new Date().toISOString(), atualizado_por: eu.nome }).eq('id', a.id);
      if (error) throw error;
      await registraPrazo(a, pd, pz, eu.nome, !!b.desfazer);
      return resp({ ok: true });
    }

    if (b.acao === 'acao_salvar') {
      if (!isAdmin(eu)) return resp({ erro: 'Por enquanto só o admin cria e edita ações' });
      const d = b.dados || {};
      if (!d.acao) return resp({ erro: 'Escreva a ação' });
      const r = await responsavelPara(d.setor || '', d.responsavel_id);
      const pd = /^\d{4}-\d{2}-\d{2}$/.test(String(d.prazo_data || '')) ? String(d.prazo_data) : null;
      const campos: any = { acao: d.acao, prazo: d.prazo || 'A definir', tema: d.tema || '', setor: d.setor || '', ...r, atualizado_em: new Date().toISOString(), atualizado_por: eu.nome };
      if ('prazo_data' in d) campos.prazo_data = pd; // app antigo em cache não apaga a data
      if (Array.isArray(d.fotos)) campos.fotos = limpaFotos(d.fotos);
      if (b.id) {
        const { data: ant } = await sb.from('acoes').select('id,fotos,status,prazo,prazo_data,responsavel,responsavel_id,setor').eq('id', b.id).maybeSingle();
        // trocou o responsável e não mexeu no setor: a ação vai para o setor do novo dono
        let foiPara = '';
        if (ant && campos.responsavel_id && campos.responsavel_id !== ant.responsavel_id && campos.setor === ant.setor) {
          const { data: dono } = await sb.from('equipe').select('perfil').eq('id', campos.responsavel_id).maybeSingle();
          const s = dono ? SETOR_DO_PERFIL[dono.perfil || ''] : '';
          if (s && s !== campos.setor && campos.setor !== 'Capas') { campos.setor = s; foiPara = s; }
        }
        const { error } = await sb.from('acoes').update(campos).eq('id', b.id);
        if (error) throw error;
        if (ant) await registraPrazo(ant, 'prazo_data' in campos ? campos.prazo_data : (ant.prazo_data || null), campos.prazo, eu.nome);
        if (ant) await registraResp(ant, campos.responsavel, eu.nome);
        if (ant && foiPara) await sb.from('acao_evolucao').insert({ acao_id: ant.id, autor: eu.nome, status_de: ant.status, status_para: ant.status, texto: 'Passou de ' + (ant.setor || 'sem setor') + ' para ' + foiPara + ', o setor de ' + campos.responsavel, fotos: [] });
        if (ant && !foiPara && ant.setor && campos.setor !== ant.setor) await sb.from('acao_evolucao').insert({ acao_id: ant.id, autor: eu.nome, status_de: ant.status, status_para: ant.status, texto: 'Mudou o setor de ' + ant.setor + ' para ' + campos.setor, fotos: [] });
        if (ant && campos.fotos) { const fora = (ant.fotos || []).filter((f: string) => !campos.fotos.includes(f)); if (fora.length) await sb.storage.from('acoes').remove(fora); }
        return resp({ ok: true });
      }
      const { data: mx } = await sb.from('acoes').select('ordem').order('ordem', { ascending: false }).limit(1);
      const ordem = ((mx && mx[0] && mx[0].ordem) || 0) + 1;
      const { error } = await sb.from('acoes').insert({ ...campos, ordem, status: 'A fazer' });
      if (error) throw error;
      return resp({ ok: true });
    }

    if (b.acao === 'acao_excluir') {
      if (!isAdmin(eu)) return resp({ erro: 'Só o admin exclui ações' });
      const { data: a } = await sb.from('acoes').select('*').eq('id', b.id).maybeSingle();
      if (!a) return resp({ erro: 'Ação não encontrada' });
      const { data: evf } = await sb.from('acao_evolucao').select('*').eq('acao_id', b.id);
      const { data: msg } = await sb.from('acao_mensagens').select('*').eq('acao_id', b.id);
      // Lixeira: guarda a ação, a evolução, as conversas e as fotos por 30 dias (as fotos voltam para o mesmo lugar)
      const fotos = [...(a.fotos || []), ...(evf || []).flatMap((e: any) => e.fotos || [])].filter((f: any) => typeof f === 'string' && f);
      const arqs: any[] = [];
      for (const f of fotos) { const em = 'lixeira/' + Date.now() + '-' + f; const { error: me } = await sb.storage.from('acoes').move(f, em); arqs.push({ b: 'acoes', de: f, em: me ? null : em }); }
      await sb.from('lixeira').insert({ tipo: 'acao', rotulo: String(a.acao || 'Ação').slice(0, 200), dados: { acao: a, evolucoes: evf || [], mensagens: msg || [] }, arquivos: arqs, apagado_por: eu.nome });
      const { error } = await sb.from('acoes').delete().eq('id', b.id);
      if (error) throw error;
      return resp({ ok: true });
    }

    return resp({ erro: 'Ação desconhecida' });
  } catch (e) {
    const msg = String((e as any)?.message || e);
    try { await sb.from('erros').insert({ funcao: 'bzd-acoes', acao: _ACAO, msg: msg.slice(0, 2000) }); } catch (_) { /* sem log */ }
    return resp({ erro: msg }, 500);
  }
});
