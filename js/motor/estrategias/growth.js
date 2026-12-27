import { IND, porCien, numero } from './comunes.js';
import { carteraConSalida } from './per.js';

/** PER dividido entre el crecimiento en puntos: cuánto paga por cada punto que crece. */
const peg = (ctx, j) => ctx.dato(j, IND.PERV) / (100 * ctx.dato(j, IND.G5));
const REGLA = {
  puntua: (ctx, yo, j) => ctx.z(IND.G5)[j],
  compra: (ctx, yo, j) => ctx.dato(j, IND.G5) > 0 && peg(ctx, j) < yo.g[0],
  vende: (ctx, yo, j) => ctx.dato(j, IND.G5) < yo.g[1],
};

export default {
  id: 'growth', nombre: 'Growth', familia: 'crecimiento',
  descripcion: 'Busca las empresas que más crecen, siempre que su precio no sea exagerado para lo que crecen. Las vende cuando dejan de crecer.',
  representa: 'Los inversores de crecimiento: T. Rowe Price, Philip Fisher, Peter Lynch.',
  genes: [
    { clave: 'pegMax', nombre: 'Precio máximo del crecimiento', ayuda: 'Tope del PER dividido entre el crecimiento anual en puntos', min: 0.7, max: 6, escala: 'log', entero: false },
    { clave: 'gsal', nombre: 'Crecimiento de salida', ayuda: 'Vende si la empresa crece menos que esto al año', min: 0, max: 0.1, escala: 'lineal', entero: false },
  ],
  periodo: [21, 126], matizable: true, apalanca: false,

  decidir(ctx, yo, salida) { carteraConSalida(ctx, yo, salida, REGLA); },

  explicar(ctx, yo, a) {
    if (a >= ctx.M) return 'No usa fondos: elige empresas.';
    const g = ctx.dato(a, IND.G5), p = g > 0 ? peg(ctx, a) : NaN;
    return `${yo.acciones[a] > 0 ? 'La tiene' : 'No la tiene'}: ha crecido un ${porCien(g)} al año y su PER entre crecimiento es ${numero(p, 2)}. Paga como mucho ${numero(yo.g[0], 2)} y vende si crece menos del ${porCien(yo.g[1])}.`;
  },
};
