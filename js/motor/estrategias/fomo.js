import { IND, mejores, porCien, euros, numero } from './comunes.js';
import { MOTIVO } from '../contratos.js';
import { exp } from '../mates.js';

/** Cuánto ha subido en h sesiones, medido en «lo que suele moverse» en ese plazo (0 si no hay datos). */
function senal(ctx, a, h) {
  const s = ctx.rentabilidad(a, h) / (ctx.dato(a, IND.VOL252) * Math.sqrt(h));
  return Number.isFinite(s) ? s : 0;
}
const asusta = (ctx, yo, a) => ctx.precio[a] < yo.maxCompra[a] * (1 - yo.g[2]);

export default {
  id: 'fomo', nombre: 'FOMO', familia: 'tendencia',
  descripcion: 'Cuando ve que la bolsa sube, le entra miedo a quedarse fuera y mete todo el dinero en lo que más ha subido. Cuando algo suyo cae un tanto desde lo más alto, se asusta y lo vende.',
  representa: 'El pequeño inversor que compra lo que está subiendo (FOMO: miedo a perdérselo). Los «inversores ruidosos» de De Long y otros (1990).',
  genes: [
    { clave: 'h', nombre: 'Sesiones que mira', ayuda: 'En cuánto tiempo atrás mide la subida', min: 5, max: 126, escala: 'log', entero: true },
    { clave: 'ansia', nombre: 'Ansia', ayuda: 'Lo fácil que le entran las prisas por comprar cuando la bolsa sube', min: 0.1, max: 3, escala: 'log', entero: false },
    { clave: 'miedo', nombre: 'Miedo', ayuda: 'Caída desde lo más alto que le hace vender', min: 0.03, max: 0.25, escala: 'lineal', entero: false },
  ],
  periodo: [1, 10], matizable: true, apalanca: false,

  decidir(ctx, yo, salida) {
    const h = yo.g[0], n = Math.min(yo.gc.n, ctx.vivas);
    const s = senal(ctx, ctx.FONDO_INDICE, h), entra = ctx.uniforme() < 1 - exp(-yo.g[1] * Math.max(0, s));
    for (let a = 0; a < ctx.A; a++) {
      if (yo.acciones[a] > 0 && (a >= ctx.M || ctx.viva[a]) && asusta(ctx, yo, a)) { salida.peso[a] = 0; salida.motivo[a] = MOTIVO.STOP; }
    }
    if (!entra) return;
    for (let j = 0; j < ctx.M; j++) ctx.puntos[j] = ctx.viva[j] ? ctx.rentabilidad(j, h) : NaN;
    const hay = mejores(ctx);
    for (let k = 0; k < hay && k < n; k++) {
      const j = ctx.lista[k];
      // compra hasta una parte igual; lo que ya pese más no lo toca, y lo que acaba de asustarle no lo recompra
      if (salida.peso[j] !== 0 && yo.peso[j] < 1 / n) salida.peso[j] = 1 / n;
    }
  },

  explicar(ctx, yo, a) {
    const r = porCien(ctx.rentabilidad(a, yo.g[0]));
    if (yo.acciones[a] > 0) return `La tiene: ha hecho un ${r} en su plazo. La venderá si baja de ${euros(yo.maxCompra[a] * (1 - yo.g[2]))}.`;
    return `No la tiene. Ha hecho un ${r} en su plazo; la compraría si le entran las prisas (la señal de la bolsa hoy es ${numero(senal(ctx, ctx.FONDO_INDICE, yo.g[0]), 2)}) y está entre las que más suben.`;
  },
};
