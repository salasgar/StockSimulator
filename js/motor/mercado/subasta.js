// TOCÓN (tarea 04): precio con impacto proporcional al desequilibrio; se casa lo que se puede y el creador pone el resto.
import { CTA } from '../contratos.js';
import { exp, acotar } from '../mates.js';
import { crearCreador, absorber } from './creador.js';
import { liquidar } from './liquidacion.js';

export const PARAMETROS = [];
export function crearSubastas(m) { crearCreador(m); }

/** Forma m.precio[a] y m.mercado.volumen[a] de cada empresa y liquida sus órdenes. Las de los fondos las ejecuta cierre.js. */
export function pasoSubastas(m) {
  const { libro: l, mercado } = m;
  for (let a = 0; a < m.M; a++) {
    mercado.volumen[a] = 0;
    if (!m.viva[a] || l.cabeza[a] < 0) continue;
    let B = 0, S = 0;
    for (let o = l.cabeza[a]; o >= 0; o = l.sig[o]) if (l.cant[o] > 0) B += l.cant[o]; else S -= l.cant[o];
    const x = acotar(0.02 * (B - S) / (B + S + 0.005 * m.emitidas[a]), -0.05, 0.05);
    const p = Math.max(1, Math.round(m.precio[a] * exp(x)));
    m.precio[a] = p;
    B = 0; S = 0;
    for (let o = l.cabeza[a]; o >= 0; o = l.sig[o]) if (entra(l, o, p)) { if (l.cant[o] > 0) B += l.cant[o]; else S -= l.cant[o]; }
    const pone = absorber(m, a, B - S, p);                    // > 0 vende el creador; < 0 compra
    const compras = Math.min(B, S + Math.max(0, pone)), ventas = Math.min(S, B + Math.max(0, -pone));
    prorratear(m, a, 1, B, compras, p);
    prorratear(m, a, -1, S, ventas, p);
    m.pos[CTA.CREADOR * m.A + a] += ventas - compras;
    mercado.volumen[a] = Math.max(compras, ventas);
  }
}
const entra = (l, o, p) => (l.cant[o] > 0 ? p <= l.pLim[o] : p >= l.pLim[o]);

/** Reparte `total` ejecuciones entre las órdenes del signo dado, en proporción y sin restos (por acumulado). */
function prorratear(m, a, signo, pedido, total, p) {
  const l = m.libro;
  let acum = 0, dado = 0;
  if (total > 0) for (let o = l.cabeza[a]; o >= 0; o = l.sig[o]) {
    if (l.cant[o] * signo <= 0 || !entra(l, o, p)) continue;
    acum += l.cant[o] * signo;
    const hasta = acum === pedido ? total : Math.floor(acum * total / pedido);
    if (hasta > dado) liquidar(m, o, a, hasta - dado, p);
    dado = hasta;
  }
}
