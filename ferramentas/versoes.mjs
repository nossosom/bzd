// Na publicação: troca cada "?v=..." de arquivo local pela impressão digital do conteúdo
// e dá ao cache do app (sw.js) um nome novo sempre que algum arquivo muda.
// Assim ninguém precisa lembrar de subir a versão à mão.
// Uso: node ferramentas/versoes.mjs <pasta-do-site>
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const raiz = path.resolve(process.argv[2] || '.');
const hash = (b) => crypto.createHash('sha256').update(b).digest('hex').slice(0, 8);
const arquivos = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => {
  const p = path.join(d, e.name);
  return e.isDirectory() ? (e.name.startsWith('.') || e.name === 'node_modules' ? [] : arquivos(p)) : [p];
});

const todos = arquivos(raiz);
// Versão da cópia do app (BZD.VER em agenda/nucleo.js): data e hora da publicação, em UTC (AAAAMMDDHHMM).
// Vai em toda chamada ao servidor; bzd_config app_min recusa gravação de cópia mais antiga que ela.
const VER = new Date().toISOString().replace(/\D/g, '').slice(0, 12);
for (const f of todos.filter((x) => path.basename(x) === 'nucleo.js')) {
  const t = fs.readFileSync(f, 'utf8'), n = t.replace(/var VER = 'dev';/, `var VER = '${VER}';`);
  if (n === t) { console.error(`${path.relative(raiz, f)}: não achei "var VER = 'dev';"`); process.exit(1); }
  fs.writeFileSync(f, n);
  console.log(`${path.relative(raiz, f)}: versão ${VER}`);
  // a mesma versão num arquivo à parte, que as telas abertas conferem direto da internet (agenda/versao.js)
  const vj = path.join(path.dirname(f), 'versao.json');
  if (!fs.existsSync(vj)) { console.error(`${path.relative(raiz, vj)}: não existe (versao.js confere a versão publicada por ele)`); process.exit(1); }
  fs.writeFileSync(vj, JSON.stringify({ ver: VER }) + '\n');
}

const paginas = todos.filter((f) => /\.(html|js|css)$/.test(f) && !/sw\.js$/.test(f));
let trocas = 0;
for (const f of paginas) {
  const t = fs.readFileSync(f, 'utf8');
  const n = t.replace(/((?:src|href)\s*=\s*["'])([^"'?#:]+\.(?:js|css|webmanifest|png|svg|woff2))\?v=[\w.-]+/g, (m, pre, rel) => {
    const alvo = path.resolve(path.dirname(f), rel);
    if (!alvo.startsWith(raiz) || !fs.existsSync(alvo)) return m;
    trocas++;
    return `${pre}${rel}?v=${hash(fs.readFileSync(alvo))}`;
  });
  if (n !== t) fs.writeFileSync(f, n);
}

// Nome do cache: impressão digital de tudo que o app usa (depois das trocas acima).
for (const sw of todos.filter((f) => path.basename(f) === 'sw.js')) {
  const pasta = path.dirname(sw);
  const h = crypto.createHash('sha256');
  for (const f of arquivos(pasta).filter((x) => x !== sw && /\.(html|js|css|webmanifest|json)$/.test(x)).sort()) h.update(f.slice(raiz.length) + '\0' + fs.readFileSync(f));
  h.update(fs.readFileSync(sw));
  const t = fs.readFileSync(sw, 'utf8');
  const n = t.replace(/const C='bzd-[\w.-]+'/, `const C='bzd-${h.digest('hex').slice(0, 10)}'`);
  if (n === t) { console.error(`${path.relative(raiz, sw)}: não achei "const C='bzd-...'"`); process.exit(1); }
  fs.writeFileSync(sw, n);
  console.log(`${path.relative(raiz, sw)}: ${n.match(/const C='[^']+'/)[0]}`);
}
console.log(`versões trocadas: ${trocas}`);
