// Cuánto vale cada contrato: la volatilidad que se espera, la sonrisa y la fórmula de Black (1976). No mueve dinero ni posiciones.
//   σ(K) = b · exp(x + sonrisa)          b, previsión; x, lo que la han subido los clientes comprando; sonrisa, según lo lejos que esté el precio pactado
//   F = (S − dividendos esperados) · exp((i + c)·T)          la misma F para el futuro y para las opciones, y la misma σ para las dos clases: así la
// paridad entre opciones de compra y de venta es exacta y no hay dinero gratis entre unas y otros.
import { DER, DIAS_ANIO, DIAS_TRIM, FUND, FUND_N, HIST_TRIM } from '../contratos.js';
import { acotar, exp, ln } from '../mates.js';
import { ventana, INDICE } from '../mundo.js';

/** Tope de la pendiente de la sonrisa: a partir de ahí hay combinaciones que ganan siempre. */
export const PENDIENTE_MAX = 0.12;
export const X_MIN = -0.7, X_MAX = 1;
const SIGMA_MIN = 0.04, SIGMA_MAX = 2, SUSTO_VOL = 1.25, GRIEGAS_MIN = 5, RAIZ_2PI = 2.5066282746310002;
/** Límites de la previsión: [índice, empresas]. */
const PREVISION = [[0.08, 0.80], [0.12, 1.50]];
const RAPIDA = 0.06, LARGA = 1260, MENSUAL = 504, MES = 21, VUELTA = 0.62;

/** Probabilidad de que una normal típica salga menor que x (algoritmo de Hart, error < 1e-14). */
export function normalAcumulada(x) {
  const a = Math.abs(x);
  let p = 0;
  if (a <= 37) {
    const e = exp(-a * a / 2);
    if (a < 7.07106781186547) {
      p = e * ((((((0.0352624965998911 * a + 0.700383064443688) * a + 6.37396220353165) * a + 33.912866078383) * a + 112.079291497871) * a + 221.213596169931) * a + 220.206867912376)
        / (((((((0.0883883476483184 * a + 1.75566716318264) * a + 16.064177579207) * a + 86.7807322029461) * a + 296.564248779674) * a + 637.333633378831) * a + 793.826512519948) * a + 440.413735824752);
    } else p = e / (a + 1 / (a + 2 / (a + 3 / (a + 4 / (a + 0.65))))) / RAIZ_2PI;
  }
  return x > 0 ? 1 - p : p;
}
const densidad = (x) => exp(-x * x / 2) / RAIZ_2PI;

/** Black (1976), por unidad de subyacente. Se calcula la que está fuera de dinero y la otra sale por paridad. T en años, df = descuento. */
export function prima(tipo, F, K, sigma, T, df) {
  if (!(T > 0)) return Math.max(0, tipo === DER.COMPRA ? F - K : K - F);
  const s = sigma * Math.sqrt(T), d1 = ln(F / K) / s + s / 2, d2 = d1 - s, compra = K >= F;
  const v = df * (compra ? F * normalAcumulada(d1) - K * normalAcumulada(d2) : K * normalAcumulada(-d2) - F * normalAcumulada(-d1));
  const suya = Math.max(0, v);
  if (compra === (tipo === DER.COMPRA)) return suya;
  return suya + df * Math.abs(K - F);
}

// ---------------------------------------------------------------- volatilidad que se espera
const cuadrado = (x) => x * x;
/** Subyacente nuevo en la fila u: los tres números, con su último año. Por la mañana, antes de los indicadores: el último cierre es m.precio. */
export function estrenarVolatilidad(m, u) {
  const d = m.deriv, a = d.activo[u], v = ventana(m, a, DIAS_ANIO), n = v.length, p = m.precio[a];
  const cierre = (k) => (k === n ? p : v[k]);                       // k = 0 … n, del más viejo al de ayer
  let s = 0, q = 0, meses = 0;
  for (let k = 1; k <= n; k++) s += cuadrado(ln(cierre(k) / cierre(k - 1)));
  for (let k = n; k >= MES; k -= MES) { q += cuadrado(ln(cierre(k) / cierre(k - MES))) / MES; meses++; }
  d.s2[u] = d.larga[u] = s / n; d.s21[u] = q / meses;
  preverVolatilidad(m, u);
}
/** Un día más: con el cierre de ayer (m.precio) y el histórico, que a esta hora acaba anteayer y ya viene corregido de splits. */
export function actualizarVolatilidad(m, u) {
  const d = m.deriv, a = d.activo[u], v = ventana(m, a, MES), p = m.precio[a], r2 = cuadrado(ln(p / v[MES - 1])), r21 = cuadrado(ln(p / v[0])) / MES;
  d.s2[u] += RAPIDA * (r2 - d.s2[u]);
  d.larga[u] += (r2 - d.larga[u]) / LARGA;
  d.s21[u] += (r21 - d.s21[u]) / MENSUAL;
  preverVolatilidad(m, u);
}
function preverVolatilidad(m, u) {
  const d = m.deriv, h = m.p['derivados.horizonte'], [min, max] = PREVISION[u === INDICE ? 0 : 1];
  d.b[u] = acotar(Math.sqrt(DIAS_ANIO * ((1 - h) * (d.larga[u] + VUELTA * (d.s2[u] - d.larga[u])) + h * d.s21[u])), min, max);
}

// ---------------------------------------------------------------- futuro y sonrisa
/** Dividendos que se esperan de aquí al vencimiento, descontados. El fondo índice no reparte: reinvierte. El dato, del histórico: m.ind aún no sabe si hoy ha habido split. */
function dividendos(m, u, vence, quedan) {
  if (u === INDICE) return 0;
  const j = m.deriv.activo[u], fase = m.fund[j * FUND_N + FUND.FASE], fin = (j + 1) * HIST_TRIM, h = m.hist.dpa, hoy = vence - quedan;
  let D = 0, s = 0;
  for (let q = fin - 4; q < fin; q++) D += h[q];
  if (!(D > 0)) return 0;
  for (let dia = hoy + 1 + (((fase - hoy - 1) % DIAS_TRIM) + DIAS_TRIM) % DIAS_TRIM; dia <= vence; dia += DIAS_TRIM) s += exp(-m.macro.i * (dia - hoy) / DIAS_ANIO);
  return D / 4 * s;
}
/** Precio a plazo del subyacente u, a `quedan` sesiones del día `vence`, si hoy valiera S. */
export function aPlazo(m, u, S, vence, quedan) {
  return Math.max(0.01 * S, S - dividendos(m, u, vence, quedan)) * exp((m.macro.i + m.deriv.c[u]) * quedan / DIAS_ANIO);
}
/** Lo que añade la sonrisa a ln(σ). z = distancia al precio a plazo, en desviaciones típicas. */
export function sonrisa(m, u, z) {
  const d = m.deriv, colas = m.p['derivados.colas'];
  return z < 0 ? -acotar(colas + d.xA[u], 0, PENDIENTE_MAX) * z : acotar(colas + d.xB[u], -PENDIENTE_MAX, PENDIENTE_MAX) * z;
}
const distancia = (F, K, b, T) => acotar(ln(K / F) / (b * Math.sqrt(T)), -3, 3);
export function volatilidad(m, u, F, K, T, veces = 1) {
  const b = m.deriv.b[u] * veces;
  return acotar(b * exp(acotar(m.deriv.x[u], X_MIN, X_MAX) + sonrisa(m, u, distancia(F, K, b, T))), SIGMA_MIN, SIGMA_MAX);
}

/** Lo que vale el contrato c si su subyacente estuviera a S: céntimos enteros. En el futuro, su precio a plazo por el tamaño. */
export function valorar(m, c, S, quedan, veces = 1) {
  const d = m.deriv, u = d.u[c], T = quedan / DIAS_ANIO, F = quedan > 0 ? aPlazo(m, u, S, d.vence[c], quedan) : S;
  if (d.tipo[c] === DER.FUTURO) return Math.round(d.mult[c] * F);
  if (!(quedan > 0)) return Math.round(d.mult[c] * prima(d.tipo[c], F, d.K[c], 0, 0, 1));
  return Math.round(d.mult[c] * prima(d.tipo[c], F, d.K[c], volatilidad(m, u, F, d.K[c], T, veces), T, exp(-m.macro.i * T)));
}

/** Sustos de la garantía: igual, abajo y arriba, con más volatilidad. Usa d.w y d.S. */
export function asustar(m, c, quedan) {
  const d = m.deriv, u = d.u[c], S = d.S[u], g = m.p[u === INDICE ? 'derivados.garantiaIndice' : 'derivados.garantiaEmpresa'], menos = d.tipo[c] === DER.FUTURO ? d.w[c] : 0;
  d.wIg[c] = valorar(m, c, S, quedan, SUSTO_VOL) - menos;
  d.wAb[c] = valorar(m, c, S * (1 - g), quedan, SUSTO_VOL) - menos;
  d.wAr[c] = valorar(m, c, S * (1 + g), quedan, SUSTO_VOL) - menos;
}

/** Volatilidad, delta, vega y gamma del contrato c. Como poco a 5 sesiones: si no, el último día la cobertura tendría que dar la vuelta entera. */
export function medirContrato(m, c, quedan) {
  const d = m.deriv, u = d.u[c], S = d.S[u], mult = d.mult[c], n = Math.max(GRIEGAS_MIN, quedan), T = n / DIAS_ANIO;
  if (d.tipo[c] === DER.FUTURO) { d.iv[c] = NaN; d.dn[c] = mult * S; d.vega[c] = 0; d.gam[c] = 0; return; }
  const F = aPlazo(m, u, S, d.vence[c], n), s = volatilidad(m, u, F, d.K[c], T), raiz = s * Math.sqrt(T), d1 = ln(F / d.K[c]) / raiz + raiz / 2, f = densidad(d1);
  d.iv[c] = s;
  d.dn[c] = mult * S * (normalAcumulada(d1) - (d.tipo[c] === DER.VENTA ? 1 : 0));
  d.vega[c] = mult * S * f * raiz;
  d.gam[c] = mult * S * f * 0.01 / raiz;
}

/** Índice del miedo: volatilidad que se paga a un mes por el índice, media de la sonrisa. No es la fórmula del VIX. */
const PESOS = [0.054, 0.242, 0.399, 0.242, 0.054];
export function medirMiedo(m) {
  const d = m.deriv;
  let s = 0, w = 0;
  for (let k = 0; k < 5; k++) {
    const v = acotar(d.b[INDICE] * exp(d.x[INDICE] + sonrisa(m, INDICE, k - 2)), SIGMA_MIN, SIGMA_MAX);
    s += PESOS[k] * v * v; w += PESOS[k];
  }
  return Math.sqrt(s / w);
}
