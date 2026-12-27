// Cuentas y tamaño de cada empresa, a fin de mes. Se piden como 'capitalizacion:17'. Los datos por acción, con las acciones de ese día.
import { IND, IND_N } from '../../contratos.js';

const PROPIOS = [['acciones', 'Acciones emitidas', 'acciones'], ['capitalizacion', 'Capitalización', '€'],
  ['valorR', 'Valor de referencia por acción (tipos de hoy)', '€'], ['valorN', 'Valor de referencia por acción (tipo neutral)', '€']];
const DE_IND = [['bpa', 'Beneficio por acción', '€', IND.BPA], ['bpa10', 'Beneficio por acción medio de 10 años', '€', IND.BPA10],
  ['dpa', 'Dividendo por acción', '€', IND.DPA], ['dividendo', 'Rentabilidad por dividendo', '%1', IND.DIV], ['pvc', 'Precio / valor contable', 'veces', IND.PVC],
  ['roe', 'Rentabilidad de los recursos propios', '%1', IND.ROE], ['deuda', 'Deuda / recursos propios', 'veces', IND.DEUDA],
  ['volatilidad', 'Volatilidad anual', '%1', IND.VOL252], ['beta', 'Beta', '', IND.BETA], ['peso', 'Peso en el índice', '%1', IND.PESO]];
export const POR_ACCION = ['cierre', 'valorR', 'valorN', 'bpa', 'bpa10', 'dpa'];
const DIAS = Math.sqrt(252);

export default {
  id: 'fundamentales', cada: 'mes', vacio: NaN, porEmpresa: true,
  canales: (m) => PROPIOS.concat(DE_IND).flatMap(([clave, nombre, unidad]) => Array.from({ length: m.A }, (_, a) => ({ clave, casilla: a, nombre, unidad, agrega: 'ultimo' }))),
  medir(m, fila) {
    const { M, A, precio, emitidas, viva, ind, econ } = m, P = PROPIOS.length;
    fila.fill(NaN);
    for (let a = 0; a < A; a++) {
      if (a < M && !viva[a]) continue;
      const n = emitidas[a];
      fila[a] = n; fila[A + a] = precio[a] * n / 100;
      if (a < M) { fila[2 * A + a] = econ.Vr[a] / n / 100; fila[3 * A + a] = econ.Vn[a] / n / 100; }
      for (let q = 0; q < DE_IND.length; q++) {
        const [, , unidad, k] = DE_IND[q], v = ind[a * IND_N + k];
        fila[(P + q) * A + a] = unidad === '€' ? v / 100 : k === IND.VOL252 ? v * DIAS : v;
      }
    }
  },
};
