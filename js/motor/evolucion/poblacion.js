// TOCÓN (tarea 07): siembra la población y mantiene la vara L(t). No nace ni muere nadie.
import { DIAS_MES, USO } from '../contratos.js';
import { azarInversor } from '../azar.js';
import { altaInversor, sembrarGenes } from '../mundo.js';

export const PARAMETROS = [];

/** Crea los inversores (casilla, id, estrategia y genes). Las acciones y el dinero los pone repartoInicial. */
export function crearEvolucion(m) {
  const quedan = m.evol.siembra.slice(), n = m.p['mundo.inversores'];
  for (let k = 0, e = 0; k < n; k++) {
    while (!quedan[e]) e = (e + 1) % quedan.length;      // por turnos: las estrategias quedan intercaladas
    const i = altaInversor(m, e);
    quedan[e]--;
    e = (e + 1) % quedan.length;
    sembrarGenes(m, i, azarInversor(m, m.idInv[i], USO.GENES));
  }
}

/** Al cierre de cada mes: Wmedio = patrimonio total / N*, y L = media exponencial de 2 años de Wmedio. */
export function pasoEvolucion(m) {
  if (m.dia % DIAS_MES !== DIAS_MES - 1) return;
  let W = 0;
  for (let i = 0; i < m.N; i++) if (m.vivo[i]) W += m.patr[i];
  m.macro.Wmedio = W / m.p['mundo.inversores'];
  m.macro.L += (m.macro.Wmedio - m.macro.L) / 24;
}
