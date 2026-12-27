// El «fondo» de cada estrategia (todos sus inversores juntos), a diario. Se pide como 'patrimonio:momentum'.
// rentNeta y rentBruta son la rentabilidad del día ponderada por tiempo: (W − flujos)/W anterior − 1, donde flujos es lo que entra o sale
// sin ser ganancia (sueldo, gasto, rescates, ruinas y mutaciones). La bruta devuelve además comisiones y horquilla.
export const CAMPOS = [
  ['inversores', 'Inversores', '', 'ultimo'], ['patrimonio', 'Patrimonio', '€', 'ultimo'], ['rentNeta', 'Rentabilidad del día', '%1', 'compuesta'],
  ['rentBruta', 'Rentabilidad del día antes de costes', '%1', 'compuesta'], ['flujo', 'Dinero que entra o sale sin ser ganancia', '€', 'suma'],
  ['mutaEntra', 'Patrimonio que llega por mutación', '€', 'suma'], ['mutaSale', 'Patrimonio que se va por mutación', '€', 'suma'],
  ['costes', 'Comisiones y horquilla', '€', 'suma'], ['nacimientos', 'Nacimientos', '', 'suma'], ['muertes', 'Ruinas', '', 'suma'],
  ['efectivo', 'Efectivo', '€', 'ultimo'], ['deuda', 'Deuda con el banco', '€', 'ultimo'],
];

export default {
  id: 'estrategias', cada: 'dia', vacio: 0,
  canales: (m) => CAMPOS.flatMap(([clave, nombre, unidad, agrega]) => m.plantel.map((e) => ({ clave: `${clave}:${e}`, nombre, unidad, agrega }))),
  medir(m, fila, hoy) {
    const E = m.plantel.length;
    for (let c = 0; c < CAMPOS.length; c++) {
      const v = hoy.estr[CAMPOS[c][0]], euros = CAMPOS[c][2] === '€' ? 0.01 : 1;
      for (let e = 0; e < E; e++) fila[c * E + e] = v[e] * euros;
    }
  },
};
