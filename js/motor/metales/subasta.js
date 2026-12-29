// La subasta diaria de cada metal (reparto/diseno/5-oro-plata.md, 2.3). Como la de las acciones, cada orden es una rampa; en lugar del creador de mercado
// está fuera, con su curva: compra cuando está barato y vende cuando está caro, y reacciona entera cada día. El metal cotiza todos los días, aunque aquí
// nadie opere: entonces el precio es el que deja a fuera conforme. Fuera es la contrapartida (CTA.REAL): cobra a quien compra y paga a quien vende.
import { CTA, K, CONCEPTO } from '../contratos.js';
import { mezcla } from '../azar.js';
import { exp, ln } from '../mates.js';
import { mover } from '../libro.js';
import { cruzar, BANDA } from '../mercado/subasta.js';
import { anotarCompra, olvidarCompra } from '../mercado/liquidacion.js';
import { fuera, sinOperar } from './precio.js';

const PASO = 0.005, PRECISION = 1e-6;

/** Después de las subastas de las acciones y antes del cierre: precio, volumen y liquidación de cada metal. */
export function subastaMetales(m) {
  const mt = m.metal;
  for (let g = 0; g < mt.G; g++) subasta(m, g);
}

/** Copia las órdenes del metal: q con signo (nadie vende más de lo que tiene), lim = ln(límite), inv = ±1/δ. */
function cargar(m, a) {
  const { A, pos, libro: l } = m, T = K + m.N;
  let b = m.tmp.ordenesMetal;
  if (!b) b = m.tmp.ordenesMetal = { cap: 0, vendido: new Float64Array(T) };
  let n = 0;
  for (let o = l.cabeza[a]; o >= 0; o = l.sig[o]) n++;
  if (b.cap < n) {
    const cap = Math.max(256, 2 * n);
    Object.assign(b, { cap, o: new Int32Array(cap), q: new Float64Array(cap), lim: new Float64Array(cap), inv: new Float64Array(cap), hecho: new Float64Array(cap) });
  }
  n = 0;
  for (let o = l.cabeza[a]; o >= 0; o = l.sig[o]) {
    const t = l.t[o];
    let q = l.cant[o];
    if (q < 0) { q = -Math.max(0, Math.min(-q, pos[t * A + a] - b.vendido[t])); b.vendido[t] -= q; if (q === 0) continue; }
    b.o[n] = o; b.q[n] = q; b.lim[n] = ln(l.pLim[o]); b.inv[n] = (q > 0 ? 1 : -1) / l.delta[o]; n++;
  }
  for (let k = 0; k < n; k++) b.vendido[l.t[b.o[k]]] = 0;
  b.n = n;
  return b;
}

function subasta(m, g) {
  const mt = m.metal, a = mt.a[g], { A, pos } = m, fila = CTA.REAL * A + a, tiene = pos[fila], b = cargar(m, a), { n, q, lim, inv } = b;
  const f = (x) => {
    let d = fuera(m, g, x, tiene);
    for (let k = 0; k < n; k++) {
      const z = (lim[k] - x) * inv[k];
      if (z > 0) d += z < 1 ? q[k] * z : q[k];
    }
    return d;
  };
  const l0 = ln(m.precio[a]), min = l0 - BANDA, max = l0 + BANDA, x = cruzar(f, sinOperar(m, g, tiene), min, max, PASO, PRECISION);
  const p = Math.max(1, Math.round(exp(x))), xp = ln(p);
  let compras = 0, ventas = 0;
  for (let k = 0; k < n; k++) {
    const z = (lim[k] - xp) * inv[k], h = z <= 0 ? 0 : Math.floor(Math.abs(q[k]) * (z < 1 ? z : 1) + 1e-9);
    b.hecho[k] = h;
    if (q[k] > 0) compras += h; else ventas += h;
  }
  // fuera pone lo que falte. Dentro de la banda, su curva ya ha dado el precio: lo absorbe. En el borde, solo lo que quiera a ese precio. Y nunca vende lo que no tiene
  const borde = x <= min || x >= max, quiere = fuera(m, g, x, tiene);
  const vende = Math.min(tiene, borde ? Math.max(0, Math.floor(-quiere)) : Infinity), compra = borde ? Math.max(0, Math.floor(quiere)) : Infinity;
  if (compras - ventas > vende) compras -= recortar(m, b, a, 1, compras - ventas - vende);
  else if (ventas - compras > compra) ventas -= recortar(m, b, a, -1, ventas - compras - compra);
  for (let k = 0; k < n; k++) if (b.hecho[k] > 0) liquidar(m, b.o[k], a, b.hecho[k], p);
  pos[fila] += ventas - compras;
  m.precio[a] = p;
  m.mercado.volumen[a] = Math.max(compras, ventas);
  mt.hoy.fuera[g] = compras - ventas;
}

/** Quita `sobra` onzas a las órdenes del signo dado, empezando por una que no gasta sorteos de nadie (ni los de las acciones ni las noticias del metal). */
function recortar(m, b, a, signo, sobra) {
  const { n } = b, primera = mezcla(m.semilla, m.sorteo, m.dia, a, 0x0b02) % n, total = sobra;
  for (let v = 0; v < n && sobra > 0; v++) {
    const k = (primera + v) % n;
    if (b.q[k] * signo <= 0) continue;
    const c = Math.min(sobra, b.hecho[k]);
    b.hecho[k] -= c; sobra -= c;
  }
  return total - sobra;
}

/** Ejecuta q onzas de la orden o al precio p: el importe, a o de fuera; la comisión, al banco; la media horquilla del metal, a fuera. */
function liquidar(m, o, a, q, p) {
  const l = m.libro, t = l.t[o], compra = l.cant[o] > 0, importe = q * p, fila = t * m.A + a;
  l.ejec[o] = compra ? q : -q;
  if (compra) mover(m, t, CTA.REAL, importe, CONCEPTO.COMPRAVENTA); else mover(m, CTA.REAL, t, importe, CONCEPTO.COMPRAVENTA);
  mover(m, t, CTA.BANCO, Math.floor(importe * m.p['mercado.comision']), CONCEPTO.COMISION);
  mover(m, t, CTA.REAL, Math.floor(importe * m.p['metales.horquilla']), CONCEPTO.HORQUILLA);
  const inversor = t >= K && t < K + m.N;
  if (compra && inversor) anotarCompra(m, t - K, a, q, p);
  m.pos[fila] += compra ? q : -q;
  if (!compra && inversor && m.pos[fila] === 0) olvidarCompra(m, t - K, a);
}
