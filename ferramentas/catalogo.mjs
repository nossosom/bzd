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
const texto = `// GERADO por ferramentas/catalogo.mjs a partir de agenda/catalogo.js. Não edite aqui.
export type ItemEquip = { chave: string; nome: string; grupo: string; mesa?: boolean; form?: string[]; texto?: string; le?: string; leOrdem?: number; leIA?: string };
export const EQUIP: ItemEquip[] = ${JSON.stringify(C.equip, null, 2)};
/** todos os nomes, com a Mesa de som */
export const EQ_NOMES: string[] = EQUIP.map((e) => e.nome);
/** nomes sem a Mesa de som */
export const EQ_NOMES_SIM_NAO: string[] = EQUIP.filter((e) => !e.mesa).map((e) => e.nome);
/** [nome, chave do formulário] dos itens que o contratante responde (a Mesa de som é texto livre no formulário) */
export const EQ_FORM: [string, string][] = EQUIP.filter((e) => e.mesa || e.form).map((e) => [e.nome, e.chave]);
/** mesas de LUZ: nunca são a Mesa de som (lido em texto sem acento, minúsculo e sem pontos) */
export const MESA_LUZ: string = ${JSON.stringify(C.mesaLuz)};
/** palavras que o servidor procura no texto que a IA escreveu */
export const EQ_LE_IA: Record<string, RegExp> = Object.fromEntries(EQUIP.filter((e) => e.leIA).map((e) => [e.nome, new RegExp(e.leIA as string)]));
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
