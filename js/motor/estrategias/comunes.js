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
