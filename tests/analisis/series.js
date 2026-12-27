// Series de resultado conocido para probar el análisis.
import { Azar } from '../../js/motor/azar.js';
import { exp } from '../../js/motor/mates.js';

/** Paseo gaussiano: ni colas, ni memoria, ni agrupación de volatilidad. */
export function paseo(semilla, dias, vol = 0.17, deriva = 0.0003) {
  const r = new Azar().sembrar(semilla, 7), p = new Float64Array(dias).fill(100);
  for (let t = 1; t < dias; t++) p[t] = p[t - 1] * exp(deriva + vol / Math.sqrt(252) * r.normal());
  return p;
}
/** GARCH(1,1) asimétrico con innovaciones t: tiene colas, agrupación de volatilidad y efecto apalancamiento. */
export function garch(semilla, dias, { vol = 0.17, a = 0.03, g = 0.10, b = 0.91, gl = 6, deriva = 0.0003 } = {}) {
  const r = new Azar().sembrar(semilla, 7), p = new Float64Array(dias).fill(100), v0 = vol * vol / 252, w = v0 * (1 - a - g / 2 - b);
  for (let t = 1, h = v0; t < dias; t++) { const e = Math.sqrt(h) * r.student(gl); p[t] = p[t - 1] * exp(deriva + e); h = w + (a + (e < 0 ? g : 0)) * e * e + b * h; }
  return p;
}
/** Recta entre puntos [día, valor]. */
export function poligonal(...puntos) {
  const p = new Float64Array(puntos[puntos.length - 1][0] + 1);
  for (let k = 1; k < puntos.length; k++) { const [a, x] = puntos[k - 1], [b, y] = puntos[k]; for (let t = a; t <= b; t++) p[t] = x + (y - x) * (t - a) / (b - a); }
  return p;
}
export const cte = (n, x) => new Float64Array(n).fill(x);
/** Entrada del análisis completa y neutra; se cambia lo que haga falta. */
export function entrada(global, mas = {}) {
  const n = global.length;
  return { desde: 0, dias: n, diasPorAnio: 252, global, total: global, equi: global, sectores: {}, capitalizacion: Float64Array.from(global, (x) => x * 1e6), volumen: Float64Array.from(global, (x) => x * 1e6 / 252),
    per: cte(n, 16), volatilidad: cte(n, 0.17), concentracion: cte(n, 0.2), amplitud: cte(n, 0.5), valorR: cte(n, 1e8), valorN: cte(n, 1e8), tipo: cte(n, 0.03), precios: cte(n, 1), inflacion: cte(n, 0),
    creditoMargen: cte(n, 1e6), grupos: [], estrategias: [], compras: {}, ventas: {}, sucesos: [], ...mas };
}
/** Fondo de una estrategia a partir de su patrimonio inicial, sus rentabilidades y sus flujos. */
export function fondo(etiqueta, inicial, rent, { flujo, mutaEntra, mutaSale, muertes, inversores = 100, familia = 'azar' } = {}) {
  const n = rent.length, W = new Float64Array(n), F = flujo || cte(n, 0);
  W[0] = inicial;
  for (let t = 1; t < n; t++) W[t] = W[t - 1] * (1 + rent[t]) + F[t];
  return { etiqueta, familia, patrimonio: W, rentNeta: Float64Array.from(rent), rentBruta: Float64Array.from(rent), flujo: F, mutaEntra: mutaEntra || cte(n, 0), mutaSale: mutaSale || cte(n, 0),
    costes: cte(n, 0), nacimientos: cte(n, 0), muertes: muertes || cte(n, 0), inversores: cte(n, inversores) };
}
