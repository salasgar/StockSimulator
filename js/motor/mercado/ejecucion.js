// TOCÓN (tarea 04): de pesos deseados a órdenes. Primero ventas; las compras, hasta donde llega la caja.
import { K, MOTIVO, IND, IND_N } from '../contratos.js';
import { anadirOrden } from '../libro.js';

export const PARAMETROS = [];

export function pesosAOrdenes(m, i, yo, salida) {
  const { A, M, macro, p } = m, { gc } = yo, t = K + i;
  const reserva = gc.colchon * p['banco.gasto'] * macro.L / 12;
  const invertible = Math.max(0, yo.patrimonio - reserva), minimo = gc.banda * invertible / Math.max(1, gc.n);
  const delta = gc.prisa, costes = 1 + p['mercado.comision'] + p['mercado.horquilla'] + 0.0005;
  let caja = yo.caja + m.lineaMargen[i] - reserva;
  let pide = 0, necesita = caja < 0 ? -caja : 0;
  for (let a = 0; a < A; a++) {
    const w = salida.peso[a];
    if (w !== w || (a < M && !m.viva[a])) continue;
    const dif = w * invertible - yo.acciones[a] * m.precio[a];
    if (dif > minimo) { pide += dif; continue; }
    if (dif >= 0 || (-dif < minimo && w > 0)) continue;
    const q = w > 0 ? Math.min(yo.acciones[a], Math.ceil(-dif / m.precio[a])) : yo.acciones[a];
    vender(m, t, a, tope(m, a, q), salida, delta, salida.motivo[a]);
    necesita -= q * m.precio[a];
  }
  if (necesita > 0 && yo.caja < 0) {      // en números rojos y la estrategia no vende: un poco de cada cosa
    let valor = 0;
    for (let a = 0; a < A; a++) valor += yo.acciones[a] * m.precio[a];
    const parte = Math.min(1, necesita / valor);
    for (let a = 0; a < A; a++) if (yo.acciones[a] && salida.peso[a] !== salida.peso[a]) vender(m, t, a, Math.ceil(yo.acciones[a] * parte), salida, delta, MOTIVO.GASTO);
  }
  if (!(caja > 0) || !(pide > 0)) return;
  const f = Math.min(1, caja / (pide * costes * (1 + delta)));
  for (let a = 0; a < A; a++) {
    const w = salida.peso[a];
    if (w !== w || (a < M && !m.viva[a])) continue;
    const dif = w * invertible - yo.acciones[a] * m.precio[a];
    if (dif <= minimo) continue;
    const q = tope(m, a, Math.floor(dif * f / m.precio[a]));
    const lim = salida.limite[a];
    if (q > 0) anadirOrden(m, t, a, q, lim > 0 ? Math.min(lim, m.precio[a] * (1 + delta)) : m.precio[a] * (1 + delta), delta, salida.motivo[a]);
  }
}
function vender(m, t, a, q, salida, delta, motivo) {
  if (q > 0) anadirOrden(m, t, a, -q, m.precio[a] * (1 - delta), delta, motivo);
}
/** Ninguna orden pasa del 10 % del volumen medio (con un suelo del 0,02 % de las acciones). Los fondos no tienen tope. */
function tope(m, a, q) {
  return a >= m.M ? q : Math.min(q, Math.max(1, Math.floor(0.1 * m.ind[a * IND_N + IND.VOLUMEN63]), Math.floor(0.0002 * m.emitidas[a])));
}
