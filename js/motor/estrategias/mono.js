import { vaciar } from './comunes.js';

export default {
  id: 'mono', nombre: 'Mono', familia: 'azar',
  descripcion: 'Elige empresas al azar, sin mirar nada: ni el precio, ni los beneficios, ni las noticias. De vez en cuando cambia una por otra, también al azar.',
  representa: 'El mono con los ojos vendados que tira dardos a la página de la bolsa, de Burton Malkiel. Es la vara de medir: si una estrategia no gana al mono, no sabe elegir.',
  genes: [
    { clave: 'rotacion', nombre: 'Rotación', ayuda: 'Probabilidad de cambiar una empresa por otra en cada revisión', min: 0, max: 1, escala: 'lineal', entero: false },
  ],
  periodo: [21, 63], matizable: false, apalanca: false,

  decidir(ctx, yo, salida) {
    const { lista } = ctx, n = Math.min(yo.gc.n, ctx.vivas);
    let tiene = 0;
    for (let j = 0; j < ctx.M; j++) if (yo.acciones[j] > 0 && ctx.viva[j]) lista[tiene++] = j;
    let fuera = -1;                                   // la que cambia no puede volver a salir en este sorteo
    if (tiene >= n && n < ctx.vivas && ctx.uniforme() < yo.g[0]) {
      const k = ctx.entero(tiene);
      fuera = lista[k];
      quitar(lista, tiene--, k);
    }
    while (tiene > n) quitar(lista, tiene--, ctx.entero(tiene + 1));
    vaciar(ctx, salida);
    for (let k = 0; k < tiene; k++) salida.peso[lista[k]] = 1 / n;
    while (tiene < n) {
      const j = ctx.entero(ctx.M);
      if (!ctx.viva[j] || j === fuera || salida.peso[j] > 0) continue;
      salida.peso[j] = 1 / n;
      tiene++;
    }
  },

  explicar(ctx, yo, a) {
    return yo.acciones[a] > 0 ? `Le tocó ${ctx.nombre[a]} por sorteo. No hay más motivo.` : `${ctx.nombre[a]} no le ha salido en el sorteo.`;
  },
};

/** Saca el elemento k de los n primeros de la lista. */
function quitar(lista, n, k) { lista[k] = lista[n - 1]; }
