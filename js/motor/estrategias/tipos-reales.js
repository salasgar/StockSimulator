import { vaciar, porCien, TOLERANCIA_FIJA } from './comunes.js';

const acotar = (x, a, b) => (x < a ? a : x > b ? b : x);
const oroDe = (ctx, yo) => yo.g[0] * acotar((yo.g[1] - (ctx.macro.iL - ctx.macro.pi)) / yo.g[2], 0, 1);

export default {
  id: 'tipos-reales', nombre: 'Oro según los tipos reales', familia: 'otras',
  descripcion: 'Compra más oro cuanto más bajo sea el tipo de interés real (el tipo largo menos la inflación), y menos cuando es alto. El resto, en el fondo de todo el mercado.',
  representa: 'Quien razona que el oro no paga intereses y solo compensa cuando los bonos rinden poco o nada, descontada la inflación.',
  genes: [
    { clave: 'parte', nombre: 'Máximo en oro', ayuda: 'Parte del dinero en oro cuando el tipo real es muy bajo', min: 0.1, max: 0.5, escala: 'lineal', entero: false },
    { clave: 'umbral', nombre: 'Tipo real que no le gusta', ayuda: 'Tipo real por debajo del cual empieza a comprar oro', min: 0, max: 0.04, escala: 'lineal', entero: false },
    { clave: 'escala', nombre: 'Rapidez', ayuda: 'Puntos de tipo real por debajo del umbral hasta llegar a su máximo en oro', min: 0.005, max: 0.03, escala: 'lineal', entero: false },
  ],
  periodo: [21, 63], matizable: false, fijaExposicion: true, apalanca: false, porDefecto: false, metales: true,
  tolerancia: () => TOLERANCIA_FIJA,

  decidir(ctx, yo, salida) {
    vaciar(ctx, salida);
    const oro = oroDe(ctx, yo);        // con el oro apagado, esa parte queda en efectivo (el control del experimento 15)
    salida.peso[ctx.FONDO_INDICE] = 1 - oro;
    if (ctx.ORO >= 0) salida.peso[ctx.ORO] = oro;
  },

  explicar(ctx, yo, a) {
    const rr = ctx.macro.iL - ctx.macro.pi;
    if (a === ctx.ORO) return `El tipo real es ${porCien(rr)} y a ella le parece bajo por debajo de ${porCien(yo.g[1])}; por eso tiene un ${porCien(oroDe(ctx, yo), 0)} en oro (como mucho, ${porCien(yo.g[0], 0)}).`;
    if (a === ctx.FONDO_INDICE) return `Lo que no tiene en oro lo tiene en el fondo de todo el mercado${ctx.ORO < 0 ? ' (aquí no hay oro: esa parte queda en efectivo)' : ''}. Tipo real hoy: ${porCien(rr)}.`;
    return 'Solo usa el fondo y el oro.';
  },
};
