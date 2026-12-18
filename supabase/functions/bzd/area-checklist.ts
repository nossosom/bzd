// Servidor do app BZD, área: Checklist de voo: itens, marcações e pendências.
// Parte da função bzd (etapa 7: servidor por área). O index.ts confere quem chamou e passa para cá.
// Os nomes das ações e a tradução do pedido antigo ("gs") ficam em checklist-nomes.ts.
import { infoCompleto } from "../_shared/equip.ts";
import { Ctx, db, out } from "./base.ts";

const agora = () => { const d = new Date(Date.now() - 3 * 3600e3); const p = (n: number) => String(n).padStart(2, "0"); return `${p(d.getUTCDate())}/${p(d.getUTCMonth() + 1)}/${d.getUTCFullYear()} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}`; };
const et = (e: string) => { e = String(e || "").trim(); return !e || e === "ida" ? "ida-origem" : e === "volta" ? "volta-origem" : e; };
const marks = async () => {
  const o: any = {};
  let de = 0;
  while (true) {
    const { data } = await db.from("marcacoes").select("*").range(de, de + 999);
    (data || []).forEach((m: any) => o[m.show_id + "__" + m.etapa + "__" + m.item_id] = { checked: m.checked, quem: m.quem, quando: m.quando });
    if (!data || data.length < 1000) break; de += 1000;
  }
  return o;
};
const pends = async () => {
  const { data } = await db.from("pendencias").select("*").order("id");
  return (data || []).map((p: any) => ({ row: p.id, quando: p.quando, show: p.show_id, etapa: p.etapa, item: p.item_id, tipo: p.tipo, obs: p.obs, quem: p.quem, status: p.status }));
};

// Responde só às ações desta área; devolve null quando a ação é de outra área.
export async function areaChecklist(c: Ctx): Promise<Response | null> {
  const { b, eu } = c;
  switch (b.acao) {
    case "checklist_dados": {
      const [it, sh, mk, pd] = await Promise.all([
        db.from("itens").select("*").order("ordem").then((r: any) => r.data),
        db.from("shows").select("id,data,titulo,alertas").or("status.is.null,status.neq.EXCLUIDO").order("data").then((r: any) => r.data),
        marks(), pends(),
      ]);
      return out({ r: { items: (it || []).map((i: any) => ({ cat: i.cat, name: i.nome, id: i.id, fixo: i.fixo })), shows: (sh || []).map((s: any) => ({ id: s.id, date: s.data, name: s.titulo, alertas: Array.isArray(s.alertas) ? s.alertas : [] })), marks: mk, user: { email: eu.nome, nome: eu.nome, canEdit: true }, pends: pd } });
    }
    case "checklist_marcas": return out({ r: await marks() });
    case "checklist_marcar": {
      const show_id = b.show_id, item_id = b.item_id; const etapa = et(b.etapa);
      const { data: cur } = await db.from("marcacoes").select("checked").match({ show_id, item_id, etapa }).maybeSingle();
      const checked = !(cur && cur.checked);
      const reg = { show_id, item_id, etapa, checked, quem: checked ? eu.nome : "", quando: checked ? agora() : "" };
      await db.from("marcacoes").upsert(reg);
      return out({ r: { checked, quem: reg.quem, quando: reg.quando } });
    }
    case "checklist_marcar_todos": {
      const show_id = b.show_id, ids = b.itens; const etapa = et(b.etapa); const q = agora(); const r: any = {};
      const regs = (ids || []).map((item_id: string) => { r[item_id] = { checked: true, quem: eu.nome, quando: q }; return { show_id, item_id, etapa, checked: true, quem: eu.nome, quando: q }; });
      if (regs.length) await db.from("marcacoes").upsert(regs);
      return out({ r });
    }
    case "pendencia_nova": {
      await db.from("pendencias").insert({ quando: agora(), show_id: b.show_id, item_id: b.item_id, etapa: et(b.etapa), tipo: b.tipo || "Problema", obs: b.obs || "", quem: eu.nome, status: "aberta" });
      return out({ r: await pends() });
    }
    case "pendencia_resolver": {
      await db.from("pendencias").update({ status: "resolvida", resolvido_por: eu.nome, resolvido_em: agora() }).eq("id", Number(b.id));
      return out({ r: await pends() });
    }
    case "agenda_google": {
      const { data } = await db.from("shows").select("*").order("data");
      return out({ r: (data || []).map((s: any) => ({ date: s.data, ini: s.inicio, fim: s.fim, status: s.status, title: s.titulo, local: s.local, det: infoCompleto(s), showId: s.id })) });
    }
  }
  return null;
}
