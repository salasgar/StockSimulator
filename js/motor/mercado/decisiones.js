// TOCÓN (tarea 04): decide quien tiene revisión hoy o quien lo pide con vigilar(). Falta la atención a noticias y saltos.
import { USO, GEN, GEN_N } from '../contratos.js';
import { azarInversor } from '../azar.js';
import { estrategiaDe } from '../mundo.js';
import { prepararEstrategias, cargarYo, crearSalida, limpiarSalida } from '../contexto.js';
import { ajustarExposicion } from './exposicion.js';
import { pesosAOrdenes } from './ejecucion.js';

export const PARAMETROS = [];

/** Primera revisión al azar dentro del periodo de cada uno, para que no actúen todos el mismo día. */
export function crearDecisiones(m) {
  for (let i = 0; i < m.N; i++) if (m.vivo[i]) m.proxima[i] = m.dia + azarInversor(m, m.idInv[i], USO.ATENCION).entero(m.genes[i * GEN_N + GEN.periodo]);
}

export function pasoDecisiones(m) {
  const ctx = prepararEstrategias(m), salida = m.tmp.salida || (m.tmp.salida = crearSalida(m.A));
  for (let i = 0; i < m.N; i++) {
    if (!m.vivo[i] || m.embargado[i]) continue;
    const est = estrategiaDe(m, m.estr[i]), toca = m.proxima[i] <= m.dia;
    if (!toca && !(est.vigilar && est.vigilar(ctx, cargarYo(m, i, USO.VIGILAR)))) continue;
    if (toca) m.proxima[i] = m.dia + Math.max(1, m.genes[i * GEN_N + GEN.periodo]);
    const yo = cargarYo(m, i);
    if (!(yo.patrimonio > 0)) continue;
    est.decidir(ctx, yo, limpiarSalida(salida));
    if (est.matizable) ajustarExposicion(m, i, yo, salida);
    pesosAOrdenes(m, i, yo, salida);
  }
}
