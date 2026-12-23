// Servidor do app BZD: gravar e criar show num caminho só, histórico, dados da casa e formulário técnico.
// Parte da função bzd (etapa 7: servidor por área). O index.ts confere quem chamou e passa para cá.
import { EQUIP, EQ_FORM } from "../_shared/catalogo.ts";
import { eqLinhas, eqNormalizar, eqPorNome } from "../_shared/equip.ts";
import { CAMPOS_SHOW, igual as igualCampo, mesclar, soCampos } from "../_shared/gravar.ts";
import { assinar, db } from "./base.ts";
import { CASA_GENERICA, casaKey, casaPalpite, enderecoCompleto } from "../_shared/casa.ts";
import { HOR_CHAVES, horLimpo, horNormalizar } from "../_shared/horarios.ts";

// link do contratante: versão 0 é o link antigo; cada "cancelar" faz o próximo envio usar outra versão
export async function tokForm(id: string, v: number) { return await assinar(v ? id + ":" + v : id); }

// o que ainda falta da parte do contratante (sem expor nada interno: só itens combinados com ele)
export function faltaForm(s: any) {
  const falta: { k: string; n: string }[] = [], ok: string[] = [];
  if (s.inicio) ok.push("Horário do show: " + s.inicio + (s.fim ? " às " + s.fim : "")); else falta.push({ k: "inicio", n: "Horário do show" });
  const pas = horLimpo(s.horarios).passagem;
  if (pas || /passagem/i.test(String(s.info || ""))) ok.push("Passagem de som" + (pas ? ": " + pas : "")); else falta.push({ k: "passagem_ini", n: "Horário da passagem de som" });
  if (enderecoCompleto(s)) ok.push("Endereço"); else falta.push({ k: "endereco", n: "Endereço completo" });
  const tec = ((s.contatos_evento || {}).tecnico); if ((Array.isArray(tec) ? tec.length : tec)) ok.push("Contato do técnico da casa"); else falta.push({ k: "ct_nome", n: "Contato do técnico da casa" });
  const eq = eqPorNome(s.equip);
  for (const [n, k] of EQ_FORM) {
    const v = eq[n];
    if (!v) falta.push({ k, n });
    else ok.push(v === "SIM" ? n + " (a casa tem)" : v === "NÃO" ? n + " (a casa não tem)" : n + ": " + v);
  }
  return { falta, ok };
}

export const FORM_AUTOR = "Formulário técnico";

// nome antigo continua valendo para achar respostas de antes (locadora, técnico ou produção também respondem)
export const FORM_AUTORES = [FORM_AUTOR, "Formulário do contratante"];

export function textoForm(r: any) {
  const S = (k: string, n = 300) => String((r || {})[k] ?? "").replace(/\s+/g, " ").trim().slice(0, n);
  const SN = (k: string) => { const v = S(k).toLowerCase(); return v === "sim" ? "sim" : v === "nao" ? "nao" : ""; };
  const L: string[] = [];
  L.push("📋 " + FORM_AUTOR);
  const ini = S("inicio", 10), fim = S("fim", 10);
  if (ini && fim) L.push(`Show das ${ini} às ${fim}`); else if (ini) L.push(`Show às ${ini}`); else if (fim) L.push(`Término do show às ${fim}`);
  const pi = S("passagem_ini", 10) || S("passagem", 10), pf = S("passagem_fim", 10);
  if (pi && pf) L.push(`Passagem de som: ${pi} às ${pf}`); else if (pi) L.push("Passagem de som: " + pi); else if (pf) L.push("Passagem de som termina às " + pf);
  if (S("endereco")) L.push("Endereço: " + S("endereco"));
  const ct = [S("ct_nome", 80), S("ct_tel", 30)].filter(Boolean).join(" · ");
  if (ct) L.push("Contato técnico da casa: " + ct);
  const C: string[] = [];
  if (S("palco")) C.push("Palco: " + S("palco"));
  if (S("pa")) C.push("PA: " + S("pa"));
  for (const e of EQUIP) if (e.mesa && e.campo && S(e.campo)) C.push(e.nome + ": " + S(e.campo)); // vira equipamento ao gravar (eqNormalizar)
  const item = (k: string, nome: string, extra?: string) => { const v = SN(k); if (v === "sim") C.push(nome + (extra && S(extra) ? ": " + S(extra) : "") + " (sim)"); else if (v === "nao") C.push("sem " + nome.toLowerCase()); };
  for (const e of EQUIP) {
    if (!e.form) continue;
    item(e.chave, e.texto || e.nome, e.form[1]);
  }
  if (C.length) { L.push("— O que a casa tem —"); L.push(...C); }
  if (S("obs", 1500)) L.push("Observações: " + S("obs", 1500));
  return L.join("\n");
}

// Contatos do evento: { funcao: [id, id, ...] }. Aceita o formato antigo (um id solto por função).
export const CEV_PAP = ["locadora", "tecnico", "produtor", "prod_camarim", "mot_banda", "mot_artistas", "mot_tecnica", "mot_equip"];

export function cevNorm(ce: any): Record<string, any[]> {
  const o: Record<string, any[]> = {};
  for (const k of CEV_PAP) {
    const v = (ce || {})[k];
    const l = (Array.isArray(v) ? v : [v]).filter((x) => x !== undefined && x !== null && x !== "").map((x) => Number(x) || String(x));
    const u = [...new Map(l.map((x) => [String(x), x])).values()];
    if (u.length) o[k] = u;
  }
  return o;
}

// Soma, tira ou troca UM contato numa função do evento, lendo o que está salvo (não apaga o que outra pessoa pôs).
export async function cevMudar(id: string, k: string, add: unknown, rem: unknown, quem: string): Promise<any> {
  if (!CEV_PAP.includes(k)) return { erro: "Função inválida", status: 400 };
  const { data: atual, error: e0 } = await db.from("shows").select("contatos_evento").eq("id", id).maybeSingle();
  if (e0) throw e0;
  if (!atual) return { erro: "Show não encontrado", status: 404 };
  const c = cevNorm(atual.contatos_evento);
  const tem = (v: any) => v !== undefined && v !== null && v !== "";
  const a = tem(add) ? (Number(add) || String(add)) : null;
  const r = tem(rem) ? String(rem) : null;
  let l: any[] = [...(c[k] || [])];
  const i = r === null ? -1 : l.findIndex((x) => String(x) === r);
  if (i >= 0 && a !== null) l[i] = a; // trocar um contato por outro, no mesmo lugar
  else if (i >= 0) l.splice(i, 1); // tirar do evento
  else if (a !== null) l.push(a); // somar à função
  l = [...new Map(l.map((x) => [String(x), x])).values()];
  if (l.length) c[k] = l; else delete c[k];
  const { error } = await db.from("shows").update({ contatos_evento: c, atualizado_por: quem, atualizado_em: new Date().toISOString() }).eq("id", id);
  if (error) throw error;
  return { ok: true, contatos_evento: c };
}

// Alertas de exceção do show: {add:{nivel,texto,quem}} | {upd:{id,nivel,texto,quem}} | {rem:idAlerta}. Lê o que está salvo antes de mudar.
export async function alertasMudar(id: string, op: any, quem: string): Promise<any> {
  const { data: atual, error: e0 } = await db.from("shows").select("alertas").eq("id", id).maybeSingle();
  if (e0) throw e0;
  if (!atual) return { erro: "Show não encontrado", status: 404 };
  let l: any[] = Array.isArray(atual.alertas) ? [...atual.alertas] : [];
  const limpa = (a: any) => {
    const texto = String(a?.texto || "").trim().slice(0, 500);
    if (!texto) return null;
    const q = [...new Set((Array.isArray(a?.quem) ? a.quem : []).map((x: any) => String(x || "").trim().slice(0, 60)).filter(Boolean))].slice(0, 20);
    return { nivel: a?.nivel === "critico" ? "critico" : "aviso", texto, quem: q };
  };
  if (op.add) {
    const a = limpa(op.add);
    if (!a) return { erro: "Escreva o que vai ser diferente", status: 400 };
    l.push({ id: "a" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), ...a, por: quem, em: new Date().toISOString() });
  } else if (op.upd) {
    const a = limpa(op.upd);
    if (!a) return { erro: "Escreva o que vai ser diferente", status: 400 };
    const i = l.findIndex((x) => x && x.id === op.upd.id);
    if (i < 0) return { erro: "Esse alerta não existe mais. Abra o show de novo.", status: 404 };
    l[i] = { ...l[i], ...a, por: quem, em: new Date().toISOString() };
  } else if (op.rem) {
    l = l.filter((x) => x && x.id !== String(op.rem));
  } else return { erro: "Nada para mudar", status: 400 };
  const { error } = await db.from("shows").update({ alertas: l, atualizado_por: quem, atualizado_em: new Date().toISOString() }).eq("id", id);
  if (error) throw error;
  return { ok: true, alertas: l };
}

// Ficha técnica fixa da casa (casa_fichas): grava os campos que vierem.
export const FICHA_CAMPOS = ["pa", "mesa", "monitores", "energia", "outros"] as const;
export async function fichaSalvar(chave: string, nome: unknown, ficha: any, fonte: unknown, quem: string): Promise<any> {
  chave = chave.trim();
  if (!/^[a-z0-9 ]{2,120}$/.test(chave)) return { erro: "Casa inválida." };
  const f = ficha || {};
  const campo = (k: string) => String(f[k] || "").replace(/\r/g, "").trim().slice(0, 800);
  const row: any = { chave, nome: String(nome || "").trim().slice(0, 120), fonte: String(fonte || "").trim().slice(0, 120), atualizado_por: quem, atualizado_em: new Date().toISOString() };
  for (const k of FICHA_CAMPOS) row[k] = campo(k);
  const { data, error } = await db.from("casa_fichas").upsert(row).select("*").single();
  if (error) throw error;
  return { ok: true, ficha: data };
}

// Casa de show (shows.casa, separada do nome do evento): regras em _shared/casa.ts
export { CASA_GENERICA, casaKey, casaNome, casaPalpite, cidadeDe } from "../_shared/casa.ts";

export const CEV_CASA = ["locadora", "tecnico", "produtor", "prod_camarim"];

 // motoristas mudam a cada viagem: não copia
// Show novo numa casa onde já tocamos: traz SÓ o que foi registrado no show anterior da MESMA casa
// (endereço, contatos da casa e observações técnicas). Nada de horário, status ou equipamento marcado (a ficha da casa já aparece sozinha).
export async function daCasa(db: any, s: any) {
  try {
    const k = casaKey(s);
    if (k.length < 4 || CASA_GENERICA.test(k)) return null;
    const { data: cands } = await db.from("shows").select("id,data,titulo,casa,local,info,contatos_evento,status").neq("id", s.id).neq("status", "EXCLUIDO").order("data", { ascending: false }).limit(2000);
    const mesmos = (cands || []).filter((x: any) => casaKey(x) === k && !/^(ENSAIO|LEMBRETES)$/i.test(x.status || ""));
    const ant = mesmos.find((x: any) => x.data <= s.data) || null;
    if (!ant) return null;
    const { data: novo } = await db.from("shows").select("local,info,contatos_evento").eq("id", s.id).maybeSingle();
    if (!novo) return null;
    const up: any = {}, trouxe: string[] = [];
    const locVazio = (l: string, t: string) => !String(l || "").trim() || /indefinid|a definir/i.test(l) || String(l).trim().toLowerCase() === String(t || "").trim().toLowerCase();
    if (locVazio(novo.local, s.titulo) && !locVazio(ant.local, ant.titulo)) { up.local = ant.local; trouxe.push("endereço"); }
    const cAnt = cevNorm(ant.contatos_evento), cNovo = cevNorm(novo.contatos_evento);
    const cev: Record<string, any[]> = { ...cNovo };
    let nc = 0;
    for (const f of CEV_CASA) if (!cNovo[f] && cAnt[f]) { cev[f] = cAnt[f]; nc += cAnt[f].length; }
    if (nc) { up.contatos_evento = cev; trouxe.push(nc === 1 ? "1 contato da casa" : nc + " contatos da casa"); }
    // observações do show anterior: tira horários e linhas de controle (equipamento fica em shows.equip, não no texto)
    const HOR = /(chegad|montag|desmont|passagem|soundcheck|sound check|\balô\b|hor[áa]rio|show às|show as|in[íi]cio|t[ée]rmino|abertura|^data\s*:|^status\s*:|^cidade\s*:|^local\s*:)/i;
    const notas = String(ant.info || "").split("\n").map((l: string) => l.trim()).filter((l: string) => {
      if (!l || /^—\s*Do último show aqui/i.test(l)) return false;
      if (/motorista|hotel|hospedagem|voo|passagem a[ée]rea/i.test(l)) return false; // logística muda a cada show
      if (HOR.test(l) || /\b\d{1,2}\s*(h|:)\s*\d{0,2}\b/.test(l) && /(antes|at[ée]|a partir|às|as)\b/i.test(l)) return false;
      return true;
    });
    const unicas = notas.filter((l: string, i: number) => notas.indexOf(l) === i).slice(0, 40);
    const info = String(novo.info || "");
    if (unicas.length && !info.includes(unicas[0])) {
      const dt = ant.data.split("-").reverse().join("/");
      up.info = (info.trim() ? info.trim() + "\n\n" : "") + "— Do último show aqui (" + dt + ") —\n" + unicas.join("\n");
      trouxe.push("observações técnicas");
    }
    if (!trouxe.length) return { de: ant.data, titulo: ant.titulo, trouxe };
    const r = await gravarShow(s.id, up, "BZD", { campos: [...CAMPOS_SHOW, "contatos_evento"], hist: [{ campo: "da_casa", para: (trouxe.join(", ") + " (show de " + ant.data.split("-").reverse().join("/") + ")").slice(0, 200) }] });
    if (r.erro) throw new Error(r.erro);
    return { de: ant.data, titulo: ant.titulo, trouxe };
  } catch (e) { console.error("daCasa", (e as Error).message); return null; }
}

// ---------- Histórico do show ("quem mudou o quê") ----------
export const HCAMPOS = ["data", "inicio", "fim", "titulo", "local", "status", "hotel", "transporte", "info", "equip", "horarios"];

const horLinhas = (h: unknown) => { const l = horLimpo(h); return HOR_CHAVES.filter((k) => l[k]).map((k) => k + " " + l[k]).join("\n"); };

export function hLinhas(t: any) { return String(t || "").split("\n").map((l) => l.trim()).filter(Boolean); }

export function hDiff(velho: any, novo: any) {
  const r: { campo: string; de: string; para: string }[] = [];
  for (const c of HCAMPOS) {
    if (!(c in novo)) continue;
    const a = c === "equip" ? eqLinhas(velho?.equip).join("\n") : c === "horarios" ? horLinhas(velho?.horarios) : String(velho?.[c] ?? "").trim();
    const n = c === "equip" ? eqLinhas(novo.equip).join("\n") : c === "horarios" ? horLinhas(novo.horarios) : String(novo[c] ?? "").trim();
    if (a === n) continue;
    if (c === "info" || c === "equip" || c === "horarios") {
      const A = hLinhas(a), N = hLinhas(n), sa = new Set(A), sn = new Set(N);
      const tir = A.filter((l) => !sn.has(l)), pos = N.filter((l) => !sa.has(l));
      if (!tir.length && !pos.length) continue;
      r.push({ campo: c, de: tir.slice(0, 4).map((l) => l.slice(0, 140)).join("\n"), para: pos.slice(0, 4).map((l) => l.slice(0, 140)).join("\n") });
    } else r.push({ campo: c, de: a.slice(0, 200), para: n.slice(0, 200) });
  }
  return r;
}

export async function hGravar(show_id: string, quem: string, linhas: { campo: string; de?: string; para?: string }[]) {
  if (!show_id || !linhas.length) return;
  try { await db.from("show_hist").insert(linhas.map((l) => ({ show_id, quem, campo: l.campo, de: l.de ?? null, para: l.para ?? null }))); } catch (_) { /* histórico nunca derruba a gravação */ }
}

// ---------- Um caminho só para gravar no show ----------
// Toda gravação em shows passa por aqui (telas, Lançar, mural, limpeza da IA, show anterior da casa, agenda Google).
// Grava só o que mudou, junta com o que outra pessoa gravou no meio tempo, normaliza equipamentos e guarda o histórico.
// Exceções de propósito: status EXCLUIDO/restaurar (lixeira), vínculo cal_id e "importar" (restaura uma cópia inteira).
export type GravarOpts = { antes?: Record<string, unknown> | null; podeStatus?: boolean; campos?: readonly string[]; extra?: Record<string, unknown>; doCalendario?: boolean; hist?: { campo: string; de?: string; para?: string }[] };

export async function gravarShow(id: string, mudou: any, quem: string, o: GravarOpts = {}): Promise<any> {
  const { data: atual } = await db.from("shows").select("*").eq("id", id).maybeSingle();
  if (!atual) return { erro: "Show não encontrado" };
  const m = soCampos(mudou, o.campos || CAMPOS_SHOW);
  if (!o.podeStatus) delete m.status;
  const { mud, conflito } = mesclar(atual, m, o.antes);
  if (conflito.length) return { conflito, show: atual };
  if ("info" in mud || "equip" in mud) {
    // linhas "Multicabo: SIM" que ainda cheguem no texto vão para o campo próprio
    const n = eqNormalizar({ info: "info" in mud ? mud.info : atual.info, ...("equip" in mud ? { equip: mud.equip } : {}) }, atual);
    if (n.info !== atual.info) mud.info = n.info; else delete mud.info;
    if (n.equip !== undefined && eqLinhas(n.equip).join() !== eqLinhas(atual.equip).join()) mud.equip = n.equip; else delete mud.equip;
  }
  // horários: formato único e linhas de horário do texto viram campo (_shared/horarios.ts)
  if (["inicio", "fim", "info", "horarios"].some((k) => k in mud)) {
    const h = horNormalizar({ ...atual, ...mud });
    for (const [k, v] of Object.entries(h)) if (!igualCampo(k, atual[k], v)) mud[k] = v; else delete mud[k];
  }
  const hist = [...hDiff(atual, mud), ...(o.hist || [])];
  if (!Object.keys(mud).length && !Object.keys(o.extra || {}).length) { if (o.hist?.length) await hGravar(id, quem, o.hist); return { ok: true, nada: true, show: atual }; }
  const up: any = { ...mud, ...(o.extra || {}), atualizado_em: new Date().toISOString(), atualizado_por: quem };
  if (!o.doCalendario && Object.keys(mud).length) up.cal_pendente = true;
  // horário mudado por alguém no app vale mais que o da Mídia Sonora (regra do Artur, 23/12/2026)
  if (!o.doCalendario && ("inicio" in mud || "fim" in mud) && !atual.horario_manual) up.horario_manual = true;
  const { error } = await db.from("shows").update(up).eq("id", id);
  if (error) throw error;
  await hGravar(id, quem, hist);
  return { ok: true, mudou: Object.keys(mud), show: { ...atual, ...up } };
}

/** show novo: só os campos permitidos; se o id já existe, não grava por cima */
export async function criarShow(s: any, quem: string, o: { podeStatus?: boolean; extra?: Record<string, unknown>; doCalendario?: boolean; casa?: boolean } = {}): Promise<any> {
  const id = String(s?.id || "").trim();
  if (!id || !s.data || !s.titulo) return { erro: "Faltam id, data ou título" };
  const { data: ja } = await db.from("shows").select("id").eq("id", id).maybeSingle();
  if (ja) return { ok: true, ja_existia: true };
  const row: any = { ...soCampos(s), ...(o.extra || {}), id, atualizado_em: new Date().toISOString(), atualizado_por: quem, cal_pendente: !o.doCalendario };
  if (!o.podeStatus) row.status = "";
  // criado por alguém no app (não pela agenda Google / Mídia Sonora): a Mídia Sonora não mexe nele
  if (!o.doCalendario) row.origem = "app";
  // casa de show: campo próprio; show novo sem casa informada ganha o palpite pelo local/título (editável depois)
  if (row.casa === undefined || row.casa === null) row.casa = casaPalpite(row.titulo, row.local);
  row.casa = String(row.casa || "").trim().slice(0, 80);
  eqNormalizar(row);
  Object.assign(row, horNormalizar(row));
  const { error } = await db.from("shows").insert(row);
  if (error) throw error;
  await hGravar(id, quem, [{ campo: "criado", para: String(row.titulo || "").slice(0, 200) }]);
  // já houve show na mesma casa: traz o que foi registrado lá
  const da_casa = o.casa === false ? null : await daCasa(db, row);
  return { ok: true, criado: true, da_casa };
}
