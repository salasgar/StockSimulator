import { vaciar, porCien, numero, TOLERANCIA_FIJA } from './comunes.js';
import { ln } from '../mates.js';

/** z de ln(oro/plata) de hoy frente a las h sesiones anteriores, o NaN si hay menos de 252 sesiones con dato. */
function zRelacion(ctx, h) {
  const o = ctx.ventana(ctx.ORO, h), p = ctx.ventana(ctx.PLATA, h), n = Math.min(o.length, p.length);
  let k = 0, s1 = 0, s2 = 0, ultimo = NaN;
  for (let q = 0; q < n; q++) {
    const x = ln(o[o.length - n + q] / p[p.length - n + q]);
    if (x !== x) continue;
    k++; s1 += x; s2 += x * x; ultimo = x;
  }
  if (k < 252) return NaN;
  const media = s1 / k, sd = Math.sqrt(Math.max(0, s2 / k - media * media));
  return sd > 0 ? (ultimo - media) / sd : 0;
}
const acotar = (x, a, b) => (x < a ? a : x > b ? b : x);

/** Parte de los metales que va a la plata (0-1) y la z que la decide. Con un solo metal, todo en él. */
function reparto(ctx, yo) {
  if (ctx.ORO < 0 || ctx.PLATA < 0) return { plata: ctx.PLATA >= 0 ? 1 : 0, z: NaN };
  const z = zRelacion(ctx, yo.g[1]);
  return { plata: z === z ? acotar(0.5 + z / (4 * yo.g[2]), 0, 1) : 0.5, z };
}

export default {
  id: 'oro-plata', nombre: 'Relación oro/plata', familia: 'contraria',
  descripcion: 'Tiene una parte en metales y el resto en el fondo. Reparte los metales según lo cara que esté hoy la plata frente al oro: cuando el oro está caro frente a la plata, más plata, y al revés.',
  representa: 'Quien apuesta a que la relación entre el precio del oro y el de la plata vuelve a su media.',
  genes: [
    { clave: 'parte', nombre: 'Parte en metales', ayuda: 'Parte del dinero que tiene en oro y plata', min: 0.1, max: 0.5, escala: 'lineal', entero: false },
    { clave: 'h', nombre: 'Memoria', ayuda: 'Sesiones con las que compara la relación de hoy', min: 252, max: 1260, escala: 'log', entero: true },
    { clave: 'umbral', nombre: 'Desviación que decide', ayuda: 'Desviaciones típicas de la relación a partir de las cuales se inclina por un metal: con el doble, todo en un solo metal', min: 0.5, max: 2, escala: 'lineal', entero: false },
  ],
  periodo: [5, 21], matizable: false, fijaExposicion: true, apalanca: false, porDefecto: false, metales: true,
  tolerancia: () => TOLERANCIA_FIJA,

  decidir(ctx, yo, salida) {
    vaciar(ctx, salida);
    const { plata } = reparto(ctx, yo), p = yo.g[0];
    salida.peso[ctx.FONDO_INDICE] = 1 - p;
    if (ctx.PLATA >= 0) salida.peso[ctx.PLATA] = p * plata;
    if (ctx.ORO >= 0) salida.peso[ctx.ORO] = p * (1 - plata);
  },

  explicar(ctx, yo, a) {
    const { plata, z } = reparto(ctx, yo);
    if (a === ctx.FONDO_INDICE) return `Pone un ${porCien(1 - yo.g[0], 0)} de su dinero en el fondo y un ${porCien(yo.g[0], 0)} en metales.`;
    if (a !== ctx.ORO && a !== ctx.PLATA) return 'Solo usa el fondo, el oro y la plata.';
    const dice = z === z ? `La relación oro/plata está a ${numero(z)} desviaciones de su media de ${yo.g[1]} sesiones; por eso reparte los metales a ${porCien(plata, 0)} plata y ${porCien(1 - plata, 0)} oro.` : 'No hay dos metales con historia para comparar: reparte a partes iguales o todo en el que haya.';
    return `${dice} ${a === ctx.PLATA ? 'Compra más plata cuanto más caro está el oro frente a ella.' : 'Compra más oro cuanto más cara está la plata frente a él.'}`;
  },
};
