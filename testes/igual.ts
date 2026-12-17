// Comparação usada pelos testes do servidor: mostra o que veio e o que se esperava.
export function igual(a: unknown, b: unknown, msg = "") {
  const x = JSON.stringify(a), y = JSON.stringify(b);
  if (x !== y) throw new Error(`${msg}\n  veio:     ${x}\n  esperado: ${y}`);
}
