// Velas a partir de cierres diarios. Con una subasta al día no hay apertura ni extremos dentro de una sesión, así que la vela más corta es la semanal:
// apertura = cierre de la primera sesión del periodo; máximo y mínimo, de los cierres del periodo; cierre, el de la última. Todos son precios de verdad.

/** Sesiones de cada periodo, del más corto al más largo. */
export const PERIODOS = Object.freeze({ semana: 5, mes: 21, trimestre: 63, anio: 252, lustro: 1260 });
const NOMBRES = Object.keys(PERIODOS);

/** El periodo pedido o, si salen más de `puntos` velas, el primero más largo que quepa. */
export function periodoPara(periodo, dias, puntos = Infinity) {
  let k = Math.max(0, NOMBRES.indexOf(periodo));
  while (k < NOMBRES.length - 1 && dias / PERIODOS[NOMBRES[k]] > puntos) k++;
  return NOMBRES[k];
}

/**
 * x: días; cierre y volumen: arrays de la misma longitud (un cierre NaN es un día sin precio). Los periodos van alineados al calendario
 * (día múltiplo de su longitud), de modo que al desplazarse por la gráfica las velas no cambian.
 * Devuelve { x (último día de cada vela), desde (primer día), y: { a, max, min, c, v } }: apertura, máximo, mínimo, cierre y volumen.
 */
export function hacerVelas(x, cierre, volumen, periodo) {
  const n = PERIODOS[periodo], r = [];
  let u = null, de = -1;
  for (let q = 0; q < x.length; q++) {
    const p = cierre[q], k = Math.floor(x[q] / n);
    if (p !== p) continue;
    if (u === null || k !== de) { r.push(u = { d0: x[q], d1: x[q], a: p, max: p, min: p, c: p, v: 0 }); de = k; }
    u.d1 = x[q]; u.c = p;
    if (p > u.max) u.max = p;
    if (p < u.min) u.min = p;
    if (volumen && volumen[q] > 0) u.v += volumen[q];
  }
  const col = (c, T = Float32Array) => T.from(r, (v) => v[c]);
  return { x: col('d1', Float64Array), desde: col('d0', Float64Array), y: { a: col('a'), max: col('max'), min: col('min'), c: col('c'), v: col('v', Float64Array) }, periodo, paso: n };
}
