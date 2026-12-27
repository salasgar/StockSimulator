// El cierre del día: valor liquidativo de los fondos, suscripciones y reembolsos, patrimonios e índices.
import { CTA, F, K, CONCEPTO, SECTORES } from '../contratos.js';
import { mover } from '../libro.js';
import { anotarCompra, olvidarCompra } from './liquidacion.js';
import { anotarEjecuciones } from './ejecucion.js';

export const PARAMETROS = [];
const BASE = 1000;

/** m.mercado: volumen[A], previo[A] (cierre anterior) e índices: indGlobal, indTotal (con dividendos), indEqui, indSector[8]. */
export function crearCierre(m) {
  Object.assign(m.mercado, { indGlobal: BASE, indTotal: BASE, indEqui: BASE, indSector: new Float64Array(SECTORES.length).fill(BASE),
    capPrevia: new Float64Array(m.M), idPrevio: new Int32Array(m.M).fill(-1), capitalizacion: 0 });
  recordar(m);
}

export function pasoCierre(m) {
  valorarFondos(m);
  anotarEjecuciones(m);
  indices(m);
  const { N, A, pos, precio, maxCompra } = m;
  for (let i = 0; i < N; i++) {
    if (!m.vivo[i]) continue;
    const b = (K + i) * A, c = i * A;
    let s = m.saldo[K + i];
    for (let a = 0; a < A; a++) {
      const n = pos[b + a];
      if (n === 0) continue;
      s += n * precio[a];
      if (precio[a] > maxCompra[c + a]) maxCompra[c + a] = precio[a];
    }
    m.patr[i] = s;
  }
  recordar(m);
}

/** Las suscripciones y los reembolsos se hacen al valor liquidativo de hoy. Lo que el fondo no puede pagar queda pendiente: mañana venderá. */
function valorarFondos(m) {
  const { M, A, pos, saldo, precio, emitidas, libro: l } = m;
  for (let f = 0; f < F; f++) {
    const t = CTA.FONDO_INDICE + f, a = M + f;
    let v = saldo[t];
    for (let j = 0; j < M; j++) if (pos[t * A + j]) v += pos[t * A + j] * precio[j];
    const p = precio[a] = Math.max(1, Math.floor(v / emitidas[a]));   // a la baja: los picos son de los partícipes
    let pendiente = 0;
    m.mercado.volumen[a] = 0;
    for (const signo of [1, -1]) {                       // primero entra dinero y después sale
      for (let o = l.cabeza[a]; o >= 0; o = l.sig[o]) {
        if (l.cant[o] * signo <= 0) continue;
        const c = l.t[o], pide = signo > 0 ? l.cant[o] : Math.min(-l.cant[o], pos[c * A + a]), limite = c >= K ? m.lineaMargen[c - K] : 0;
        const puede = signo > 0 ? (c === CTA.CENTRAL ? pide : Math.floor((saldo[c] + limite) / p)) : Math.floor(Math.max(0, saldo[t]) / p);
        const q = Math.max(0, Math.min(pide, puede));
        if (signo < 0) pendiente += (pide - q) * p;
        if (q === 0) continue;
        if (signo > 0 && c >= K) anotarCompra(m, c - K, a, q, p);
        if (signo > 0) mover(m, c, t, q * p, CONCEPTO.FONDO); else mover(m, t, c, q * p, CONCEPTO.FONDO);
        pos[c * A + a] += signo * q;
        emitidas[a] += signo * q;
        l.ejec[o] = signo * q;
        m.mercado.volumen[a] += q;
        if (signo < 0 && c >= K && pos[c * A + a] === 0) olvidarCompra(m, c - K, a);
      }
    }
    m.fondos.pendiente[f] = pendiente;
  }
}

/** Índices encadenados: rentabilidad del día ponderada con la capitalización de ayer. Una quebrada cuenta como −100 %. */
function indices(m) {
  const { M, precio, econ, mercado: k } = m, S = SECTORES.length;
  let cap = 0, gana = 0, total = 0, equi = 0, n = 0;
  const cs = new Float64Array(S), gs = new Float64Array(S);
  for (let j = 0; j < M; j++) {
    const c = k.capPrevia[j];
    if (!(c > 0)) continue;
    const sigue = m.viva[j] && m.idEmp[j] === k.idPrevio[j], r = sigue ? precio[j] / k.previo[j] - 1 : -1, s = k.sectorPrevio[j];
    cap += c; gana += c * r; total += c * r + (sigue ? econ.divHoy[j] : 0); equi += r; n++;
    cs[s] += c; gs[s] += c * r;
  }
  if (cap > 0) {
    k.indGlobal *= 1 + gana / cap; k.indTotal *= 1 + total / cap; k.indEqui *= 1 + equi / n;
    for (let s = 0; s < S; s++) if (cs[s] > 0) k.indSector[s] *= 1 + gs[s] / cs[s];
  }
}
function recordar(m) {
  const { mercado: k } = m;
  k.previo.set(m.precio);
  k.capitalizacion = 0;
  if (!k.sectorPrevio) k.sectorPrevio = new Uint8Array(m.M);
  for (let j = 0; j < m.M; j++) {
    k.capPrevia[j] = m.viva[j] ? m.precio[j] * m.emitidas[j] : 0;
    k.idPrevio[j] = m.viva[j] ? m.idEmp[j] : -1;
    k.sectorPrevio[j] = m.sector[j];
    k.capitalizacion += k.capPrevia[j];
  }
}
