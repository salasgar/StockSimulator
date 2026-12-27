// Simulaciones de E3 con una regla de las empresas apagada: ventaja de cada estrategia sobre el índice (con dividendos), 50 años tras 5 de rodaje.
// node variantes.mjs <destino.jsonl> <nombre> '<cambios en JSON>' <semilla> [semilla…]
import { appendFileSync } from 'node:fs';
const R = new URL('../../../js/motor/', import.meta.url).href, [dest, nombre, cambios, ...ss] = process.argv.slice(2);
const { crearMundo, avanzarDia, cuadre } = await import(R + 'motor.js'), { crearRegistro } = await import(R + 'registro/registro.js');
const D0 = 1260, DIAS = 55 * 252;
for (const s of ss.map(Number)) {
  const m = crearMundo(JSON.parse(cambios), s), reg = crearRegistro(m, { modo: 'resumen' });
  for (let d = 0; d < DIAS; d++) avanzarDia(m, reg);
  if (!cuadre(m).ok) throw new Error('no cuadra');
  const t = reg.serie('indices', 'total', D0, DIAS - 1), v = {};
  for (const e of m.plantel) {
    const g = (c) => reg.serie('estrategias', `${c}:${e}`, D0, DIAS - 1), n = g('rentNeta'), w = g('patrimonio'); let a = 0, k = 0;
    for (let q = 1; q < n.length; q++) if (w[q - 1] > 0) { a += Math.log(1 + n[q]) - Math.log(t[q] / t[q - 1]); k++; }
    v[e] = a / k * 252 * 100;
  }
  const i = reg.serie('indices', 'total', D0, DIAS - 1), pr = reg.serie('banca', 'precios', D0, DIAS - 1), z = DIAS - D0 - 1;
  appendFileSync(dest, JSON.stringify({ nombre, s, v, indice: Math.log(i[z] / i[0]) / z * 25200, precios: Math.log(pr[z] / pr[0]) / z * 25200 }) + '\n');
}
