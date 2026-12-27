// Qué se puede concluir de varias semillas. La unidad es SIEMPRE la semilla: los inversores de una misma simulación se mueven juntos y no son datos independientes.
import { Azar } from '../azar.js';
import { normalInversa } from '../mates.js';
import { media, mediana, ordenar, cuantilDe } from './estadistica.js';

const T975 = [12.706, 4.303, 3.182, 2.776, 2.571, 2.447, 2.365, 2.306, 2.262, 2.228, 2.201, 2.179, 2.160, 2.145, 2.131, 2.120, 2.110, 2.101, 2.093, 2.086, 2.080, 2.074, 2.069, 2.064, 2.060, 2.056, 2.052, 2.048, 2.045, 2.042];
/** Función de distribución normal, invirtiendo normalInversa. */
function normalP(z) { let a = 0, b = 1; for (let k = 0; k < 50; k++) { const c = (a + b) / 2; if (normalInversa(c) < z) a = c; else b = c; } return (a + b) / 2; }

/**
 * Intervalo del 95 % remuestreando semillas: { n, valor, bajo, alto }. Con pocas semillas el remuestreo corriente se queda corto (con 8 cubre un 89 %), así que
 * se ensancha como pide la t de Student (percentil ampliado de Hesterberg). estadistico: función de un array (por defecto, la media).
 */
export function intervalo(valores, op = {}) {
  const { estadistico = media, repeticiones = 4000, semilla = 1 } = op, v = Array.from(valores).filter((x) => x - x === 0), n = v.length;
  if (n < 3) return { n, valor: n ? estadistico(v) : NaN, bajo: NaN, alto: NaN };
  const r = new Azar().sembrar(semilla, n, 0x0a03), m = new Float64Array(n), s = new Float64Array(repeticiones);
  for (let k = 0; k < repeticiones; k++) { for (let i = 0; i < n; i++) m[i] = v[r.entero(n)]; s[k] = estadistico(m); }
  const cola = normalP(-Math.sqrt(n / (n - 1)) * (T975[n - 2] || 1.96 + 2.4 / (n - 1))), o = ordenar(s);
  return { n, valor: estadistico(v), bajo: cuantilDe(o, cola), alto: cuantilDe(o, 1 - cola) };
}
/** p de dos colas de «la media de las diferencias es 0», cambiando signos al azar (todos los casos si n ≤ 12). Lo mínimo que puede salir con n semillas es 2/2ⁿ. */
export function pSignos(dif, op = {}) {
  const { repeticiones = 10000, semilla = 1 } = op, v = Array.from(dif).filter((x) => x - x === 0), n = v.length;
  if (n < 2) return NaN;
  let real = 0, k = 0;
  for (const x of v) real += x;
  real = Math.abs(real) * (1 - 1e-12);
  if (n <= 12) {
    const casos = 1 << n;
    for (let c = 0; c < casos; c++) { let s = 0; for (let i = 0; i < n; i++) s += (c >> i) & 1 ? v[i] : -v[i]; if (Math.abs(s) >= real) k++; }
    return k / casos;
  }
  const r = new Azar().sembrar(semilla, n, 0x0a04);
  for (let c = 0; c < repeticiones; c++) { let s = 0; for (let i = 0; i < n; i++) s += r.uniforme() < 0.5 ? v[i] : -v[i]; if (Math.abs(s) >= real) k++; }
  return (k + 1) / (repeticiones + 1);
}
/** Dos brazos con las MISMAS semillas en el mismo orden: diferencia b − a. */
export function emparejar(a, b, op = {}) {
  const d = [];
  for (let i = 0; i < Math.min(a.length, b.length); i++) { const x = b[i] - a[i]; if (x - x === 0) d.push(x); }
  return { ...intervalo(d, op), mediana: mediana(d), p: pSignos(d, op), aFavor: d.filter((x) => x > 0).length };
}
/** Corrección de Holm: las p ajustadas, en el mismo orden. Los NaN no cuentan como comparación. */
export function holm(p) {
  const o = p.map((x, i) => [x, i]).filter(([x]) => x === x).sort((a, b) => a[0] - b[0]), r = p.map(() => NaN);
  let m = 0;
  o.forEach(([x, i], k) => { m = Math.max(m, Math.min(1, x * (o.length - k))); r[i] = m; });
  return r;
}
/**
 * ¿Qué estrategias ganan al índice? ventajas: { etiqueta: [una por semilla] }. mejorMono: [la ventaja del mejor mono en cada semilla], opcional.
 * → [{ etiqueta, n, valor, bajo, alto, p, pHolm, superaMonos (su media pasa del percentil 95 del mejor mono), concluyente }], de mayor a menor.
 */
export function compararEstrategias(ventajas, op = {}) {
  const claves = Object.keys(ventajas), l = claves.map((k) => ({ etiqueta: k, ...intervalo(ventajas[k], op), p: pSignos(ventajas[k], op) })), h = holm(l.map((x) => x.p));
  const liston = op.mejorMono ? cuantilDe(ordenar(op.mejorMono), 0.95) : NaN;
  l.forEach((x, i) => { x.pHolm = h[i]; x.superaMonos = liston === liston ? x.valor > liston : null; x.concluyente = h[i] < 0.05 && x.superaMonos !== false; });
  return l.sort((a, b) => (b.valor === b.valor ? b.valor : -Infinity) - (a.valor === a.valor ? a.valor : -Infinity) || 0);
}
/** Semillas para ver una ventaja `delta` anual con potencia del 80 %, con riesgo propio `sigma` anual y `anios` útiles. No menos de las que pide Holm con `comparaciones`. */
export function semillasNecesarias(delta, sigma, anios, comparaciones = 1) {
  let minimo = 1, p = 1;                                  // p = 2/2ⁿ, lo mejor que puede dar pSignos
  while (p * comparaciones >= 0.05) { minimo++; p /= 2; }
  const x = 2.8 * sigma / delta;
  return Math.max(minimo, Math.ceil(x * x / anios));
}
