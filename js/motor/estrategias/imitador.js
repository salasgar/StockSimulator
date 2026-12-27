import { vaciar, mejores, porCien } from './comunes.js';

export default {
  id: 'imitador', nombre: 'Imitador de los ricos', familia: 'otras',
  descripcion: 'No analiza nada: mira qué tenían los inversores más ricos (se publica cada trimestre, con retraso) y copia sus mayores posiciones.',
  representa: 'Quienes copian los informes 13F de los grandes fondos, o el «copy trading» de las aplicaciones.',
  genes: [
    { clave: 'cabeza', nombre: 'A cuántos copia', ayuda: 'Parte de los inversores más ricos a la que imita', min: 0.01, max: 0.05, escala: 'lineal', entero: false },
  ],
  periodo: [63, 63], matizable: true, apalanca: false,

  decidir(ctx, yo, salida) {
    const { puntos, lista } = ctx, ricos = ctx.carterasRicos(yo.g[0]);
    for (let j = 0; j < ctx.M; j++) puntos[j] = ctx.viva[j] && ricos[j] > 0 ? ricos[j] : NaN;
    const n = Math.min(yo.gc.n, mejores(ctx));
    if (n === 0) return;                             // no hay nada publicado: se queda como está
    let suma = 0;
    for (let k = 0; k < n; k++) suma += puntos[lista[k]];
    vaciar(ctx, salida);
    for (let k = 0; k < n; k++) salida.peso[lista[k]] = puntos[lista[k]] / suma;
  },

  explicar(ctx, yo, a) {
    if (a >= ctx.M) return 'No usa fondos: copia las empresas que tienen los ricos.';
    const w = ctx.carterasRicos(yo.g[0])[a], que = `era el ${porCien(w)} de la cartera de los más ricos en el último informe`;
    return yo.acciones[a] > 0 ? `La tiene por imitación: ${que}.` : `No la copia: ${que}.`;
  },
};
