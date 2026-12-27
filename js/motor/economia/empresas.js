// TOCÓN (tarea 05): empresas de beneficio constante que publican cada trimestre, pagan dividendo e invierten el resto.
import { SECTORES, SECTOR, FUND, FUND_N, FLUJO, CONCEPTO, DIAS_TRIM, SUCESO } from '../contratos.js';
import { azar } from '../azar.js';
import { exp, ln } from '../mates.js';
import { mover, repartirPorAcciones, cuentaEmpresa, anotarSuceso } from '../libro.js';
import { altaEmpresa, anotarResultados, dotar } from '../mundo.js';
import { CTA } from '../contratos.js';

export const PARAMETROS = [];
const PER_INICIAL = 16;

/** Crea las empresas: precio, emitidas y fund completos; m.banco = una de Finanzas. No reparte las acciones. */
export function crearEmpresas(m) {
  const n = m.p['mundo.empresas'], r = azar(m, FLUJO.EMPRESAS), tam = [];
  let total = 0;
  for (let j = 0; j < n; j++) { tam.push(exp(0.8 * r.normal())); total += tam[j]; }
  // un 2 % es del creador y un 1 %, de los fondos: el resto da a cada inversor su porción inicial
  const capTotal = m.p['mundo.patrimonioInicial'] * 100 * m.p['mundo.pesoBolsa'] * m.p['mundo.inversores'] / 0.97;
  for (let k = 0; k < n; k++) {
    const s = k % SECTORES.length, num = String(k + 1).padStart(2, '0');
    const j = altaEmpresa(m, s, `Empresa ${num}`, `E${num}`), f = j * FUND_N, sec = SECTORES[s];
    if (m.banco < 0 && s === SECTOR.FINANZAS) m.banco = j;
    m.beta[j] = sec.beta;
    m.precio[j] = Math.round(100 * exp(ln(10) + r.uniforme() * ln(6)));
    m.emitidas[j] = Math.round(capTotal * tam[k] / total / m.precio[j]);
    const E = m.precio[j] * m.emitidas[j] / PER_INICIAL, C = E / sec.r0, F = m.fund;
    F[f + FUND.K] = C; F[f + FUND.ROIC] = sec.r0; F[f + FUND.R0] = sec.r0; F[f + FUND.REPARTO] = sec.reparto;
    F[f + FUND.DEUDA] = Math.round(C * sec.deuda * 0.5);
    F[f + FUND.BENEF_TRIM] = Math.round(E / 4); F[f + FUND.VENTAS_TRIM] = Math.round(E * 10 / 4);
    F[f + FUND.DIVID_TRIM] = Math.round(E * sec.reparto / 4);
    F[f + FUND.BENEF_ESP] = E; F[f + FUND.EN] = E;
    F[f + FUND.FASE] = Math.floor(k * DIAS_TRIM / n);
    if (j !== m.banco) dotar(m, cuentaEmpresa(m, j), 0.05 * C);   // la caja del banco la pone crearBanco
    F[f + FUND.VC] = 1.05 * C - F[f + FUND.DEUDA];
  }
}

export function pasoEmpresas(m) {
  const { fund } = m;
  m.econ.divHoy.fill(0);
  for (let j = 0; j < m.M; j++) {
    const f = j * FUND_N;
    if (!m.viva[j] || m.dia % DIAS_TRIM !== fund[f + FUND.FASE]) continue;
    const c = cuentaEmpresa(m, j), E = fund[f + FUND.BENEF_TRIM], D = fund[f + FUND.DIVID_TRIM];
    mover(m, CTA.REAL, c, E, CONCEPTO.BENEFICIO);
    m.econ.divHoy[j] = repartirPorAcciones(m, c, j, D, CONCEPTO.DIVIDENDO);
    mover(m, c, CTA.REAL, E - D, CONCEPTO.INVERSION);
    anotarResultados(m, j, E, fund[f + FUND.VENTAS_TRIM], D);
    anotarSuceso(m, SUCESO.RESULTADOS, { empresa: m.idEmp[j], casilla: j, valor: E });
  }
}
