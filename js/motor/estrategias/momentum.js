import { carteraDeMejores, porCien } from './comunes.js';

const MES = 21;

export default {
  id: 'momentum', nombre: 'Momentum', familia: 'tendencia',
  descripcion: 'Compra las empresas que más han subido en los últimos meses, sin contar el último, y las mantiene mientras sigan entre las que más suben.',
  representa: 'Los fondos de inercia. Jegadeesh y Titman vieron en 1993 que lo que más había subido en un año tendía a seguir subiendo unos meses.',
  genes: [
    { clave: 'h', nombre: 'Sesiones que mira', ayuda: 'Cuánto tiempo atrás mide la subida (252 sesiones = 1 año)', min: 126, max: 378, escala: 'lineal', entero: true },
  ],
  periodo: [21, 63], matizable: true, apalanca: false,

  decidir(ctx, yo, salida) {
    const h = yo.g[0];
    for (let j = 0; j < ctx.M; j++) ctx.puntos[j] = ctx.viva[j] ? ctx.rentabilidad(j, h, MES) : NaN;
    carteraDeMejores(ctx, yo, salida, yo.gc.n, 2 * yo.gc.n);
  },

  explicar(ctx, yo, a) {
    if (a >= ctx.M) return 'No usa fondos: elige empresas.';
    const r = porCien(ctx.rentabilidad(a, yo.g[0], MES));
    return yo.acciones[a] > 0 ? `La tiene porque ha sido de las que más se han movido hacia arriba: ${r} en su plazo.` : `No está entre las que más suben: ${r} en su plazo.`;
  },
};
