// Una subasta al día por empresa: el precio único que iguala compras y ventas (doc. 1, 1.4). Con x = ln(precio), cada orden es
// una rampa: entera hasta un δ de su límite y nada a partir de él. El creador de mercado añade su curva.
import { CTA, K, FLUJO } from '../contratos.js';
import { azar } from '../azar.js';
import { exp, ln } from '../mates.js';
import { mesa } from '../mundo.js';
import { crearCreador, abrirCreador, curva, limites, recordarCruce, aprender } from './creador.js';
import { liquidar } from './liquidacion.js';

export const PARAMETROS = [];
export function crearSubastas(m) { crearCreador(m); }

/** El precio no se mueve más de esto en un día (en logaritmo). */
export const BANDA = 0.25;
/** La mesa de derivados puede vender acciones que no tiene, hasta esta parte de la empresa. */
const CORTO = 0.02;
const NADA = 0.5;             // un desequilibrio de menos de media acción es equilibrio

/**
 * Precio de cruce: el x MÁS CERCANO a ref, dentro de [min, max], que deja f(x) = 0. f es no creciente (demanda menos oferta).
 * Ojo con los tramos planos: si f(ref) ya es 0 el precio es ref, aunque haya un intervalo entero de precios que también
 * valgan; y si no, se busca el borde más cercano del tramo. Una bisección corriente se iría al extremo de la banda.
 */
export function cruzar(f, ref, min, max, paso, precision) {
  let x = ref < min ? min : ref > max ? max : ref;
  const f0 = f(x);
  if (f0 >= -NADA && f0 <= NADA) return x;
  const sube = f0 > 0;
  let dentro = x, h = paso;                                      // `dentro`: aún falta o sobra; se busca el primero que ya no
  for (;;) {
    x = sube ? Math.min(max, dentro + h) : Math.max(min, dentro - h);
    const v = f(x);
    if (sube ? v <= NADA : v >= -NADA) break;
    if (x === (sube ? max : min)) return x;
    dentro = x; h *= 2;
  }
  let fuera = x;
  while (fuera - dentro > precision || dentro - fuera > precision) {
    const medio = (dentro + fuera) / 2, v = f(medio);
    if (sube ? v <= NADA : v >= -NADA) fuera = medio; else dentro = medio;
  }
  return fuera;
}

/** Copia las órdenes de las empresas a trozos seguidos: q (con signo), lim = ln(límite), inv = ±1/δ. Nadie vende más de lo que tiene, salvo la mesa de derivados. */
function cargar(m) {
  const { M, A, pos, libro: l } = m, T = K + m.N, corta = m.deriv ? mesa(m) : -1;
  let b = m.tmp.ordenes;
  if (!b || b.cap < l.n) {
    const cap = Math.max(1024, 2 * l.n);
    b = m.tmp.ordenes = { cap, o: new Int32Array(cap), q: new Float64Array(cap), lim: new Float64Array(cap), inv: new Float64Array(cap),
      hecho: new Float64Array(cap), desde: new Int32Array(M + 1), vendido: new Float64Array(T) };
  }
  let n = 0;
  for (let a = 0; a < M; a++) {
    b.desde[a] = n;
    if (!m.viva[a]) continue;
    for (let o = l.cabeza[a]; o >= 0; o = l.sig[o]) {
      const t = l.t[o];
      let q = l.cant[o];
      if (q < 0 && t < T) { q = -Math.max(0, Math.min(-q, pos[t * A + a] - b.vendido[t] + (t === corta ? Math.floor(CORTO * m.emitidas[a]) : 0))); b.vendido[t] -= q; if (q === 0) continue; }
      b.o[n] = o; b.q[n] = q; b.lim[n] = ln(l.pLim[o]); b.inv[n] = (q > 0 ? 1 : -1) / l.delta[o]; n++;
    }
    for (let k = b.desde[a]; k < n; k++) if (b.q[k] < 0 && l.t[b.o[k]] < T) b.vendido[l.t[b.o[k]]] = 0;
  }
  b.desde[M] = n;
  return b;
}

/** Forma m.precio[a] y m.mercado.volumen[a] de cada empresa y liquida sus órdenes. Las de los fondos las ejecuta cierre.js. */
export function pasoSubastas(m) {
  const { M, precio, mercado } = m, q = abrirCreador(m), b = cargar(m);
  const rentab = m.tmp.rentab || (m.tmp.rentab = new Float64Array(M));
  const { desde, lim, inv, q: cant } = b;
  let j = 0;
  const f = (x) => {
    let d = curva(q, j, x);
    for (let k = desde[j], fin = desde[j + 1]; k < fin; k++) {
      const z = (lim[k] - x) * inv[k];
      if (z > 0) d += z < 1 ? cant[k] * z : cant[k];
    }
    return d;
  };
  const buscar = (precision) => { const l0 = ln(precio[j]); return cruzar(f, q.ref[j] + q.comun * q.peso[j], l0 - BANDA, l0 + BANDA, 0.5 * q.s[j], precision); };

  // Inferencia: cuatro cruces en vacío. Lo que se mueven todas a la vez, el creador lo atribuye a una causa común.
  const rho = m.p['creador.activo'] ? m.p['creador.rho'] : 0;
  for (let v = 0; v < 4 && rho > 0; v++) {
    let s = 0, w = 0;
    for (j = 0; j < M; j++) {
      if (!m.viva[j]) continue;
      const c = precio[j] * m.emitidas[j];
      s += c * (buscar(1e-4) - q.ref[j]); w += c;
    }
    q.comun = rho * s / w;
  }

  let antes = 0, gana = 0;
  const primera = m.dia % M;               // la caja del creador se gasta por orden: que no sea siempre el mismo
  for (let v = 0; v < M; v++) {
    j = (primera + v) % M;
    rentab[j] = 0; mercado.volumen[j] = 0;
    if (!m.viva[j]) continue;
    limites(m, j, precio[j]);
    const p0 = precio[j], p = Math.max(1, Math.round(exp(buscar(1e-6)))), volumen = ejecutar(m, b, j, p);
    if (volumen > 0) precio[j] = p;        // sin operaciones no hay precio nuevo
    const x = ln(precio[j]);
    rentab[j] = x - ln(p0);
    mercado.volumen[j] = volumen;
    antes += p0 * m.emitidas[j]; gana += (precio[j] - p0) * m.emitidas[j];
    recordarCruce(m, j, x, rentab[j], volumen);
  }
  aprender(m, rentab, antes > 0 ? ln(1 + gana / antes) : 0);
}

/** Ejecuta las órdenes de j al precio p. Lo que no casa lo pone el creador; si no le cabe, se recorta el lado que sobra. */
function ejecutar(m, b, j, p) {
  const x = ln(p), ini = b.desde[j], fin = b.desde[j + 1], { hecho } = b, q = m.tmp.creador;
  let compras = 0, ventas = 0;
  for (let k = ini; k < fin; k++) {
    const z = (b.lim[k] - x) * b.inv[k], n = z <= 0 ? 0 : Math.floor(Math.abs(b.q[k]) * (z < 1 ? z : 1) + 1e-9);
    hecho[k] = n;
    if (b.q[k] > 0) compras += n; else ventas += n;
  }
  limites(m, j, p);
  if (compras - ventas > q.vende[j]) compras -= recortar(m, b, ini, fin, 1, compras - ventas - q.vende[j]);
  else if (ventas - compras > q.compra[j]) ventas -= recortar(m, b, ini, fin, -1, ventas - compras - q.compra[j]);
  for (let k = ini; k < fin; k++) if (hecho[k] > 0) liquidar(m, b.o[k], j, hecho[k], p);
  m.pos[CTA.CREADOR * m.A + j] += ventas - compras;
  return Math.max(compras, ventas);
}

/** Quita `sobra` acciones a las órdenes del signo dado, empezando por una al azar. */
function recortar(m, b, ini, fin, signo, sobra) {
  const n = fin - ini, primera = azar(m, FLUJO.MERCADO).entero(n), total = sobra;
  for (let v = 0; v < n && sobra > 0; v++) {
    const k = ini + (primera + v) % n;
    if (b.q[k] * signo <= 0) continue;
    const c = Math.min(sobra, b.hecho[k]);
    b.hecho[k] -= c; sobra -= c;
  }
  return total - sobra;
}
