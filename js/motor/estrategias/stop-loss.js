import { vaciar, mejores, porCien, euros } from './comunes.js';
import { MOTIVO } from '../contratos.js';

// Memoria: huecos 0-3, qué empresas compró por su regla (16 por hueco); huecos 4-23, ventas por stop (día × 64 + empresa + 1).
const PRIMERO = 4, FIN = 24, DESCANSO = 21;
const bit = (j) => 1 << (j % 16);
const suya = (mem, j) => (mem[Math.floor(j / 16)] & bit(j)) !== 0;

function descansa(ctx, mem, j) {
  for (let k = PRIMERO; k < FIN; k++) if (mem[k] > 0 && (mem[k] - 1) % 64 === j && ctx.dia - Math.floor((mem[k] - 1) / 64) < DESCANSO) return true;
  return false;
}
function apuntarVenta(ctx, mem, j) {
  let k = PRIMERO;
  for (let q = PRIMERO; q < FIN; q++) {
    if (mem[q] > 0 && (mem[q] - 1) % 64 === j) { k = q; break; }
    if (mem[q] < mem[k]) k = q;                       // un hueco libre o, si no hay, la venta más antigua
  }
  mem[k] = ctx.dia * 64 + j + 1;
}
const caida = (ctx, yo, j) => ctx.precio[j] <= yo.maxCompra[j] * (1 - yo.g[1]);
/** Cuánto pasa el último cierre del máximo de las h sesiones anteriores (NaN si no hay tanta historia). */
function ruptura(ctx, j, h) {
  const v = ctx.ventana(j, h + 1);
  let max = 0;
  for (let q = 0; q < h; q++) if (!(v[q] <= max)) max = v[q];
  return v[h] / max - 1;
}

export default {
  id: 'stop-loss', nombre: 'Stop-loss', familia: 'tendencia',
  descripcion: 'Compra una empresa cuando su precio marca un máximo nuevo y la vende sin pensarlo en cuanto cae un tanto desde lo más alto que ha llegado desde la compra.',
  representa: 'Los especuladores de tendencia: Jesse Livermore, William O’Neil o los «Tortugas». Cortar pronto las pérdidas y dejar correr las ganancias.',
  genes: [
    { clave: 'h', nombre: 'Sesiones del máximo', ayuda: 'Compra cuando el precio supera el máximo de estas sesiones', min: 20, max: 252, escala: 'log', entero: true },
    { clave: 'stop', nombre: 'Caída que hace vender', ayuda: 'Vende al caer esta parte desde el máximo alcanzado después de comprar', min: 0.03, max: 0.25, escala: 'lineal', entero: false },
  ],
  periodo: [1, 5], matizable: true, apalanca: false,

  vigilar(ctx, yo) {
    for (let j = 0; j < ctx.M; j++) if (yo.acciones[j] > 0 && ctx.viva[j] && suya(yo.mem, j) && caida(ctx, yo, j)) return true;
    return false;
  },

  decidir(ctx, yo, salida) {
    const { puntos, lista } = ctx, { mem } = yo, n = yo.gc.n;
    vaciar(ctx, salida);                             // lo que no compró por su regla (lo heredado), se vende
    let tiene = 0;
    for (let j = 0; j < ctx.M; j++) {
      puntos[j] = NaN;
      if (!ctx.viva[j]) continue;
      const mia = yo.acciones[j] > 0 && suya(mem, j);
      if (mia && caida(ctx, yo, j)) {
        salida.motivo[j] = MOTIVO.STOP;
        apuntarVenta(ctx, mem, j);
        mem[Math.floor(j / 16)] &= ~bit(j);
      } else if (mia) { salida.peso[j] = NaN; tiene++; }
      else if (descansa(ctx, mem, j)) { if (yo.acciones[j] > 0) salida.motivo[j] = MOTIVO.STOP; }
      else {
        const r = ruptura(ctx, j, yo.g[0]);
        if (r > 0) puntos[j] = r;
      }
    }
    const hay = mejores(ctx);
    for (let k = 0; k < hay && tiene < n; k++, tiene++) {
      const j = lista[k];
      salida.peso[j] = 1 / n;
      mem[Math.floor(j / 16)] |= bit(j);
    }
  },

  explicar(ctx, yo, a) {
    if (a >= ctx.M) return 'No usa fondos: elige empresas.';
    if (yo.acciones[a] > 0 && suya(yo.mem, a)) return `La compró al marcar un máximo. La venderá si baja a ${euros(yo.maxCompra[a] * (1 - yo.g[1]))}, un ${porCien(yo.g[1], 0)} menos que lo más alto desde la compra.`;
    if (descansa(ctx, yo.mem, a)) return 'La vendió por caer demasiado y no la vuelve a mirar en un mes.';
    return 'Solo la compraría si marcase un máximo nuevo y le quedara sitio.';
  },
};
