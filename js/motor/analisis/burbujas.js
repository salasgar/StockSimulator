// Burbujas (doc. 3 §5.1). El simulador sabe cuánto vale la bolsa; ningún inversor lo ve.
//   B = ln(P/V_r) − b0   lo que el precio pasa de lo que justifican incluso los tipos de hoy (la medida principal)
//   T = ln(V_r/V_n)      lo que justifican los tipos, comparados con el neutral
import { ln } from '../mates.js';
import { media, mediana, DIAS_ANIO } from './estadistica.js';

export const BURBUJA = Object.freeze({ entra: 0.25, sale: 0.10, minimo: 63, memoria: 756, estalla: 252 });

/** { carestia: ln(P/V_r), T }, a diario. P y V_r son de las mismas empresas el mismo día, así que ampliaciones, OPV y quiebras no los descuadran. */
export function seriesValor(e) {
  const n = e.capitalizacion.length, carestia = new Float64Array(n).fill(NaN), T = new Float64Array(n).fill(NaN);
  for (let t = 0; t < n; t++) {
    const p = e.capitalizacion[t], r = e.valorR[t], v = e.valorN ? e.valorN[t] : NaN;
    if (p > 0 && r > 0) carestia[t] = ln(p / r);
    if (r > 0 && v > 0) T[t] = ln(r / v);
  }
  return { carestia, T };
}
/**
 * Episodios sobre la serie B. Empieza el día en que B pasa de `entra` si antes, en las `memoria` sesiones anteriores, estuvo por debajo de `sale`; acaba
 * cuando vuelve a bajar de `sale`; y cuenta si estuvo `minimo` sesiones SEGUIDAS por encima de `entra`. Estalla si desde su máximo pierde la mitad en
 * menos de `estalla` sesiones. → [{ inicio, maximo, fin (null si sigue), B (máxima), seguidas, estalla (true, false, o null si aún no se sabe) }]
 */
export function episodios(B, op = {}) {
  const { entra, sale, minimo, memoria, estalla } = { ...BURBUJA, ...op }, salida = [];
  let ultimoBajo = -Infinity, x = null, racha = 0;
  const cerrar = (fin) => {
    if (x.seguidas < minimo) return;
    let caida = null;
    for (let t = x.maximo; t < B.length && t - x.maximo < estalla; t++) if (B[t] <= x.B / 2) { caida = t; break; }
    salida.push({ ...x, fin, estalla: caida !== null ? true : B.length - x.maximo >= estalla ? false : null });
  };
  for (let t = 0; t < B.length; t++) {
    const b = B[t];
    if (b !== b) continue;
    if (b < sale) { if (x) { cerrar(t); x = null; } ultimoBajo = t; }
    if (!x && b > entra && t - ultimoBajo <= memoria) { x = { inicio: t, maximo: t, B: b, seguidas: 0 }; racha = 0; }
    if (!x) continue;
    racha = b > entra ? racha + 1 : 0;
    if (racha > x.seguidas) x.seguidas = racha;
    if (b > x.B) { x.B = b; x.maximo = t; }
  }
  if (x) cerrar(null);
  return salida;
}
/** El criterio que se podría usar en la realidad, sin saber el valor (Greenwood, Shleifer y You): subir un 100 % o más en 2 años. Días en que empieza a cumplirse. */
export function subidasBruscas(p, umbral = 1, ventana = 504) {
  const s = [];
  let dentro = -Infinity;
  for (let t = ventana; t < p.length; t++) if (p[t] / p[t - ventana] - 1 >= umbral) { if (t - dentro > ventana) s.push(t); dentro = t; }
  return s;
}
/**
 * Todo lo de las burbujas. op.b0: la carestía normal, que en un experimento tiene que ser LA MISMA para todas las celdas (la mediana de la celda de
 * referencia). Sin ella se usa la mediana de la propia serie y `b0Propio` sale true: sirve para mirar una simulación, no para comparar dos, porque así
 * una bolsa siempre cara no se ve.
 */
export function analizarBurbujas(e, op = {}) {
  const { carestia, T } = seriesValor(e), b0Propio = op.b0 === undefined || op.b0 === null, b0 = b0Propio ? mediana(carestia) : op.b0;
  const B = carestia.map((x) => x - b0), l = episodios(B, op), sabidos = l.filter((x) => x.estalla !== null), anios = B.length / DIAS_ANIO;
  return {
    b0, b0Propio, B, T, episodios: l,
    medidas: {
      burbujaMedia: media(B.map((x) => (x === x ? Math.max(0, x) : x))), episodiosDecada: l.length * 10 / anios, burbujaMaxima: mediana(l.map((x) => x.B)),
      parteEstalla: sabidos.length ? sabidos.filter((x) => x.estalla).length / sabidos.length : NaN, efectoTipos: media(T),
      subidasDecada: e.global ? subidasBruscas(e.global).length * 10 / anios : NaN,
    },
  };
}
