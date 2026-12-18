// Gera a cópia do catálogo para o servidor a partir de agenda/catalogo.js (a fonte única).
// Uso: node ferramentas/catalogo.mjs        (grava)
//      node ferramentas/catalogo.mjs --conferir   (só confere; falha se a cópia estiver desatualizada)
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const C = createRequire(import.meta.url)(path.join(raiz, 'agenda/catalogo.js'));
const destino = path.join(raiz, 'supabase/functions/_shared/catalogo.ts');
const fonte = fs.readFileSync(path.join(raiz, 'agenda/catalogo.js'), 'utf8');
// O código do catálogo vai inteiro (as regras de mesa de luz, valor, porChave…): o servidor roda a MESMA lógica do app.
const texto = `// @ts-nocheck
// GERADO por ferramentas/catalogo.mjs a partir de agenda/catalogo.js (código igual, inteiro). Não edite aqui.
${fonte.trim()}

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
`;
if (process.argv.includes('--conferir')) {
  const atual = fs.existsSync(destino) ? fs.readFileSync(destino, 'utf8') : '';
  if (atual !== texto) { console.error('✗ supabase/functions/_shared/catalogo.ts está desatualizado: rode node ferramentas/catalogo.mjs'); process.exit(1); }
  console.log('✓ catálogo do servidor igual ao do app');
} else {
  fs.mkdirSync(path.dirname(destino), { recursive: true });
  fs.writeFileSync(destino, texto);
  console.log('gravado ' + path.relative(raiz, destino));
}
