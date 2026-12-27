import { IND, euros } from './comunes.js';
import { carteraConSalida } from './per.js';

/** Lo que cree que vale una acción (céntimos): la fórmula de Graham. NaN sin datos. */
function valorDe(ctx, yo, j) {
  const beneficio = (ctx.dato(j, IND.BPAV) + ctx.dato(j, IND.BPA10)) / 2;
  const g5 = ctx.dato(j, IND.G5) * 100, crece = g5 > 0 ? Math.min(g5, yo.g[1]) : 0;
  return beneficio * (8.5 + 2 * crece) * 4.4 / (ctx.macro.i * 100 + yo.g[2]);
}
const REGLA = {
  puntua: (ctx, yo, j) => valorDe(ctx, yo, j) / ctx.precio[j],
  compra: (ctx, yo, j) => ctx.precio[j] < (1 - yo.g[0]) * valorDe(ctx, yo, j),
  vende: (ctx, yo, j) => ctx.precio[j] > valorDe(ctx, yo, j),
};

export default {
  id: 'valor-intrinseco', nombre: 'Valor intrínseco', familia: 'valor',
  descripcion: 'Calcula cuánto «vale de verdad» cada empresa según lo que gana, lo que crece y el tipo de interés. Compra cuando el precio está bastante por debajo y vende cuando lo supera.',
  representa: 'Benjamin Graham y Warren Buffett: comprar con margen de seguridad.',
  genes: [
    { clave: 'margen', nombre: 'Margen de seguridad', ayuda: 'Descuento sobre su valor que exige para comprar', min: 0, max: 0.5, escala: 'lineal', entero: false },
    { clave: 'gmax', nombre: 'Crecimiento máximo', ayuda: 'Tope, en puntos al año, del crecimiento que se cree', min: 0, max: 10, escala: 'lineal', entero: false },
    { clave: 'prima', nombre: 'Prima exigida', ayuda: 'Puntos que pide por encima del tipo de interés oficial', min: 1, max: 6, escala: 'lineal', entero: false },
  ],
  periodo: [63, 252], matizable: true, apalanca: false,

  decidir(ctx, yo, salida) { carteraConSalida(ctx, yo, salida, REGLA); },

  explicar(ctx, yo, a) {
    if (a >= ctx.M) return 'No usa fondos: elige empresas.';
    const v = valorDe(ctx, yo, a), texto = v > 0 ? `calcula que vale ${euros(v)}` : 'con lo que gana no le ve ningún valor';
    return `${yo.acciones[a] > 0 ? 'La tiene' : 'No la tiene'}: ${texto} y cuesta ${euros(ctx.precio[a])}.`;
  },
};
