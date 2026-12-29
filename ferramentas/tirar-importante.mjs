// Tira do código os !important que a medida (testes/importante.spec.mjs) mostrou que não fazem diferença.
// Uso, de dentro de testes/: node ../ferramentas/tirar-importante.mjs test-results/importante.json
// Depois: rodar os testes e o "Comparar visual" (as fotos têm que sair iguais).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { lerRegras, tirarImportante } from '../testes/css-regras.mjs';

const aqui = path.dirname(fileURLToPath(import.meta.url));
const med = JSON.parse(fs.readFileSync(process.argv[2] || path.join(aqui, '../testes/test-results/importante.json'), 'utf8'));
const porArq = {};
for (const k of med.sai) { const [arq, ri, di] = k.split('#'); (porArq[arq] = porArq[arq] || []).push([+ri, +di]); }
for (const [arq, L] of Object.entries(porArq)) {
  const f = path.join(aqui, '../agenda', arq), txt = fs.readFileSync(f, 'utf8'), R = lerRegras(txt);
  const decls = L.map(([ri, di]) => R[ri] && R[ri].decls[di]).filter((d) => d && d.imp);
  fs.writeFileSync(f, tirarImportante(txt, decls));
  console.log(arq + ': ' + decls.length + ' !important a menos');
}
