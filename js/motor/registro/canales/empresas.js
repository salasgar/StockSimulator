// Cada empresa y cada fondo, a diario. Columnas: campo × casilla. Desde fuera se piden por empresa: 'cierre:17' (ver ../empresas.js),
// porque una casilla pasa de una empresa que quebró a otra que sale a bolsa. Precios en euros y SIN ajustar por splits.
import { IND, IND_N } from '../../contratos.js';

export const CAMPOS = [['cierre', 'Cierre', '€', 'ultimo'], ['volumen', 'Volumen', 'acciones', 'suma'], ['per', 'PER', 'veces', 'ultimo']];

export default {
  id: 'empresas', cada: 'dia', vacio: NaN, porEmpresa: true,
  canales: (m) => CAMPOS.flatMap(([clave, nombre, unidad, agrega]) => Array.from({ length: m.A }, (_, a) => ({ clave, casilla: a, nombre, unidad, agrega }))),
  medir(m, fila) {
    const { M, A, precio, viva, ind, mercado: { volumen } } = m;
    for (let a = 0; a < A; a++) {
      if (a < M && !viva[a]) { fila[a] = fila[A + a] = fila[2 * A + a] = NaN; continue; }
      const bpa = ind[a * IND_N + IND.BPA];
      fila[a] = precio[a] / 100; fila[A + a] = volumen[a];
      fila[2 * A + a] = bpa > 0 ? precio[a] / bpa : bpa <= 0 ? Infinity : NaN;
    }
  },
};
