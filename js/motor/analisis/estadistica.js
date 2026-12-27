// Estadística elemental sobre arrays, sin estado. Los NaN (días sin dato) se saltan siempre. Sin muestra suficiente, NaN: nunca un cero inventado.
import { ln, exp } from '../mates.js';

export const DIAS_ANIO = 252;
const vale = (x) => x - x === 0;   // ni NaN ni infinito

/** Momentos centrales: { n, media, varianza (n−1), asimetria, curtosis (en exceso: 0 en una normal) }. */
export function momentos(x) {
  let n = 0, s = 0;
  for (let i = 0; i < x.length; i++) if (vale(x[i])) { n++; s += x[i]; }
  const media = n ? s / n : NaN;
  let a = 0, b = 0, c = 0;
  for (let i = 0; i < x.length; i++) if (vale(x[i])) { const d = x[i] - media, q = d * d; a += q; b += q * d; c += q * q; }
  const v = a / n;
  return { n, media, varianza: n > 1 ? a / (n - 1) : NaN, asimetria: n > 2 && v > 0 ? b / n / (v * Math.sqrt(v)) : NaN, curtosis: n > 3 && v > 0 ? c / n / (v * v) - 3 : NaN };
}
export const media = (x) => momentos(x).media;
export const desviacion = (x) => Math.sqrt(momentos(x).varianza);

/** Copia ordenada, sin los NaN (los infinitos se quedan: un PER sin beneficios es muy alto, no es «sin dato»). */
export function ordenar(x) {
  const y = [];
  for (let i = 0; i < x.length; i++) if (x[i] === x[i]) y.push(x[i]);
  return Float64Array.from(y).sort();
}
/** Cuantil p de una lista ya ordenada, interpolando. */
export function cuantilDe(orden, p) {
  const n = orden.length;
  if (!n) return NaN;
  const h = (n - 1) * p, i = Math.floor(h), a = orden[i];
  return i + 1 < n && h > i ? a + (h - i) * (orden[i + 1] - a) : a;
}
export const cuantil = (x, p) => cuantilDe(ordenar(x), p);
export const mediana = (x) => cuantil(x, 0.5);

/** Rentabilidades logarítmicas de una serie de precios (un elemento menos). NaN si falta alguno de los dos. */
export function rentabilidades(precios, cada = 1) {
  const n = Math.max(0, Math.floor((precios.length - 1) / cada)), r = new Float64Array(n);
  for (let i = 0; i < n; i++) { const a = precios[i * cada], b = precios[(i + 1) * cada]; r[i] = a > 0 && b > 0 ? ln(b / a) : NaN; }
  return r;
}
/** Precios (empezando en `base`) a partir de rentabilidades simples. */
export function acumular(rent, base = 1) {
  const p = new Float64Array(rent.length + 1);
  p[0] = base;
  for (let i = 0; i < rent.length; i++) p[i + 1] = p[i] * (1 + rent[i]);
  return p;
}
export function absolutos(x) { const y = new Float64Array(x.length); for (let i = 0; i < x.length; i++) y[i] = Math.abs(x[i]); return y; }

/** Correlación de Pearson entre x[i] e y[i + salto], con los pares en que están los dos. */
export function correlacion(x, y, salto = 0) {
  let n = 0, sx = 0, sy = 0;
  const fin = Math.min(x.length, y.length - salto);
  for (let i = 0; i < fin; i++) if (vale(x[i]) && vale(y[i + salto])) { n++; sx += x[i]; sy += y[i + salto]; }
  if (n < 3) return NaN;
  const mx = sx / n, my = sy / n;
  let a = 0, b = 0, c = 0;
  for (let i = 0; i < fin; i++) if (vale(x[i]) && vale(y[i + salto])) { const u = x[i] - mx, v = y[i + salto] - my; a += u * u; b += v * v; c += u * v; }
  return a > 0 && b > 0 ? c / Math.sqrt(a * b) : NaN;
}
export const autocorrelacion = (x, retardo) => correlacion(x, x, retardo);

/** Exponente de cola de Hill con la fracción `parte` de mayores valores de |x|: P(|x| > u) ~ u^(−α). Menor = colas más gordas. */
export function hill(x, parte = 0.025) {
  const o = ordenar(absolutos(x)), k = Math.floor(o.length * parte);
  if (k < 10) return NaN;
  const corte = o[o.length - k - 1];
  if (!(corte > 0)) return NaN;
  let s = 0;
  for (let i = o.length - k; i < o.length; i++) s += ln(o[i] / corte);
  return s > 0 ? k / s : Infinity;
}

/** Correlación media entre todos los pares de series. `dias`: solo esas posiciones. `minimo`: pares con menos datos en común no cuentan. */
export function correlacionMedia(series, dias = null, minimo = 24) {
  const n = dias ? dias.length : Math.max(0, ...series.map((s) => s.length));
  let suma = 0, pares = 0;
  for (let a = 0; a < series.length; a++) for (let b = a + 1; b < series.length; b++) {
    const x = series[a], y = series[b];
    let m = 0, sx = 0, sy = 0, xx = 0, yy = 0, xy = 0;
    for (let q = 0; q < n; q++) {
      const i = dias ? dias[q] : q, u = x[i], v = y[i];
      if (!vale(u) || !vale(v)) continue;
      m++; sx += u; sy += v; xx += u * u; yy += v * v; xy += u * v;
    }
    const vx = xx - sx * sx / m, vy = yy - sy * sy / m;
    if (m < minimo || !(vx > 1e-18) || !(vy > 1e-18)) continue;
    suma += (xy - sx * sy / m) / Math.sqrt(vx * vy); pares++;
  }
  return pares ? suma / pares : NaN;
}

/** Recta por mínimos cuadrados y = a + b·x: { a, b, r2, n }. */
export function recta(x, y) {
  const r = correlacion(x, y), pares = [];
  for (let i = 0; i < Math.min(x.length, y.length); i++) if (vale(x[i]) && vale(y[i])) pares.push(i);
  const mx = momentos(pares.map((i) => x[i])), my = momentos(pares.map((i) => y[i]));
  const b = r * Math.sqrt(my.varianza / mx.varianza);
  return { a: my.media - b * mx.media, b, r2: r * r, n: pares.length };
}
/** Rentabilidad anual compuesta entre el primer y el último precio. */
export function anualizada(precios) {
  let i = 0, j = precios.length - 1;
  while (i < j && !(precios[i] > 0)) i++;
  while (j > i && !(precios[j] > 0)) j--;
  return j > i ? exp(ln(precios[j] / precios[i]) * DIAS_ANIO / (j - i)) - 1 : NaN;
}
/** Redondea a `c` cifras significativas (para guardar en JSON). NaN e infinitos salen como null. */
export function redondo(x, c = 4) {
  if (typeof x !== 'number' || !vale(x)) return null;
  if (Number.isInteger(x)) return x;
  return Number(x.toPrecision(c));
}
