// Lo que cambia la lista de empresas o el número de acciones: quiebras, salidas a bolsa, ampliaciones de capital y splits.
import { SECTORES, FUND, FUND_N, FLUJO, CONCEPTO, CTA, K as INST, DIAS_ANIO, DIAS_MES, SUCESO } from '../contratos.js';
import { azar } from '../azar.js';
import { mover, cuentaEmpresa, anotarSuceso } from '../libro.js';
import { bajaEmpresa, iniciarHistoria, ajustarPorSplit } from '../mundo.js';
import { crearValor, pasoValor } from './valor.js';
import { bautizar, dotarEmpresa, caliente } from './empresas.js';
import { competencia, ponerEsperado, PALANCA, CAJA_MINIMA, exp, ln, acotar } from './comun.js';

export const PARAMETROS = [
  { clave: 'empresas.quiebras', nombre: 'Quiebras', ayuda: 'La empresa que debe más de lo que tiene, o que lleva un año pidiendo prestado para pagar intereses, desaparece y sus acciones valen 0. Apagado: los acreedores le perdonan la deuda', defecto: true, cambio: 'nada' },
  { clave: 'empresas.opv', nombre: 'Salidas a bolsa', ayuda: 'Salen a cotizar empresas nuevas, más cuanto más cara está la bolsa', defecto: true, cambio: 'nada' },
  { clave: 'empresas.tasaOpv', nombre: 'Frecuencia de las salidas a bolsa', ayuda: 'Empresas nuevas al año, en partes de las que cotizan, con la bolsa a su precio habitual', defecto: 0.012, min: 0, max: 0.2, cambio: 'nada', avanzado: true },
  { clave: 'empresas.ampliaciones', nombre: 'Ampliaciones de capital', ayuda: 'Las empresas emiten acciones cuando deben demasiado o cuando su acción está por las nubes', defecto: true, cambio: 'nada' },
  { clave: 'empresas.splits', nombre: 'Splits', ayuda: 'Una acción de más de 500 € se parte en 10, y 10 de menos de 2 € se juntan en una', defecto: true, cambio: 'nada', avanzado: true },
];
const PERDIDA_BANCO = 0.55;                          // parte de la deuda que no se recupera en una quiebra
const SPLIT = 50000, CONTRASPLIT = 200, VECES = 10;  // céntimos: a partir de 500 € y por debajo de 2 €
/** Más acciones de una empresa no caben bien en las posiciones (enteros de 32 bits, hasta 2 147 483 647): sale a bolsa más cara o junta 10 en 1. Pasa
 *  en bolsas muy largas, cuando la economía ha crecido tanto que una empresa nueva vale miles de millones de veces lo que cuesta una acción a 10-30 €. */
const TOPE_ACCIONES = 1e9;
const DESCUENTO = 0.9, SUELO = 0.7;                  // precio al que se vende la salida a bolsa, en partes del anunciado: al empezar y como poco
const ESPERA = 504;                                  // sesiones entre dos ampliaciones

export function crearSucesos(m) { crearValor(m); }

export function pasoSucesos(m) {
  const { p } = m;
  for (let j = 0; j < m.M; j++) {
    if (!m.viva[j]) continue;
    if (j !== m.banco) {
      if (insolvente(m, j)) {
        if (p['empresas.quiebras'] && !p['contrafactual.sinQuiebras']) { quebrar(m, j); continue; }
        perdonar(m, j);
      }
      if (p['empresas.ampliaciones']) ampliar(m, j);
      if (p['empresas.opv']) colocar(m, j);
    }
    if (!p['empresas.splits']) continue;
    if (m.emitidas[j] > TOPE_ACCIONES || m.precio[j] < CONTRASPLIT) partir(m, j, false); else if (m.precio[j] > SPLIT) partir(m, j, true);
  }
  salidas(m);
  pasoValor(m);
}

function insolvente(m, j) { const f = j * FUND_N; return m.fund[f + FUND.VC] <= 0 || m.fund[f + FUND.TRIM_MALOS] >= 4; }

/** El accionista lo pierde todo; el banco, el 55 % de la deuda (y reparte con los demás bancos lo que no era suyo). */
function quebrar(m, j) {
  const c = cuentaEmpresa(m, j), deuda = m.fund[j * FUND_N + FUND.DEUDA], pierde = Math.round(PERDIDA_BANCO * deuda), e = m.econ;
  if (m.saldo[c] > 0) mover(m, c, CTA.REAL, m.saldo[c], CONCEPTO.QUIEBRA); else mover(m, CTA.REAL, c, -m.saldo[c], CONCEPTO.QUIEBRA);
  mover(m, CTA.BANCO, CTA.REAL, pierde, CONCEPTO.QUIEBRA);
  m.banca.perdidas += pierde;
  anotarSuceso(m, SUCESO.QUIEBRA, { empresa: m.idEmp[j], casilla: j, nombre: m.nombre[j], valor: m.precio[j] * m.emitidas[j], deuda });
  bajaEmpresa(m, j);
  for (const v of [e.recompraQ, e.ampliacionQ, e.ampliacionLim, e.opvQ, e.opvLim, e.opvSuelo, e.divHoy, e.qMedio]) v[j] = 0;
  e.trimestres.fill(0, 4 * j, 4 * j + 4); e.diaAmpliacion[j] = -1e6; e.diaOpv[j] = -1e6;
  e.quiebras++;
}

/** Sin quiebras, la empresa sigue: se le perdona la deuda que no puede pagar y su negocio vuelve a ser el del sector. */
function perdonar(m, j) {
  const f = j * FUND_N, { fund } = m, s = m.sector[j], r0 = SECTORES[s].r0;
  fund[f + FUND.DEUDA] = Math.min(fund[f + FUND.DEUDA], Math.round(PALANCA[s] * fund[f + FUND.K]));
  fund[f + FUND.R0] = r0; fund[f + FUND.ROIC] = Math.max(fund[f + FUND.ROIC], 0.5 * r0);
  fund[f + FUND.TRIM_MALOS] = 0;
  fund[f + FUND.VC] = fund[f + FUND.K] + m.saldo[cuentaEmpresa(m, j)] - fund[f + FUND.DEUDA];
}

/** Amplía por necesidad (debe demasiado) o por oportunidad (Baker y Wurgler, 2002: la acción vale el doble de lo habitual). */
function ampliar(m, j) {
  const e = m.econ, f = j * FUND_N, K = m.fund[f + FUND.K], deuda = m.fund[f + FUND.DEUDA], cap = m.precio[j] * m.emitidas[j];
  if (e.ampliacionQ[j] > 0) { if (m.dia - e.diaAmpliacion[j] > DIAS_ANIO) e.ampliacionQ[j] = 0; return; }
  if (m.dia - e.diaAmpliacion[j] < ESPERA || m.dia - m.naceEmp[j] < ESPERA) return;
  const normal = PALANCA[m.sector[j]] * K, aprieta = deuda > Math.max(0.7 * K, 1.3 * normal) || m.fund[f + FUND.TRIM_MALOS] >= 2;
  let pide = 0;
  if (aprieta) pide = Math.min(0.3 * cap, Math.max(0.1 * K, deuda - normal));
  else if (cap > 2 * e.qMedio[j] * K && caliente(m, j)) pide = 0.05 * cap;
  if (!(pide > 0)) return;
  e.ampliacionQ[j] = Math.ceil(pide / m.precio[j]); e.ampliacionLim[j] = 0; e.diaAmpliacion[j] = m.dia;
  anotarSuceso(m, SUCESO.AMPLIACION, { empresa: m.idEmp[j], casilla: j, valor: pide, motivo: aprieta ? 'necesidad' : 'oportunidad' });
}

/**
 * Lo que la economía real tiene de una empresa que cotiza se va vendiendo. En la salida a bolsa, a un precio fijo (el de salida
 * con descuento) que, si al mes no se ha colocado todo, baja un 1 % al día hasta un suelo: por menos, los fundadores no venden y se quedan
 * con el resto. Lo demás que le llegue a la economía real, a mercado.
 */
function colocar(m, j) {
  const e = m.econ, q = m.pos[CTA.REAL * m.A + j];
  e.opvQ[j] = q;
  if (q === 0) e.opvLim[j] = 0;
  else if (e.opvLim[j] > 0 && m.dia - e.diaOpv[j] > DIAS_MES) e.opvLim[j] = Math.max(Math.min(e.opvLim[j], e.opvSuelo[j]), Math.round(0.99 * e.opvLim[j]));
}

/** Una vez al mes: ¿sale alguna empresa nueva? */
function salidas(m) {
  if (m.dia % DIAS_MES !== 10) return;
  const e = m.econ, n0 = m.p['mundo.empresas'], r = azar(m, FLUJO.SUCESOS);
  let n = 0, cap = 0, esperado = 0, capital = 0;
  for (let j = 0; j < m.M; j++) if (m.viva[j]) { n++; capital += j === m.banco ? 0 : m.fund[j * FUND_N + FUND.K]; cap += m.precio[j] * m.emitidas[j]; esperado += m.fund[j * FUND_N + FUND.BENEF_ESP]; }
  const per = cap / esperado, rel = acotar(per / e.perMedio, 0.4, 2.5);
  e.perMedio += (per - e.perMedio) / 60;
  if (!m.p['empresas.opv']) return;
  const tasa = m.p['empresas.tasaOpv'] * n0 * rel * rel * (n0 / n) * (n0 / n) / 12;      // esperadas este mes
  const u = r.uniforme(), z = r.normal(), donde = r.uniforme(), suelto = r.uniforme(), fase = r.uniforme();       // siempre cinco sorteos
  if ((u < tasa || n <= n0 / 2) && n < Math.min(m.M, 1.5 * n0)) salir(m, { per, medio: capital / n, z, donde, suelto, fase });
}

/** Sale a bolsa una empresa, sobre todo en los sectores que más rinden. Todas las acciones las vende la economía real. */
function salir(m, { per, medio, z, donde, suelto, fase }) {
  let suma = 0, s = 0;
  const peso = (k) => { const c = competencia(m, k); return c * c; };
  for (let k = 0; k < SECTORES.length; k++) suma += peso(k);
  for (let x = donde * suma - peso(0); x > 0 && s < SECTORES.length - 1;) x -= peso(++s);
  const j = bautizar(m, s), f = j * FUND_N, { fund, econ: e } = m, sec = SECTORES[s];
  m.beta[j] = sec.beta;
  fund[f + FUND.R0] = sec.r0; fund[f + FUND.REPARTO] = sec.reparto;
  fund[f + FUND.ROIC] = sec.r0 * competencia(m, s); fund[f + FUND.FASE] = Math.floor(63 * fase);
  dotarEmpresa(m, j, Math.round(0.5 * medio * exp(0.6 * z)));
  ponerEsperado(m, j);
  m.precio[j] = Math.round(100 * exp(ln(10) + suelto * ln(3)));
  const valor = acotar(per, 6, 40) * fund[f + FUND.EN];
  if (valor / m.precio[j] > TOPE_ACCIONES) m.precio[j] = Math.ceil(valor / TOPE_ACCIONES);
  m.emitidas[j] = Math.max(1000, Math.round(valor / m.precio[j]));
  m.pos[CTA.REAL * m.A + j] = m.emitidas[j];
  m.mercado.previo[j] = m.precio[j];
  e.qMedio[j] = m.precio[j] * m.emitidas[j] / fund[f + FUND.K];
  e.diaOpv[j] = m.dia; e.diaAmpliacion[j] = -1e6;
  iniciarHistoria(m, j);
  e.opvLim[j] = Math.round(DESCUENTO * m.precio[j]); e.opvSuelo[j] = Math.round(SUELO * m.precio[j]);
  colocar(m, j);
  e.salidas++;
  anotarSuceso(m, SUCESO.OPV, { empresa: m.idEmp[j], casilla: j, nombre: m.nombre[j], valor: m.precio[j] * m.emitidas[j] });
}

/** Split de 1 a 10 o contrasplit de 10 a 1. En el contrasplit, los picos se pagan en efectivo al último precio. */
function partir(m, j, split) {
  const { A, pos } = m, c = cuentaEmpresa(m, j), e = m.econ, factor = split ? VECES : 1 / VECES, p = m.precio[j];
  if (!split && m.emitidas[j] < 1000 * VECES) return;
  if (split && m.emitidas[j] > 1e8) return;
  let suma = 0;
  for (let t = 0, q = j; t < INST + m.N; t++, q += A) {
    const n = pos[q];
    if (n === 0) continue;
    if (split) pos[q] = n * VECES; else {
      pos[q] = Math.floor(n / VECES);
      const pico = (n - pos[q] * VECES) * p, paga = m.saldo[c] - pico > CAJA_MINIMA * m.fund[j * FUND_N + FUND.K] ? c : CTA.REAL;
      if (pico > 0) mover(m, paga, t, pico, CONCEPTO.SPLIT);
    }
    suma += pos[q];
  }
  m.emitidas[j] = suma;
  ajustarPorSplit(m, j, factor);
  for (const v of [e.recompraQ, e.ampliacionQ]) v[j] = Math.floor(v[j] * factor);
  e.opvQ[j] = Math.min(Math.floor(e.opvQ[j] * factor), pos[CTA.REAL * A + j]); e.opvLim[j] = Math.round(e.opvLim[j] / factor); e.opvSuelo[j] = Math.round(e.opvSuelo[j] / factor);
  if (j === m.banco) m.banca.estadoVende = Math.ceil(m.banca.estadoVende * factor);
  anotarSuceso(m, SUCESO.SPLIT, { empresa: m.idEmp[j], casilla: j, valor: factor });
}
