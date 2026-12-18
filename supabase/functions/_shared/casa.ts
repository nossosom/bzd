// Casa de show do app BZD: nome do lugar (shows.casa), separado do nome do evento (shows.titulo). Dez/2026.
// Sem banco aqui (só regras de texto), para os testes rodarem sem servidor: testes/casa.test.ts.
// A conversão dos shows antigos (migração 20261217043320) usa a mesma regra de casaPalpite, escrita em SQL.

// Show guardado sem o campo casa (app antigo): a casa era o que vinha antes de " – " no título.
const nzCasa = (t: string) => String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
const tituloParte = (t: string) => String(t || "").replace(/\[[^\]]*\]/g, "").split(/\s[–—-]\s/)[0].trim();
export const casaNome = (s: any) => String(s && s.casa !== undefined && s.casa !== null ? s.casa : tituloParte(s && s.titulo)).trim();
export const casaKey = (s: any) => nzCasa(casaNome(s));
/** cidade do show: "Cidade/UF" do título ou do local */
export const cidadeDe = (s: any) => { const m = (String((s && s.titulo) || "") + " | " + String((s && s.local) || "")).match(/([A-Za-zÀ-ú' .]{2,40})\/\s?([A-Z]{2})\b/); return m ? m[1].split(/[-|,]/).pop()!.trim() + "/" + m[2] : ""; };

/** o local diz mais que a cidade? ("São Paulo/SP" sozinho não leva o Waze a lugar nenhum) */
export const enderecoCompleto = (s: any) => { const l = String((s && s.local) || "").trim(); return !!l && !/indefinid|a definir|a confirmar/i.test(l) && nzCasa(l) !== nzCasa(cidadeDe({ local: l })); };

export const CASA_GENERICA = /^(show|shows|evento|festa|ensaio|lembretes?|casamento|aniversario|particular|corporativo|formatura|confraternizacao|a definir|sem nome)$/;
const NAO_CASA = /^(recesso|reuniao)\b/;
const CIDADE_UF = /[A-Za-zÀ-ú' .]+\/\s?[A-Z]{2}\b|\b\d{5}-?\d{3}\b|^[A-Za-zÀ-ú' .]+ - [A-Z]{2}$/;
const RUA = /^(av|avenida|rua|r|rod|rodovia|estrada|alameda|travessa|qd|quadra|lote|km)\b\.?/i;
const casaOk = (c: string) => { const k = nzCasa(c); return k.length >= 2 && !CASA_GENERICA.test(k) && !NAO_CASA.test(k) && !CIDADE_UF.test(c); };

/** Palpite da casa para show novo: o nome do lugar no começo do local ("Bahrein Comida de Boteco, Brasília/DF");
 *  sem lugar no local (só cidade, endereço de rua ou vazio), a parte do título antes de " – ". Vazio quando não há casa. */
export function casaPalpite(titulo: string, local: string): string {
  const l = String(local || "").trim();
  if (l && !RUA.test(l) && !/indefinid|a definir/i.test(l)) {
    const c = l.split(",").map((x) => x.trim()).filter((x) => x && !CIDADE_UF.test(x)).join(", ").slice(0, 80);
    if (casaOk(c)) return c;
  }
  const t = tituloParte(titulo);
  return casaOk(t) ? t.slice(0, 80) : "";
}

