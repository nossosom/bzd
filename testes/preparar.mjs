// Comum aos testes de tela: servidor falso, pessoa que entra (código, nome e permissões) e erros de JavaScript da página.
import { servidorFalso, PERFIS, SEM_REGIAO } from './falso.mjs';

const desconhecidas = new Set();

export async function preparar(page, perfil) {
  const erros = [];
  page.on('pageerror', (e) => erros.push(String(e && e.stack || e).split('\n').slice(0, 3).join(' | ')));
  page.on('console', (m) => { if (m.type() === 'error' && /(TypeError|ReferenceError|SyntaxError|is not defined|is not a function|Cannot read)/.test(m.text())) erros.push('console: ' + m.text().slice(0, 300)); });
  page.on('dialog', (d) => d.dismiss().catch(() => {}));
  await servidorFalso(page, desconhecidas);
  if (perfil) {
    const p = PERFIS[perfil];
    await page.addInitScript(([cod, eu, perm]) => {
      if (!sessionStorage.getItem('bzdTesteIni')) {
        sessionStorage.setItem('bzdTesteIni', '1');
        localStorage.setItem('bzd_cod', cod);
        localStorage.setItem('bzd_eu', JSON.stringify(eu));
        localStorage.setItem('bzd_perm', JSON.stringify(perm));
      }
    }, [p.codigo, { nome: p.eu.nome, papel: p.eu.papel, perfil: p.eu.perfil, perm: p.perm }, p.perm]);
  }
  return erros;
}

export const calma = (page) => page.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => {}).then(() => page.waitForTimeout(400));

export function conferirFim() {
  // chamada que não foi para a função no Oregon (ao lado do banco): fica lenta no celular
  if (SEM_REGIAO.size) throw new Error('Chamadas sem forceFunctionRegion=us-west-2: ' + [...SEM_REGIAO].join(', '));
  if (desconhecidas.size) console.log('Ações que o servidor falso ainda não conhece (responde {ok:true}): ' + [...desconhecidas].sort().join(', '));
}
