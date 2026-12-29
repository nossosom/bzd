// Leitor pequeno de CSS para a limpeza dos !important: devolve as regras de estilo, na ordem do arquivo
// (também as que estão dentro de @media/@supports/@layer), com cada declaração e onde ela está no texto.
// @keyframes, @font-face e @page ficam de fora (não têm seletor). Sem dependência: só o que o tema usa.
export function lerRegras(txt) {
  const regras = [];
  let i = 0;
  const n = txt.length;
  const pulaComentario = () => { if (txt.startsWith('/*', i)) { const f = txt.indexOf('*/', i + 2); i = f < 0 ? n : f + 2; return true; } return false; };
  const pulaTexto = () => { const q = txt[i]; if (q !== '"' && q !== "'") return false; i++; while (i < n && txt[i] !== q) { if (txt[i] === '\\') i++; i++; } i++; return true; };
  // acha o "}" que fecha o bloco aberto em i (i logo depois do "{")
  const fimBloco = () => { let d = 1; while (i < n) { if (pulaComentario() || pulaTexto()) continue; const c = txt[i]; if (c === '{') d++; else if (c === '}') { d--; if (!d) return i; } i++; } return n; };
  const decls = (ini, fim) => {
    const out = []; let k = ini, par = 0, a = ini;
    const fecha = (b) => {
      const bruto = txt.slice(a, b), m = bruto.match(/^\s*([-\w]+)\s*:([\s\S]*)$/);
      if (m) { const imp = /!\s*important\s*$/i.test(m[2]); out.push({ prop: m[1].toLowerCase(), valor: m[2].replace(/!\s*important\s*$/i, '').trim(), imp, ini: a, fim: b }); }
    };
    while (k < fim) {
      if (txt.startsWith('/*', k)) { const f = txt.indexOf('*/', k + 2); k = f < 0 ? fim : f + 2; continue; }
      const c = txt[k];
      if (c === '"' || c === "'") { k++; while (k < fim && txt[k] !== c) { if (txt[k] === '\\') k++; k++; } k++; continue; }
      if (c === '(') par++; else if (c === ')') par--; else if (c === ';' && !par) { fecha(k); a = k + 1; }
      k++;
    }
    fecha(fim);
    return out;
  };
  const bloco = (fim, cond) => {
    while (i < fim) {
      if (pulaComentario()) continue;
      if (/\s/.test(txt[i])) { i++; continue; }
      const ini = i;
      while (i < fim && txt[i] !== '{' && txt[i] !== ';') { if (pulaComentario() || pulaTexto()) continue; i++; }
      if (i >= fim) break;
      const pre = txt.slice(ini, i).trim();
      if (txt[i] === ';') { i++; continue; } // @import, @charset
      i++; // "{"
      const ab = i, fe = fimBloco();
      if (pre.startsWith('@')) {
        if (/^@(media|supports|layer|container|document)\b/i.test(pre)) { i = ab; bloco(fe, (cond ? cond + ' | ' : '') + pre); }
      } else {
        regras.push({ sel: pre.replace(/\s+/g, ' '), cond: cond || '', decls: decls(ab, fe), ini: ab, fim: fe });
      }
      i = fe + 1;
    }
  };
  bloco(n, '');
  return regras;
}

// tira o !important das declarações escolhidas (por posição) e devolve o texto novo
export function tirarImportante(txt, decls) {
  const L = [...decls].sort((a, b) => b.ini - a.ini);
  for (const d of L) {
    const trecho = txt.slice(d.ini, d.fim), novo = trecho.replace(/\s*!\s*important(\s*)$/i, '$1');
    txt = txt.slice(0, d.ini) + novo + txt.slice(d.fim);
  }
  return txt;
}
