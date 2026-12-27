// Rentabilidad de la cartera de cada inversor, al final de cada día: lo que han ganado sus acciones y participaciones (con dividendos),
// sin sueldo, gastos, intereses del efectivo, biparticiones ni entradas. Se mide con las posiciones de ANTES de la subasta de hoy: lo
// comprado hoy se pagó al precio de hoy y no ha ganado nada todavía (si no, quien compra lo que sube se llevaría una subida que no ganó).
// m.evol.rTrim y m.evol.rAnio son sumas exponenciales de unos 63 y 252 días. Solo se calcula si hay moda (la usa moda/moda.js).
import { K, HIST_DIAS } from '../contratos.js';

const TRIM = 63, ANIO = 252;

export function crearCartera(m) {
  Object.assign(m.evol, { rTrim: new Float32Array(m.N), rAnio: new Float32Array(m.N), wAyer: new Float64Array(m.N) });
}

export function pasoCartera(m) {
  if (!(m.p['moda.F'] > 0)) return;
  const { A, M, N, pos, precio, libro: l, hist, evol: v } = m, div = m.econ && m.econ.divHoy;
  const t = m.tmp.cartera || (m.tmp.cartera = { gana: new Float64Array(A), g: new Float64Array(N) }), { gana, g } = t;
  for (let a = 0; a < A; a++) {
    const antes = hist.cierre[a * 2 * HIST_DIAS + hist.k], cotiza = a >= M || m.viva[a];
    gana[a] = cotiza && antes === antes ? precio[a] - antes : 0;
    if (cotiza && a < M && div && div[a] > 0 && m.emitidas[a] > 0) gana[a] += div[a] / m.emitidas[a];
  }
  g.fill(0);
  for (let o = 0; o < l.n; o++) {
    const c = l.t[o] - K;
    if (c >= 0 && c < N && l.ejec[o]) g[c] -= l.ejec[o] * gana[l.a[o]];
  }
  for (let i = 0; i < N; i++) {
    if (!m.vivo[i]) continue;
    const b = (K + i) * A, w = v.wAyer[i];
    let s = g[i];
    for (let a = 0; a < A; a++) if (pos[b + a] !== 0) s += pos[b + a] * gana[a];
    if (m.deriv) s += m.deriv.gana[i];
    const r = w > 0 ? s / w : 0;
    v.rTrim[i] = v.rTrim[i] * (1 - 1 / TRIM) + r;
    v.rAnio[i] = v.rAnio[i] * (1 - 1 / ANIO) + r;
    v.wAyer[i] = m.patr[i];
  }
}

/** Al nacer: la hija hereda las cifras de su madre; quien entra de fuera empieza de cero. */
export function heredarCartera(m, h, madre) {
  const v = m.evol;
  v.rTrim[h] = madre >= 0 ? v.rTrim[madre] : 0;
  v.rAnio[h] = madre >= 0 ? v.rAnio[madre] : 0;
  v.wAyer[h] = m.patr[h];
  if (madre >= 0) v.wAyer[madre] = m.patr[madre];
}
