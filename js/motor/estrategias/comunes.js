// Ayudas para escribir estrategias. Una estrategia solo importa de aquí, de ../contratos.js y de ../mates.js.
import { IND, IND_N } from '../contratos.js';

export { GENES_COMUNES } from '../contratos.js';
export { IND, IND_N };

/** «No quiero nada»: peso 0 en todo. Lo que después no se ponga a mano, se vende. */
export function vaciar(ctx, salida) { salida.peso.fill(0); }

/**
 * Ordena de mayor a menor las empresas cotizadas según ctx.puntos (NaN = descartada) y deja sus números en ctx.lista.
 * Devuelve cuántas hay. A igual puntuación, la de número más bajo.
 */
export function mejores(ctx) {
  const { puntos, lista, viva } = ctx;
  let n = 0;
  for (let j = 0; j < ctx.M; j++) {
    const x = puntos[j];
    if (!viva[j] || x !== x) continue;
    let k = n++;
    while (k > 0 && puntos[lista[k - 1]] < x) { lista[k] = lista[k - 1]; k--; }
    lista[k] = j;
  }
  return n;
}

/**
 * Cartera de n empresas a partes iguales con las mejores según ctx.puntos: compra las n primeras, pero mantiene las que ya
 * tenga mientras sigan entre las `aguanta` primeras (aguanta = n: sin inercia). Todo lo demás, a cero.
 */
export function carteraDeMejores(ctx, yo, salida, n, aguanta = n) {
  const hay = mejores(ctx), { lista } = ctx;
  vaciar(ctx, salida);
  n = Math.min(n, hay);
  let puestas = 0;
  for (let k = 0; k < hay && k < aguanta && puestas < n; k++) if (yo.acciones[lista[k]] > 0) { salida.peso[lista[k]] = 1 / n; puestas++; }
  for (let k = 0; k < hay && puestas < n; k++) if (salida.peso[lista[k]] === 0) { salida.peso[lista[k]] = 1 / n; puestas++; }
}

/** Textos para explicar(): 0,123 → «12,3 %»; 12345 céntimos → «123,45 €». Sin Intl: el motor no lo usa. */
export function porCien(x, decimales = 1) { return Number.isFinite(x) ? `${(x * 100).toFixed(decimales).replace('.', ',')} %` : 'sin dato'; }
export function euros(centimos) { return Number.isFinite(centimos) ? `${(centimos / 100).toFixed(2).replace('.', ',')} €` : 'sin dato'; }
export function numero(x, decimales = 1) { return Number.isFinite(x) ? x.toFixed(decimales).replace('.', ',') : 'sin dato'; }

// ---------------------------------------------------------------- para las estrategias de derivados
/** Desviación que corrigen las que tienen una parte fija en el fondo y necesitan el resto en efectivo para primas y garantías. */
export const TOLERANCIA_FIJA = 0.005;
/** Todo a cero salvo la parte w en el fondo índice: lo demás, en efectivo. */
export function soloFondo(ctx, salida, w) { salida.peso.fill(0); salida.peso[ctx.FONDO_INDICE] = w; }
/** Céntimos que tiene en el fondo índice. */
export const valorFondo = (ctx, yo) => yo.acciones[ctx.FONDO_INDICE] * ctx.precio[ctx.FONDO_INDICE];
/** Contratos enteros de c que mueven esos céntimos. */
export function contratosPara(d, c, centimos) { const n = Math.trunc(centimos / d.nocional(c)); return n > 0 ? n : 0; }
/** El primer contrato que tiene y cumple vale(c, posición), o −1. */
export function tenido(yo, vale) {
  const { n, c, pos } = yo.contratos;
  for (let k = 0; k < n; k++) if (vale(c[k], pos[k])) return c[k];
  return -1;
}
/** Cierra todo lo que tiene menos c: lo de antes, o lo heredado de otra estrategia. */
export function cerrarSalvo(yo, salida, c = -1) {
  const t = yo.contratos;
  for (let k = 0; k < t.n; k++) if (t.c[k] !== c) salida.contrato(t.c[k], 0);
}
/** Pide tener n contratos c si eso cambia lo que tiene en más de su tolerancia; si no, se queda como está (y anula lo que quedara pedido de c). */
export function ajustar(yo, salida, c, n) {
  const hay = yo.tiene(c);
  salida.contrato(c, Math.abs(n - hay) > yo.gc.banda * Math.abs(hay) ? n : hay);
}
