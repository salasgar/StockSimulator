// TOCÓN (tarea 04): órdenes de los fondos y de las propias empresas (recompras, ampliaciones, OPV) y del banco central.
import { CTA, K, F, MOTIVO, CONCEPTO } from '../contratos.js';
import { anadirOrden, mover } from '../libro.js';

export const PARAMETROS = [];
const LIQUIDATIVO_INICIAL = 10000;

/**
 * Los fondos nacen con un 0,5 % del mercado cada uno, cuyas participaciones son de la economía real: así siempre hay
 * valor liquidativo, aunque nadie más los compre. m.fondos.pendiente[f]: céntimos de reembolsos que esperan a que venda.
 */
export function crearInstitucional(m) {
  const { M, A } = m;
  m.fondos.pendiente = new Float64Array(F);
  m.nombre[M] = 'Fondo índice'; m.simbolo[M] = 'FIND';
  m.nombre[M + 1] = 'Fondo equiponderado'; m.simbolo[M + 1] = 'FEQU';
  let cap = 0, vivas = 0;
  for (let j = 0; j < M; j++) if (m.viva[j]) { cap += m.precio[j] * m.emitidas[j]; vivas++; }
  for (let f = 0; f < F; f++) {
    let valor = 0;
    for (let j = 0; j < M; j++) {
      if (!m.viva[j]) continue;
      const q = Math.floor(f === 0 ? 0.005 * m.emitidas[j] : Math.min(0.005 * cap / vivas / m.precio[j], 0.2 * m.emitidas[j]));
      m.pos[(CTA.FONDO_INDICE + f) * A + j] = q;
      valor += q * m.precio[j];
    }
    const n = Math.ceil(valor * 1.01 / LIQUIDATIVO_INICIAL);
    mover(m, CTA.REAL, CTA.FONDO_INDICE + f, n * LIQUIDATIVO_INICIAL - valor, CONCEPTO.INICIAL);
    m.precio[M + f] = LIQUIDATIVO_INICIAL;
    m.emitidas[M + f] = n;
    m.pos[CTA.REAL * A + M + f] = n;
  }
}

export function pasoInstitucional(m) {
  ordenesFondos(m);
  const { econ, precio } = m, T = K + m.N;
  for (let j = 0; j < m.M; j++) {
    if (!m.viva[j]) continue;
    if (econ.recompraQ[j] > 0) anadirOrden(m, T + j, j, econ.recompraQ[j], precio[j] * 1.02, 0.02, MOTIVO.RECOMPRA);
    if (econ.ampliacionQ[j] > 0) anadirOrden(m, T + j, j, -econ.ampliacionQ[j], Math.max(1, econ.ampliacionLim[j] || precio[j] * 0.9), 0.02, MOTIVO.AMPLIACION);
    if (econ.opvQ[j] > 0) anadirOrden(m, CTA.REAL, j, -Math.min(econ.opvQ[j], m.pos[CTA.REAL * m.A + j]), Math.max(1, econ.opvLim[j] || precio[j] * 0.9), 0.02, MOTIVO.OPV);
  }
  const qe = Math.floor(m.banca.qeCompra / precio[m.M]);
  if (qe > 0) anadirOrden(m, CTA.CENTRAL, m.M, qe, precio[m.M], 0.02, MOTIVO.CENTRAL);
}

/** Cada fondo mantiene un 1 % en caja: compra o vende la diferencia con su cartera teórica. */
function ordenesFondos(m) {
  const { M, A, precio } = m;
  let cap = 0, vivas = 0;
  for (let j = 0; j < M; j++) if (m.viva[j]) { cap += precio[j] * m.emitidas[j]; vivas++; }
  for (let f = 0; f < F; f++) {
    const t = CTA.FONDO_INDICE + f, b = t * A;
    let valor = m.saldo[t];
    for (let j = 0; j < M; j++) if (m.viva[j]) valor += m.pos[b + j] * precio[j];
    const invertido = Math.max(0, 0.99 * valor - m.fondos.pendiente[f]);
    let compras = 0;
    for (const signo of [-1, 1]) {
      for (let j = 0; j < M; j++) {
        if (!m.viva[j]) continue;
        const quiere = Math.floor(invertido * (f === 0 ? m.emitidas[j] / cap : 1 / vivas / precio[j]));
        let dif = quiere - m.pos[b + j];
        if (dif * signo <= 0 || Math.abs(dif) < 0.001 * quiere) continue;
        if (signo > 0) {
          dif = Math.min(dif, Math.floor((m.saldo[t] - compras) / (precio[j] * 1.025)));
          if (dif <= 0) continue;
          compras += dif * precio[j] * 1.025;
        }
        anadirOrden(m, t, j, dif, precio[j] * (1 + signo * 0.02), 0.02, MOTIVO.FONDO);
      }
    }
  }
}
