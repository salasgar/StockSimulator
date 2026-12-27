// Órdenes que no salen de ningún inversor: las de los dos fondos, las de las empresas sobre sus propias acciones (recompras,
// ampliaciones y salidas a bolsa) y las del banco central.
import { CTA, K, F, MOTIVO, CONCEPTO, DIAS_MES } from '../contratos.js';
import { anadirOrden, mover, cuentaEmpresa } from '../libro.js';
import { exp } from '../mates.js';
import { tope } from './ejecucion.js';
import { cotizacion } from './opinion.js';

export const PARAMETROS = [
  { clave: 'fondos.gastoIndice', nombre: 'Gasto del fondo índice', ayuda: 'Parte del fondo que cobra el banco cada año por gestionarlo', defecto: 0.001, min: 0, max: 0.03, cambio: 'nada', avanzado: true },
  { clave: 'fondos.gastoEqui', nombre: 'Gasto del fondo equiponderado', ayuda: 'Parte del fondo que cobra el banco cada año por gestionarlo', defecto: 0.0025, min: 0, max: 0.03, cambio: 'nada', avanzado: true },
];
const LIQUIDATIVO_INICIAL = 10000;
const EN_CAJA = 0.01;                    // parte del fondo que se queda en efectivo
const TOLERANCIA = [0.02, 0.2];          // desvío de una posición que obliga a reajustarla: el equiponderado, si no, operaría a diario
const DELTA = 0.02, PARTE_FONDO = [1, 0.25], PARTE_COLOCAR = 0.25, PARTE_NUEVAS = 0.05;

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
  const { econ, precio } = m, T = K + m.N;
  // antes que las de los fondos, que hoy mismo invierten lo que les entra
  const qe = Math.floor(m.banca.qeCompra / precio[m.M]);
  if (qe > 0) anadirOrden(m, CTA.CENTRAL, m.M, qe, precio[m.M], DELTA, MOTIVO.CENTRAL);
  let cap = 0, vivas = 0;
  for (let j = 0; j < m.M; j++) if (m.viva[j]) { cap += precio[j] * flotante(m, j); vivas++; }
  for (let f = 0; f < F; f++) ordenesFondo(m, f, cap, vivas);
  for (let j = 0; j < m.M; j++) {
    if (!m.viva[j]) continue;
    if (econ.recompraQ[j] > 0) {         // no recompra a crédito
      const lim = precio[j] * cotiza(m, j) * (1 + DELTA), paga = Math.floor(Math.max(0, m.saldo[cuentaEmpresa(m, j)]) / (lim * 1.02));
      anadirOrden(m, T + j, j, Math.min(econ.recompraQ[j], paga), lim, DELTA, MOTIVO.RECOMPRA);
    }
    colocar(m, T + j, j, econ.ampliacionQ[j], econ.ampliacionLim[j], MOTIVO.AMPLIACION);
    colocar(m, CTA.REAL, j, Math.min(econ.opvQ[j], m.pos[CTA.REAL * m.A + j]), econ.opvLim[j], MOTIVO.OPV);
  }
}

/** Céntimos que hoy entran (> 0) o salen del fondo f si se cumplen todas las órdenes que tiene puestas. */
function entradas(m, f) {
  const { libro: l, A, pos } = m, a = m.M + f;
  let x = 0;
  for (let o = l.cabeza[a]; o >= 0; o = l.sig[o]) x += l.cant[o] > 0 ? l.cant[o] : -Math.min(-l.cant[o], pos[l.t[o] * A + a]);
  return x * m.precio[a];
}

/** Lo que la noticia de hoy ha movido la cotización del creador. */
function cotiza(m, j) { return exp(cotizacion(m, j)); }

/**
 * Acciones que se pueden comprar: las que la economía real aún no ha vendido no cuentan. Los índices de verdad pesan así desde 2002-2005: si no, el
 * fondo querría comprar de una empresa recién salida más de lo que hay en el mercado, y la dispararía.
 */
function flotante(m, j) { return m.emitidas[j] - m.pos[CTA.REAL * m.A + j]; }

/** Acciones nuevas: a trozos, como mucho un 5 % de la empresa al día. Sin precio mínimo, con un 10 % de descuento y al paso del mercado. */
function colocar(m, cuenta, j, quedan, limite, motivo) {
  if (!(quedan > 0)) return;
  const p = m.precio[j], q = Math.min(quedan, Math.ceil(PARTE_NUEVAS * m.emitidas[j]), limite > 0 ? Infinity : tope(m, j, PARTE_COLOCAR));
  anadirOrden(m, cuenta, j, -q, limite > 0 ? limite : Math.max(1, p * 0.9), DELTA, motivo);
}

/**
 * Un fondo invierte (o desinvierte) lo que entra y sale en proporción a su cartera teórica, hoy mismo: las órdenes de sus partícipes
 * llegan antes de la subasta, y él compra y vende en ella al mismo precio con el que se calcula su valor liquidativo. Solo corrige las posiciones que
 * se han desviado más de su tolerancia. Una vez al mes paga su gasto al banco.
 */
function ordenesFondo(m, f, cap, vivas) {
  const { M, A, precio, saldo } = m, t = CTA.FONDO_INDICE + f, b = t * A;
  let V = 0;
  for (let j = 0; j < M; j++) if (m.viva[j]) V += m.pos[b + j] * precio[j];
  if (m.dia % DIAS_MES === 0) {
    const gasto = Math.floor((saldo[t] + V) * m.p[f === 0 ? 'fondos.gastoIndice' : 'fondos.gastoEqui'] / 12);
    mover(m, t, CTA.BANCO, Math.min(gasto, Math.max(0, saldo[t])), CONCEPTO.GASTO_FONDO);
  }
  const hoy = entradas(m, f), pendiente = Math.max(0, m.fondos.pendiente[f] - Math.max(0, -hoy)), invertido = Math.max(0, (1 - EN_CAJA) * (saldo[t] + V + hoy) - pendiente);
  let flujo = invertido - V;
  if (pendiente === 0 && Math.abs(flujo) < EN_CAJA / 2 * invertido) flujo = 0;
  let libre = Math.max(0, saldo[t] + hoy - pendiente);
  for (const signo of [-1, 1]) {
    for (let j = 0; j < M; j++) {
      if (!m.viva[j]) continue;
      const w = f === 0 ? precio[j] * flotante(m, j) / cap : flotante(m, j) / m.emitidas[j] / vivas, desvio = m.pos[b + j] * precio[j] - V * w;
      const dif = flujo * w - (Math.abs(desvio) > TOLERANCIA[f] * V * w ? desvio : 0);
      if (dif * signo <= 0) continue;
      const lim = precio[j] * cotiza(m, j) * (1 + signo * 2 * DELTA);     // no opina: la orden va entera hasta un 2 % más allá de la cotización de hoy
      let q = Math.min(Math.floor(Math.abs(dif) / precio[j]), tope(m, j, PARTE_FONDO[f]));
      if (signo < 0) q = Math.min(q, m.pos[b + j]);
      else { q = Math.min(q, Math.floor(libre / (lim * 1.01))); libre -= Math.max(0, q) * lim * 1.01; }
      if (q > 0) anadirOrden(m, t, j, signo * q, lim, DELTA, MOTIVO.FONDO);
    }
  }
}
