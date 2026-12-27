import { euros } from './comunes.js';

// Planes de compra: huecos 2k (cuota mensual) y 2k+1 (lo que queda por invertir), k = 0…9. Hueco 20: día del último plazo + 1.
const PLANES = 10, ULTIMO = 20, MES = 21, MINIMO = 100;

const pendiente = (mem) => { let s = 0; for (let k = 0; k < PLANES; k++) s += mem[2 * k + 1]; return s; };

/** Abre un plan con el dinero nuevo; si no queda hueco, lo suma al último. */
function abrirPlan(mem, dinero, meses) {
  let k = 0;
  while (k < PLANES - 1 && mem[2 * k + 1] > 0) k++;
  if (!(mem[2 * k + 1] > 0)) mem[2 * k] = 0;
  mem[2 * k] += dinero / meses;
  mem[2 * k + 1] += dinero;
}
/** Si hay menos efectivo del que tenía apartado (ha gastado parte), los planes se acortan, empezando por el último. */
function recortar(mem, sobra) {
  for (let k = PLANES - 1; k >= 0 && sobra > 0; k--) {
    const quita = Math.min(sobra, mem[2 * k + 1]);
    mem[2 * k + 1] -= quita;
    sobra -= quita;
  }
}

export default {
  id: 'aportacion', nombre: 'Aportación periódica', familia: 'indexada',
  descripcion: 'No intenta acertar el momento: reparte su dinero en partes iguales y cada mes mete una parte en el fondo que tiene todo el mercado, esté caro o barato. Con el dinero nuevo que le llega hace otro plan igual.',
  representa: 'El ahorrador que invierte una cantidad fija cada mes (en inglés, dollar-cost averaging).',
  genes: [
    { clave: 'meses', nombre: 'Meses del plan', ayuda: 'En cuántos meses reparte la compra del dinero que tiene', min: 3, max: 60, escala: 'log', entero: true },
  ],
  periodo: [21, 21], matizable: false, apalanca: false,

  /** Compra lo que toca este mes, aunque sea poco para lo que ya tiene. */
  tolerancia: () => 0,

  decidir(ctx, yo, salida) {
    const { mem } = yo, fondo = ctx.FONDO_INDICE;
    const plazos = mem[ULTIMO] > 0 ? Math.floor((ctx.dia - (mem[ULTIMO] - 1)) / MES) : 1;
    if (plazos < 1) return;
    mem[ULTIMO] = ctx.dia + 1;
    const libre = Math.max(0, yo.caja - yo.reserva), apartado = pendiente(mem);
    if (libre < apartado) recortar(mem, apartado - libre);
    else if (libre - apartado >= MINIMO) abrirPlan(mem, libre - apartado, yo.g[0]);
    let compra = 0;
    for (let k = 0; k < PLANES; k++) {
      const x = Math.min(mem[2 * k + 1], plazos * mem[2 * k]);
      mem[2 * k + 1] -= x;
      compra += x;
    }
    const invertible = yo.patrimonio - yo.reserva;
    if (compra >= MINIMO && invertible > 0) salida.peso[fondo] = Math.min(1, (yo.acciones[fondo] * ctx.precio[fondo] + compra) / invertible);
  },

  explicar(ctx, yo, a) {
    if (a !== ctx.FONDO_INDICE) return 'Solo compra el fondo que tiene todo el mercado.';
    return `Compra un poco cada mes, pase lo que pase. Le quedan ${euros(pendiente(yo.mem))} por invertir de sus planes.`;
  },
};
