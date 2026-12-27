import { vaciar, porCien } from './comunes.js';

/** La parte que quiere en bolsa hoy: la suya, y algo más si el tipo de interés está por debajo del neutral. */
function objetivo(ctx, yo) {
  const puntosBajo = Math.max(0, (ctx.macro.iNeutral - ctx.macro.i) * 100);
  return Math.min(1, yo.g[0] + yo.g[2] * puntosBajo);
}

export default {
  id: 'sesenta-cuarenta', nombre: '60/40', familia: 'otras',
  descripcion: 'Tiene una parte fija de su dinero en el fondo de todo el mercado y el resto a interés. Solo cuando se desvía demasiado de ese reparto compra o vende para volver a él.',
  representa: 'El fondo mixto de toda la vida: «60 en bolsa y 40 seguro».',
  genes: [
    { clave: 'accion', nombre: 'Parte en bolsa', ayuda: 'Parte del dinero que quiere tener en bolsa', min: 0.3, max: 0.8, escala: 'lineal', entero: false },
    { clave: 'tolerancia', nombre: 'Desviación permitida', ayuda: 'Cuánto puede desviarse el reparto antes de corregirlo', min: 0.02, max: 0.15, escala: 'lineal', entero: false },
    { clave: 'busca', nombre: 'Búsqueda de rentabilidad', ayuda: 'Cuánto sube la parte en bolsa por cada punto que el tipo esté por debajo del normal', min: 0, max: 0.1, escala: 'lineal', entero: false },
  ],
  periodo: [21, 126], matizable: true, fijaExposicion: true, apalanca: false,

  /** Su regla de reajuste, en vez de la tolerancia común: la aplica la ejecución, después de que el nervio y los tipos hayan movido el objetivo. */
  tolerancia: (yo) => yo.g[1],

  decidir(ctx, yo, salida) {
    vaciar(ctx, salida);
    salida.peso[ctx.FONDO_INDICE] = objetivo(ctx, yo);
  },

  explicar(ctx, yo, a) {
    if (a !== ctx.FONDO_INDICE) return 'Para la parte de bolsa solo usa el fondo que tiene todo el mercado.';
    return `Quiere un ${porCien(objetivo(ctx, yo), 0)} de su dinero en bolsa y ahora tiene un ${porCien(yo.peso[a], 0)}. Corrige cuando se aleja más de ${porCien(yo.g[1], 0)}.`;
  },
};
