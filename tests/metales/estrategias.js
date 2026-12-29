// Estrategias de metales SOLO para probar el motor (las de verdad las escribe la tarea 39 en js/motor/estrategias/). Hay que importar este fichero antes que
// el motor: se apuntan en la lista de estrategias al cargarse. Son también el ejemplo de cómo se usa ctx.ORO, ctx.PLATA y ctx.metales.
import { ESTRATEGIAS } from '../../js/motor/estrategias/INDICE.js';

const nueva = (id, decidir, resto = {}) => ({ id: `p-${id}`, nombre: id, familia: 'otras', descripcion: 'De prueba', representa: '', genes: [], periodo: [5, 21], matizable: false, fijaExposicion: true, apalanca: false,
  porDefecto: false, metales: true, tolerancia: () => 0.02, decidir, ...resto });
/** Los metales encendidos. */
const metales = (ctx) => [ctx.ORO, ctx.PLATA].filter((a) => a >= 0);

export const PRUEBAS = [
  // un 10 % en cada metal y el resto en el fondo índice; si un metal está apagado, esa parte en efectivo
  nueva('oro-fijo', (ctx, yo, salida) => {
    salida.peso.fill(0);
    salida.peso[ctx.FONDO_INDICE] = 0.8;
    for (const a of metales(ctx)) salida.peso[a] = 0.1;
  }),
  // compra y vende: cada vez que decide, un metal al azar entre el 0 y el 30 %
  nueva('vaiven', (ctx, yo, salida) => {
    salida.peso.fill(0);
    salida.peso[ctx.FONDO_INDICE] = 0.5;
    for (const a of metales(ctx)) salida.peso[a] = ctx.uniforme() < 0.5 ? 0 : 0.3 * ctx.uniforme();
  }, { periodo: [1, 5] }),
  // persigue al metal que ha subido en 63 sesiones; el resto, fijo en el fondo
  nueva('persigue', (ctx, yo, salida) => {
    salida.peso.fill(0);
    salida.peso[ctx.FONDO_INDICE] = 0.6;
    const suben = metales(ctx).filter((a) => ctx.rentabilidad(a, 63) > 0);
    for (const a of suben) salida.peso[a] = 0.4 / suben.length;
  }, { periodo: [1, 10] }),
  // no hace nada por su cuenta: las pruebas le ponen el metal a mano
  nueva('mano', () => {}),
];
ESTRATEGIAS.push(...PRUEBAS);
/** Composición: 2 de cada una de las de siempre y `peso` de cada una de estas (sin «mano», salvo que se pida). */
export const composicion = (peso = 1, mano = 0) => Object.fromEntries([...ESTRATEGIAS.filter((e) => e.porDefecto !== false).map((e) => [e.id, 2]),
  ...PRUEBAS.filter((e) => e.id !== 'p-mano' || mano > 0).map((e) => [e.id, e.id === 'p-mano' ? mano : peso])]);
