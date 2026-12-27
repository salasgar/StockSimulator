import { IND, carteraDeMejores, numero } from './comunes.js';

const PER_MAX = 15, PVC_MAX = 1.5;

export default {
  id: 'graham', nombre: 'Graham estricto', familia: 'valor',
  descripcion: 'Solo compra gangas: empresas cuyo precio es menos de 15 veces lo que ganan al año y menos de vez y media lo que valen en sus libros. Si no hay ninguna, guarda el dinero.',
  representa: 'Benjamin Graham, maestro de Warren Buffett, y sus reglas para el inversor prudente.',
  genes: [],
  periodo: [63, 252], matizable: true, apalanca: false, porDefecto: false,

  decidir(ctx, yo, salida) {
    for (let j = 0; j < ctx.M; j++) {
      const per = ctx.viva[j] ? ctx.dato(j, IND.PER) : NaN, pvc = ctx.dato(j, IND.PVC);
      ctx.puntos[j] = per < PER_MAX && pvc < PVC_MAX ? -per * pvc : NaN;
    }
    carteraDeMejores(ctx, yo, salida, yo.gc.n);
  },

  explicar(ctx, yo, a) {
    if (a >= ctx.M) return 'No usa fondos: elige empresas.';
    const datos = `su PER es ${numero(ctx.dato(a, IND.PER))} y cotiza a ${numero(ctx.dato(a, IND.PVC), 2)} veces su valor en libros`;
    return yo.acciones[a] > 0 ? `La tiene por barata: ${datos}.` : `No la tiene: ${datos}.`;
  },
};
