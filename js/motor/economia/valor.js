// TOCÓN (tarea 05): valores de referencia V_r (tipos de hoy) y V_n (tipo neutral), en céntimos por el total de la empresa.
// Solo para medir burbujas: ninguna estrategia ni ctx los ve.
import { FUND, FUND_N } from '../contratos.js';

export const PARAMETROS = [];
export function crearValor(m) { pasoValor(m); }
export function pasoValor(m) {
  const { Vr, Vn } = m.econ, r = m.macro.iL + 0.02, n = m.macro.iNeutral + 0.012 + 0.02;
  for (let j = 0; j < m.M; j++) {
    const E = m.viva[j] ? m.fund[j * FUND_N + FUND.EN] : 0;
    Vr[j] = E / r; Vn[j] = E / n;
  }
}
