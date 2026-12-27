import { vaciar, mejores, porCien } from './comunes.js';

export default {
  id: 'baja-volatilidad', nombre: 'Baja volatilidad', familia: 'factores',
  descripcion: 'Compra las empresas cuyo precio se mueve menos de un día para otro, y pone más dinero en las más tranquilas.',
  representa: 'Los fondos de «mínima volatilidad». Haugen y Baker observaron que las acciones tranquilas han dado más de lo que la teoría esperaba de su poco riesgo.',
  genes: [
    { clave: 'h', nombre: 'Sesiones que mira', ayuda: 'Cuánto tiempo atrás mide lo que se mueve cada precio (252 sesiones = 1 año)', min: 63, max: 504, escala: 'lineal', entero: true },
  ],
  periodo: [21, 126], matizable: true, apalanca: false,

  decidir(ctx, yo, salida) {
    const { puntos, lista } = ctx;
    for (let j = 0; j < ctx.M; j++) {
      const s = ctx.viva[j] ? ctx.volatilidad(j, yo.g[0]) : NaN;
      puntos[j] = s > 0 ? -s : NaN;
    }
    const n = Math.min(yo.gc.n, mejores(ctx));
    vaciar(ctx, salida);
    let suma = 0;
    for (let k = 0; k < n; k++) suma += -1 / puntos[lista[k]];
    for (let k = 0; k < n; k++) salida.peso[lista[k]] = -1 / puntos[lista[k]] / suma;
  },

  explicar(ctx, yo, a) {
    if (a >= ctx.M) return 'No usa fondos: elige empresas.';
    const s = porCien(ctx.volatilidad(a, yo.g[0]), 2);
    return yo.acciones[a] > 0 ? `La tiene porque su precio es de los más tranquilos: suele moverse un ${s} al día.` : `Su precio se mueve demasiado para su gusto: un ${s} al día.`;
  },
};
