import { IND, vaciar, mejores, porCien } from './comunes.js';

// Memoria: un hueco por compra, con el día y la empresa (día × 64 + empresa + 1). 0 = libre.
const HUECOS = 24;

function hueco(mem, j) {
  for (let k = 0; k < HUECOS; k++) if (mem[k] > 0 && (mem[k] - 1) % 64 === j) return k;
  return -1;
}
const diaDe = (x) => Math.floor((x - 1) / 64);

export default {
  id: 'contraria', nombre: 'Contraria', familia: 'contraria',
  descripcion: 'Compra las empresas que peor lo han hecho durante años (pero que a la larga ganan dinero) y espera con paciencia a que se recuperen.',
  representa: 'La inversión a contracorriente. De Bondt y Thaler (1985) y David Dreman: lo que la gente ha castigado durante años suele rebotar.',
  genes: [
    { clave: 'h', nombre: 'Sesiones que mira', ayuda: 'Cuánto tiempo atrás mide la caída, sin contar el último mes (252 sesiones = 1 año)', min: 504, max: 1260, escala: 'lineal', entero: true },
    { clave: 'espera', nombre: 'Paciencia', ayuda: 'Sesiones que como mínimo mantiene lo que compra', min: 126, max: 756, escala: 'lineal', entero: true },
  ],
  periodo: [63, 252], matizable: true, apalanca: false,

  decidir(ctx, yo, salida) {
    const { puntos, lista } = ctx, { mem } = yo, h = yo.g[0], n = Math.min(yo.gc.n, HUECOS);
    for (let j = 0; j < ctx.M; j++) puntos[j] = ctx.viva[j] && ctx.dato(j, IND.BPA10) > 0 ? -ctx.rentabilidad(j, h, 21) : NaN;
    const hay = mejores(ctx);
    vaciar(ctx, salida);
    // primero, lo que aún no puede vender
    let puestas = 0;
    for (let k = 0; k < HUECOS; k++) {
      if (!(mem[k] > 0)) continue;
      const j = (mem[k] - 1) % 64;
      if (ctx.viva[j] && yo.acciones[j] > 0 && ctx.dia - diaDe(mem[k]) < yo.g[1]) { salida.peso[j] = 1; puestas++; }
    }
    for (let k = 0; k < hay && puestas < n; k++) if (salida.peso[lista[k]] === 0) { salida.peso[lista[k]] = 1; puestas++; }
    // se olvida lo que ni tiene ni quiere
    for (let k = 0; k < HUECOS; k++) {
      const j = (mem[k] - 1) % 64;
      if (mem[k] > 0 && !(yo.acciones[j] > 0) && !(salida.peso[j] > 0)) mem[k] = 0;
    }
    for (let j = 0; j < ctx.M; j++) {
      if (!(salida.peso[j] > 0)) continue;
      salida.peso[j] = 1 / Math.max(n, puestas);
      // la fecha de compra es la primera vez que la elige; si no llegó a comprarla, la de ahora
      let k = hueco(mem, j);
      if (k >= 0 && yo.acciones[j] > 0) continue;
      for (let q = 0; k < 0 && q < HUECOS; q++) if (mem[q] === 0) k = q;
      if (k >= 0) mem[k] = ctx.dia * 64 + j + 1;
    }
  },

  explicar(ctx, yo, a) {
    if (a >= ctx.M) return 'No usa fondos: elige empresas.';
    const r = porCien(ctx.rentabilidad(a, yo.g[0], 21)), k = hueco(yo.mem, a);
    if (!(yo.acciones[a] > 0)) return `No la tiene: en su plazo ha cambiado un ${r} y hay otras más castigadas, o no gana dinero a la larga.`;
    if (k >= 0 && ctx.dia - diaDe(yo.mem[k]) < yo.g[1]) return `La compró por castigada (${r} en su plazo) y se ha propuesto esperar antes de venderla.`;
    return `La tiene porque es de las más castigadas: ${r} en su plazo.`;
  },
};
