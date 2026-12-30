import { spawnSync } from 'node:child_process';
// Testes que não precisam de navegador: rodam em segundos e pegam os erros que derrubam uma página inteira.
// 1) todo <script> das páginas e todo .js compila (um erro de sintaxe deixa a tela em branco);
// 2) todo arquivo que uma página ou o service worker pede existe (um arquivo faltando quebra a instalação do app);
// 3) nenhum id repetido dentro de uma página (já causou bug: "IDs duplicados com o Lançar").
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PASTAS = ['.', 'agenda'];
const erros = [];
const rel = (f) => path.relative(RAIZ, f);

function compila(codigo, onde, modulo) {
  try {
    new vm.Script(modulo ? '(async()=>{' + codigo.replace(/^\s*(import|export)\b[^\n]*$/gm, '') + '\n})' : codigo, { filename: onde });
  } catch (e) { erros.push(`${onde}: erro de sintaxe: ${e.message}`); }
}

for (const pasta of PASTAS) {
  const dir = path.join(RAIZ, pasta);
  for (const nome of fs.readdirSync(dir)) {
    const f = path.join(dir, nome);
    if (nome.endsWith('.js')) compila(fs.readFileSync(f, 'utf8'), rel(f));
    if (!nome.endsWith('.html')) continue;
    const html = fs.readFileSync(f, 'utf8');
    // scripts dentro da página
    let n = 0;
    for (const m of html.matchAll(/<script(?![^>]*\bsrc=)([^>]*)>([\s\S]*?)<\/script>/gi)) {
      n++;
      if (/type=["']?(application\/(ld\+)?json|text\/template)/i.test(m[1])) continue;
      compila(m[2], `${rel(f)} (script ${n})`, /type=["']?module/i.test(m[1]));
    }
    // arquivos pedidos pela página
    for (const m of html.matchAll(/\b(?:src|href)=["']([^"'#?:]+?)(?:\?[^"']*)?["']/g)) {
      const alvo = m[1];
      if (/^(\/\/|mailto|tel|data|javascript|whatsapp|https?)/i.test(alvo) || alvo.includes('${') || alvo.includes("'+") || alvo.includes('"+') || alvo.endsWith('/') ) continue;
      if (!/\.(js|css|png|svg|webmanifest|woff2|ico|json|html)$/i.test(alvo)) continue;
      if (!fs.existsSync(path.join(dir, alvo))) erros.push(`${rel(f)}: pede "${alvo}", que não existe`);
    }
    // ids repetidos no HTML fixo da página (fora dos scripts)
    const semScript = html.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<!--[\s\S]*?-->/g, '');
    const vistos = new Map();
    for (const m of semScript.matchAll(/\sid=["']([^"'${}]+)["']/g)) vistos.set(m[1], (vistos.get(m[1]) || 0) + 1);
    for (const [id, q] of vistos) if (q > 1) erros.push(`${rel(f)}: id "${id}" aparece ${q} vezes`);
  }
}

// service worker: tudo o que ele guarda na instalação precisa existir (senão o app não instala nem atualiza)
for (const sw of ['sw.js', 'agenda/sw.js']) {
  const f = path.join(RAIZ, sw), t = fs.readFileSync(f, 'utf8'), base = path.dirname(f);
  const lista = [...t.matchAll(/(?:addAll\(|const F=)\[([^\]]*)\]/g)].flatMap((m) => [...m[1].matchAll(/'([^']+)'/g)].map((x) => x[1]));
  if (!lista.length) erros.push(`${sw}: não achei a lista de arquivos guardados na instalação`);
  for (const a of lista) {
    if (a === './') continue;
    if (!fs.existsSync(path.join(base, a))) erros.push(`${sw}: guarda "${a}", que não existe`);
  }
}

// 5) Catálogo único: o servidor tem a mesma lista que o app, e toda página que usa BZD_CAT carrega catalogo.js antes
{
  const r = spawnSync(process.execPath, [path.join(RAIZ, 'ferramentas/catalogo.mjs'), '--conferir'], { encoding: 'utf8' });
  if (r.status !== 0) erros.push((r.stderr || r.stdout).trim());
  const usa = new Set(fs.readdirSync(path.join(RAIZ, 'agenda')).filter((f) => f.endsWith('.js') && f !== 'catalogo.js' && /BZD_CAT\b/.test(fs.readFileSync(path.join(RAIZ, 'agenda', f), 'utf8'))));
  for (const h of fs.readdirSync(path.join(RAIZ, 'agenda')).filter((f) => f.endsWith('.html'))) {
    const t = fs.readFileSync(path.join(RAIZ, 'agenda', h), 'utf8');
    const iCat = t.search(/<script src="catalogo\.js/);
    const usos = [...usa].map((f) => t.search(new RegExp('<script src="' + f.replace('.', '\\.'))) ).filter((i) => i >= 0);
    const inline = /BZD_CAT\b/.test(t.replace(/<script src="[^"]*"><\/script>/g, ''));
    if ((usos.length || inline) && (iCat < 0 || usos.some((i) => i < iCat))) erros.push(`agenda/${h}: usa o catálogo (BZD_CAT) mas não carrega catalogo.js antes`);
  }
  // um caminho só para gravar no show: as telas usam gravarShow()/criarShow(), nunca salvar_show com o show inteiro
  for (const f of fs.readdirSync(path.join(RAIZ, 'agenda')).filter((n) => /\.(html|js)$/.test(n))) {
    const t = fs.readFileSync(path.join(RAIZ, 'agenda', f), 'utf8');
    if (/salvar_show['"]\s*,\s*\{\s*show\s*:/.test(t)) erros.push(`agenda/${f}: grava o show inteiro; use gravarShow(id, novo, base)`);
  }
  const comLista = fs.readdirSync(path.join(RAIZ, 'agenda')).filter((n) => /\.(html|js)$/.test(n) && n !== 'catalogo.js').map((n) => 'agenda/' + n).concat(fs.readdirSync(path.join(RAIZ, 'supabase/functions/bzd')).filter((n) => n.endsWith('.ts')).map((n) => 'supabase/functions/bzd/' + n));
  for (const f of comLista) {
    const t = fs.readFileSync(path.join(RAIZ, f), 'utf8');
    if (/['"]Multicabo['"]\s*,\s*['"]Monitores['"]|['"]Mesa de som['"]\s*,\s*['"]Multicabo['"]/.test(t)) erros.push(`${f}: tem uma lista de equipamentos própria; use o catálogo (agenda/catalogo.js)`);
  }
}

// 5b) Telas em módulos e um caminho só de lançar (etapa 6):
//     o id e o status de show novo saem só de idDoShow()/statusInicial() (agenda-base.js);
//     as partes agenda-*.js / index-*.js existem e não têm script grande de volta dentro da página.
{
  const pasta = path.join(RAIZ, 'agenda');
  for (const f of fs.readdirSync(pasta).filter((n) => /\.(html|js)$/.test(n) && n !== 'agenda-base.js')) {
    const t = fs.readFileSync(path.join(pasta, f), 'utf8');
    if (/\+\s*['"]-['"]\s*\+\s*\w+\.toLowerCase\(\)\.normalize\(['"]NFD['"]\)/.test(t)) erros.push(`agenda/${f}: monta o id do show por conta própria; use novoNaAgenda() ou idDoShow() (agenda-base.js)`);
    if (/<\s*new Date\(\)\.toISOString\(\)\.slice\(0,\s*10\)\s*\?\s*['"]REALIZADO['"]/.test(t)) erros.push(`agenda/${f}: repete o status de show novo; use statusInicial() (agenda-base.js)`);
  }
  for (const h of ['agenda.html', 'index.html']) {
    const t = fs.readFileSync(path.join(pasta, h), 'utf8');
    for (const m of t.matchAll(/<script src="((?:agenda|index)-[^"?]+)/g)) if (!fs.existsSync(path.join(pasta, m[1]))) erros.push(`agenda/${h}: carrega ${m[1]}, que não existe`);
  }
  // os scripts de uma página dividem as funções soltas: duas com o mesmo nome e a última apaga a primeira
  for (const h of fs.readdirSync(pasta).filter((n) => n.endsWith('.html'))) {
    const t = fs.readFileSync(path.join(pasta, h), 'utf8'), dono = {};
    for (const m of t.matchAll(/<script src="([^"?:]+\.js)/g)) {
      const f = path.join(pasta, m[1]);
      if (!fs.existsSync(f)) continue;
      const c = fs.readFileSync(f, 'utf8');
      if (/^\s*[(!]\s*(?:async\s*)?(?:function\b|\()/.test(c.replace(/^\s*(?:\/\/[^\n]*\n|\/\*[\s\S]*?\*\/)*/, ''))) continue; // arquivo fechado em (function(){…})(): nada solto
      for (const d of c.matchAll(/^(?:async\s+)?function\s+([\w$]+)\s*\(/gm)) {
        if (dono[d[1]] && dono[d[1]] !== m[1]) erros.push(`agenda/${h}: a função ${d[1]} existe em ${dono[d[1]]} e em ${m[1]}; dê outro nome a uma delas`);
        dono[d[1]] = m[1];
      }
    }
  }
}

// 5c) Servidor por área (etapa 7): o index.ts só confere quem chamou; cada ação mora em um area-*.ts só.
//     O checklist tem ações com nome próprio; "gs" (o Apps Script antigo) só existe na tradução de checklist-nomes.ts.
{
  const pasta = path.join(RAIZ, 'supabase/functions/bzd');
  const idx = fs.readFileSync(path.join(pasta, 'index.ts'), 'utf8');
  if (/^\s*case "/m.test(idx)) erros.push('supabase/functions/bzd/index.ts: tem ação dentro do index; ponha no area-*.ts da área');
  const dono = {};
  for (const f of fs.readdirSync(pasta).filter((n) => /^area-.*\.ts$/.test(n))) {
    const t = fs.readFileSync(path.join(pasta, f), 'utf8');
    const m = t.match(/\n  switch \(b\.acao\) \{\n([\s\S]*)\n  \}\n  return null;\n\}\s*$/);
    if (!m) { erros.push(`supabase/functions/bzd/${f}: a área precisa de um switch (b.acao) que termina em return null`); continue; }
    for (const [, a] of m[1].split('\n').filter((l) => /^\s*case "/.test(l)).flatMap((l) => [...l.matchAll(/case "([a-z_]+)":/g)])) {
      if (dono[a] && dono[a] !== f) erros.push(`ação "${a}" aparece em ${dono[a]} e em ${f}`);
      dono[a] = f;
    }
  }
  if (dono.gs) erros.push('a ação "gs" voltou; use as ações do checklist (checklist-nomes.ts)');
  for (const f of fs.readdirSync(path.join(RAIZ, 'agenda')).filter((n) => /\.(html|js)$/.test(n))) {
    const t = fs.readFileSync(path.join(RAIZ, 'agenda', f), 'utf8');
    if (/chamar\(\s*['"]bzd['"]\s*,\s*['"]gs['"]/.test(t)) erros.push(`agenda/${f}: chama a ação "gs"; use ckPedido (index-estado.js)`);
  }
}

// 6) Núcleo comum (etapa 4): endereço do servidor, escape de texto e "pode" só em agenda/nucleo.js.
//    Toda página que tem script carrega nucleo.js antes de qualquer outro script.
{
  const pasta = path.join(RAIZ, 'agenda');
  for (const f of fs.readdirSync(pasta).filter((n) => /\.(html|js)$/.test(n) && n !== 'nucleo.js')) {
    const t = fs.readFileSync(path.join(pasta, f), 'utf8');
    if (f !== 'sw.js' && /axbpgfktzmjtlntdhape\.supabase\.co/.test(t)) erros.push(`agenda/${f}: escreve o endereço do servidor; use BZD.API, BZD.ACOES ou BZD.FN (nucleo.js)`);
    if (/\.replace\(\s*\/\[&<>"/.test(t)) erros.push(`agenda/${f}: tem um escape de texto próprio; use BZD.esc (nucleo.js)`);
    if (/['"]?mural['"]?\s*:\s*2\s*,\s*['"]?contatos['"]?\s*:\s*1/.test(t)) erros.push(`agenda/${f}: repete os níveis padrão de acesso; use BZD.PDEF (nucleo.js)`);
  }
  for (const h of fs.readdirSync(pasta).filter((n) => n.endsWith('.html'))) {
    const t = fs.readFileSync(path.join(pasta, h), 'utf8');
    if (!/BZD\./.test(t) && !/<script src=/.test(t)) continue;
    const iN = t.search(/<script src="nucleo\.js/), i1 = t.search(/<script\b/);
    if (iN < 0 || iN !== i1) erros.push(`agenda/${h}: precisa carregar nucleo.js antes de qualquer outro script`);
  }
}

// 7) Tema num lugar só (etapa 5): cores e fontes vêm das variáveis de agenda/tema.css (--fundo, --sup, --linha, --tx1, --dest...).
//    Os nomes antigos (--gold, --mut, --line, --fita, --giz, --asf...) não voltam, e a cópia das cores para desenhos (BZD.COR) bate com o tema.
{
  const pasta = path.join(RAIZ, 'agenda');
  const ANTIGOS = 'painel2?|sulco2?|fita2?|fitaPassou|marca|caneta|led|ledVerde|ledLaranja|ledVerm|botao|asfalto|case2?|rebite|giz|poeira|gaffer|gafferEsc|verde|laranja|vermelho|bg|panel2?|line|text|muted|gold2?|card2?|tx|mut|ac|ok|warn|bad|blue|asf|reb|poe|gaf|gafF|vd|lj|vm|az';
  const reAntigo = new RegExp('var\\(\\s*--(' + ANTIGOS + ')(?![\\w-])');
  const CANON = ['fundo', 'sup', 'sup2', 'linha', 'tx1', 'tx2', 'dest', 'destL', 'campo', 'destTx', 'flap', 'flapTx', 'okc', 'atc', 'erc', 'azul'];
  const reReserva = new RegExp('var\\(\\s*--(' + CANON.join('|') + ')\\s*,\\s*#');
  for (const f of fs.readdirSync(pasta).filter((n) => /\.(html|js|css)$/.test(n) && !/^confirmar\./.test(n))) {
    const t = fs.readFileSync(path.join(pasta, f), 'utf8');
    const m = t.match(reAntigo);
    if (m) erros.push(`agenda/${f}: usa a variável antiga --${m[1]}; use as do tema (tema.css: --fundo, --sup, --linha, --tx1, --tx2, --dest...)`);
    if (reReserva.test(t)) erros.push(`agenda/${f}: repete a cor do tema como reserva em var(--x, #...); tema.css já define`);
  }
  const css = fs.readFileSync(path.join(pasta, 'tema.css'), 'utf8');
  const raiz = css.slice(css.indexOf(':root{'), css.indexOf('}', css.indexOf(':root{')));
  const nuc = fs.readFileSync(path.join(pasta, 'nucleo.js'), 'utf8');
  const cor = nuc.match(/var COR = \{([^}]*)\}/);
  if (!cor) erros.push('agenda/nucleo.js: não achei BZD.COR');
  else for (const [, k, v] of cor[1].matchAll(/(\w+):\s*'(#[0-9a-f]+)'/gi)) {
    const no = raiz.match(new RegExp('--' + k + ':\\s*(#[0-9a-f]+)', 'i'));
    if (!no || no[1].toLowerCase() !== v.toLowerCase()) erros.push(`agenda/nucleo.js: BZD.COR.${k} (${v}) não bate com --${k} de tema.css (${no ? no[1] : 'faltando'})`);
  }
}

// 8) Barreiras do pipeline (dez/2026): arquivo não cresce sem limite, página não guarda código grande dentro,
//    a abertura (tema salvo e animação) mora só em abertura.js/abertura.css, e as migrações do banco seguem a ordem.
//    O código repetido é conferido à parte pelo jscpd (testes/jscpd.json), no passo "Código repetido".
{
  const LIMITE = 40000; // bytes: arquivo novo maior que isso vira partes, como agenda-*.js e area-*.ts
  // arquivos que já eram grandes: podem diminuir, não crescer. Ao dividir um deles, baixe ou tire o teto daqui.
  const TETO = {
    'agenda/tema.css': 68000,
    'agenda/acoes.js': 55000,
  };
  const lista = [];
  const varre = (d) => { for (const n of fs.readdirSync(path.join(RAIZ, d), { withFileTypes: true })) { const p = d + '/' + n.name; if (n.isDirectory()) { if (!/^(node_modules|fontes|esquema|migrations|\.)/.test(n.name)) varre(p); } else if (/\.(js|mjs|css|html|ts)$/.test(n.name)) lista.push(p.replace(/^\.\//, '')); } };
  for (const d of ['.', 'agenda', 'supabase/functions', 'ferramentas', 'testes']) {
    if (d === '.') { for (const n of fs.readdirSync(RAIZ)) if (/\.(js|css|html)$/.test(n)) lista.push(n); } else varre(d);
  }
  for (const f of new Set(lista)) {
    const tam = fs.statSync(path.join(RAIZ, f)).size, max = TETO[f] || LIMITE;
    if (tam > max) erros.push(`${f}: tem ${tam} bytes, acima do limite de ${max}; divida em partes menores no mesmo lugar`);
  }
  for (const f of Object.keys(TETO)) if (!fs.existsSync(path.join(RAIZ, f))) erros.push(`testes/estatico.mjs: o teto de ${f} sobrou; tire da lista TETO`);
  for (const pasta of PASTAS) for (const h of fs.readdirSync(path.join(RAIZ, pasta)).filter((n) => n.endsWith('.html'))) {
    const t = fs.readFileSync(path.join(RAIZ, pasta, h), 'utf8'), onde = rel(path.join(RAIZ, pasta, h));
    for (const m of t.matchAll(/<(script|style)(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/\1>/g)) {
      if (m[2].length > 4000) erros.push(`${onde}: tem um ${m[1] === 'style' ? 'estilo' : 'script'} de ${m[2].length} letras dentro da página; ponha num arquivo .${m[1] === 'style' ? 'css' : 'js'} no mesmo lugar`);
      if (/bzAbre|getItem\(\s*['"]bzd_modo['"]/.test(m[2])) erros.push(`${onde}: repete a abertura (tema salvo ou animação) dentro da página; use abertura.js e abertura.css`);
    }
  }
  // banco: migrações com o número do registro do Supabase (14 dígitos), sem número repetido; estrutura dos esquemas guardada
  const mig = fs.readdirSync(path.join(RAIZ, 'supabase/migrations')).filter((n) => n.endsWith('.sql'));
  const nums = new Map();
  for (const n of mig) {
    if (!/^\d{14}_[a-z0-9_]+\.sql$/.test(n)) erros.push(`supabase/migrations/${n}: o nome precisa ser AAAAMMDDHHMMSS_nome_em_minusculas.sql`);
    const v = n.slice(0, 14);
    if (nums.has(v)) erros.push(`supabase/migrations: ${nums.get(v)} e ${n} têm o mesmo número`);
    nums.set(v, n);
  }
  for (const e of ['public', 'mercado', 'financas']) {
    const f = path.join(RAIZ, 'supabase/esquema', e + '.sql');
    if (!fs.existsSync(f)) { erros.push(`supabase/esquema/${e}.sql: falta a estrutura do esquema ${e}; gere com ferramentas/esquema-gerar.sql`); continue; }
    const t = fs.readFileSync(f, 'utf8');
    if (!t.startsWith(`-- Estrutura do esquema "${e}"`)) erros.push(`supabase/esquema/${e}.sql: não parece gerado por ferramentas/esquema-gerar.sql`);
    if (/eyJ[A-Za-z0-9_-]{20,}|sb_secret_|sbp_[A-Za-z0-9]{20,}/.test(t)) erros.push(`supabase/esquema/${e}.sql: tem algo com cara de chave secreta`);
  }
}

// Leitura no palco (20/12/2026): nenhum texto do app abaixo de 13 px (no palco, com pouca luz e o celular na mão).
// Vale para CSS e para estilo escrito no código; não vale para desenho em canvas (.font =) nem para o rider impresso.
{
  const pequeno = /font-size:\s*(?:[0-9]|1[0-2])(?:\.\d+)?px|font:\s*(?:italic\s+)?(?:\d{3}\s+|bold\s+|normal\s+)?(?:[0-9]|1[0-2])(?:\.\d+)?px/;
  const ag = path.join(RAIZ, 'agenda');
  for (const f of fs.readdirSync(ag).filter((x) => /\.(css|js|html)$/.test(x) && !/^index-rider/.test(x) && x !== 'sw.js')) {
    fs.readFileSync(path.join(ag, f), 'utf8').split('\n').forEach((l, i) => {
      if (/\.font\s*=/.test(l)) return;
      const m = l.match(pequeno);
      if (m) erros.push(`agenda/${f}:${i + 1}: texto de ${m[0]} (mínimo 13px)`);
    });
  }
}

// CSS morto (30/12/2026): classe de CSS que nenhum .js, .html ou função do servidor cita é resto de tela que saiu
// (na rodada de 30/12 eram 45: mural, resumo antigo do show, tela antiga de ações). Classe montada por pedaços no código
// ('sem-'+área+nível, 'bzFx-'+tipo) ou de biblioteca de fora vai em DINAMICAS.
{
  const DINAMICAS = /^(sem-[a-z]+\d|bzFx-[a-z]+|leaflet-[a-z-]+|am)$/;
  const ag = path.join(RAIZ, 'agenda');
  const lerTudo = (d, re) => fs.readdirSync(d, { withFileTypes: true }).flatMap((n) => n.isDirectory() ? lerTudo(path.join(d, n.name), re) : re.test(n.name) ? [fs.readFileSync(path.join(d, n.name), 'utf8')] : []);
  const codigo = [...lerTudo(ag, /\.(js|html)$/), ...fs.readdirSync(RAIZ).filter((n) => n.endsWith('.html')).map((n) => fs.readFileSync(path.join(RAIZ, n), 'utf8')), ...lerTudo(path.join(RAIZ, 'supabase/functions'), /\.ts$/)].join('\n');
  const usadas = new Set(codigo.match(/[A-Za-z_][\w-]*/g));
  for (const f of fs.readdirSync(ag).filter((x) => x.endsWith('.css'))) {
    const css = fs.readFileSync(path.join(ag, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    const mortas = new Set();
    for (const m of css.matchAll(/([^{}@;]+)\{/g)) for (const c of m[1].matchAll(/\.([A-Za-z_][\w-]*)/g)) if (!/^\d/.test(c[1]) && !usadas.has(c[1]) && !DINAMICAS.test(c[1])) mortas.add(c[1]);
    if (mortas.size) erros.push(`agenda/${f}: classe que nenhuma tela usa (CSS morto): ${[...mortas].join(', ')}; tire a regra ou, se a classe é montada por pedaços no código, ponha em DINAMICAS`);
  }
}

if (erros.length) {
  console.error('\n✗ ' + erros.length + ' problema(s):\n' + erros.map((e) => '  - ' + e).join('\n') + '\n');
  process.exit(1);
}
console.log('✓ testes estáticos: scripts compilam, arquivos existem, sem id nem função repetidos, catálogo único, núcleo comum, tema num lugar só, tamanhos, texto de 13 px ou mais, sem CSS morto e banco em ordem');
