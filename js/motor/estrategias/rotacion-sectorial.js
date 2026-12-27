import { IND, vaciar, porCien } from './comunes.js';
import { SECTORES } from '../contratos.js';

const S = SECTORES.length;

/** Puntuación típica entre los sectores con dato finito, recortada a ±3 (los demás, 0). */
function tipificar(x, z, hay) {
  let n = 0, s = 0, s2 = 0;
  for (let k = 0; k < S; k++) if (hay[k] && Number.isFinite(x[k])) { n++; s += x[k]; s2 += x[k] * x[k]; }
  const media = s / n, dt = Math.sqrt(Math.max(0, s2 / n - media * media));
  for (let k = 0; k < S; k++) z[k] = hay[k] && Number.isFinite(x[k]) && dt > 1e-12 ? Math.max(-3, Math.min(3, (x[k] - media) / dt)) : 0;
}

/** Nota de cada sector para este inversor, en c.nota (NaN si no tiene empresas). */
function puntuar(ctx, yo) {
  const c = ctx.comun, h = yo.g[1], w = yo.g[2];
  c.suma.fill(0); c.peso.fill(0);
  for (let j = 0; j < ctx.M; j++) {
    if (!ctx.viva[j]) continue;
    const r = ctx.rentabilidad(j, h), cap = ctx.dato(j, IND.CAP), s = ctx.sector[j];
    if (Number.isFinite(r)) { c.suma[s] += cap * r; c.peso[s] += cap; }
  }
  for (let s = 0; s < S; s++) c.r[s] = c.peso[s] > 0 ? c.suma[s] / c.peso[s] : NaN;
  tipificar(c.r, c.zr, c.hay);
  for (let s = 0; s < S; s++) c.nota[s] = c.hay[s] ? w * c.zr[s] - (1 - w) * c.zper[s] : NaN;
}

export default {
  id: 'rotacion-sectorial', nombre: 'Rotación sectorial', familia: 'otras',
  descripcion: 'Elige sectores enteros (tecnología, energía, salud…): los que van subiendo y no están caros. Cuando cambian las tornas, se muda a otros.',
  representa: 'Los fondos sectoriales y la «rotación» que describió Sam Stovall.',
  genes: [
    { clave: 'k', nombre: 'Sectores que tiene', ayuda: 'En cuántos sectores está a la vez', min: 1, max: 4, escala: 'lineal', entero: true },
    { clave: 'h', nombre: 'Sesiones que mira', ayuda: 'Cuánto tiempo atrás mide la subida de cada sector', min: 42, max: 252, escala: 'lineal', entero: true },
    { clave: 'peso', nombre: 'Subida frente a precio', ayuda: '1 = solo mira lo que ha subido; 0 = solo lo barato que está', min: 0, max: 1, escala: 'lineal', entero: false },
  ],
  periodo: [21, 126], matizable: true, apalanca: false,

  prepararDia(ctx) {
    const c = ctx.comun;
    if (!c.hay) for (const k of ['hay', 'suma', 'peso', 'r', 'zr', 'per', 'zper', 'nota', 'elegido']) c[k] = new Float64Array(S);
    c.hay.fill(0); c.suma.fill(0); c.peso.fill(0);
    // PER de cada sector: lo que vale entero entre lo que gana entero
    for (let j = 0; j < ctx.M; j++) {
      if (!ctx.viva[j]) continue;
      const s = ctx.sector[j], cap = ctx.dato(j, IND.CAP), g = cap * ctx.dato(j, IND.BPA) / ctx.precio[j];
      c.hay[s] = 1;
      if (Number.isFinite(g)) { c.suma[s] += g; c.peso[s] += cap; }
    }
    for (let s = 0; s < S; s++) c.per[s] = c.suma[s] > 0 ? c.peso[s] / c.suma[s] : Infinity;
    tipificar(c.per, c.zper, c.hay);
  },

  decidir(ctx, yo, salida) {
    const c = ctx.comun;
    puntuar(ctx, yo);
    c.elegido.fill(0);
    for (let q = 0; q < yo.g[0]; q++) {
      let mejor = -1;
      for (let s = 0; s < S; s++) if (!c.elegido[s] && c.nota[s] === c.nota[s] && (mejor < 0 || c.nota[s] > c.nota[mejor])) mejor = s;
      if (mejor >= 0) c.elegido[mejor] = 1;
    }
    let total = 0;
    for (let j = 0; j < ctx.M; j++) if (ctx.viva[j] && c.elegido[ctx.sector[j]]) total += ctx.dato(j, IND.CAP);
    vaciar(ctx, salida);
    for (let j = 0; j < ctx.M; j++) if (ctx.viva[j] && c.elegido[ctx.sector[j]]) salida.peso[j] = ctx.dato(j, IND.CAP) / total;
  },

  explicar(ctx, yo, a) {
    if (a >= ctx.M) return 'No usa fondos: compra las empresas de los sectores que elige.';
    const s = ctx.sector[a];
    puntuar(ctx, yo);
    const que = `el sector ${SECTORES[s].nombre.toLowerCase()} ha cambiado un ${porCien(ctx.comun.r[s])} en su plazo`;
    return yo.acciones[a] > 0 ? `La tiene como parte de su sector: ${que}.` : `Ahora no está en su sector: ${que}.`;
  },
};
