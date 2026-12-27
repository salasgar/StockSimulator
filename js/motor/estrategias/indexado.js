import { vaciar } from './comunes.js';

export default {
  id: 'indexado', nombre: 'Indexado', familia: 'indexada',
  descripcion: 'Compra el mercado entero a través de un fondo que tiene un poco de cada empresa, en proporción a su tamaño. No intenta acertar cuál subirá más.',
  representa: 'John Bogle y los fondos índice: como casi nadie gana al mercado de forma constante, tener el mercado entero con costes muy bajos.',
  genes: [],
  periodo: [21, 252], matizable: false, apalanca: false,

  decidir(ctx, yo, salida) {
    vaciar(ctx, salida);
    salida.peso[ctx.FONDO_INDICE] = 1;
  },

  explicar(ctx, yo, a) {
    return a === ctx.FONDO_INDICE ? 'Con este fondo tiene una parte de todas las empresas a la vez.' : 'No compra empresas sueltas: ya las tiene dentro del fondo índice.';
  },
};
