// Funciones matemáticas deterministas: dan el mismo resultado, bit a bit, en cualquier navegador.
// exp y ln son la transcripción de fdlibm (Sun Microsystems); solo usan + − × ÷ y manipulación de bits.

const f64 = new Float64Array(1);
const u32 = new Uint32Array(f64.buffer);   // [bajo, alto] en máquinas little-endian (todas las actuales)

const LN2_HI = 6.93147180369123816490e-01;
const LN2_LO = 1.90821492927058770002e-10;
const DOS54 = 18014398509481984;

/** 2^k para −1022 ≤ k ≤ 1023. */
function dosA(k) { u32[0] = 0; u32[1] = (k + 1023) << 20; return f64[0]; }

/** Logaritmo natural. */
export function ln(x) {
  if (x !== x || x < 0) return NaN;
  if (x === 0) return -Infinity;
  if (x === Infinity) return x;
  let k = 0;
  if (x < 2.2250738585072014e-308) { k = -54; x *= DOS54; }
  f64[0] = x;
  let hx = u32[1] | 0;
  k += (hx >> 20) - 1023;
  hx &= 0x000fffff;
  const i = (hx + 0x95f64) & 0x100000;
  u32[1] = hx | (i ^ 0x3ff00000);
  k += i >> 20;
  const f = f64[0] - 1;
  if (f === 0) return k * LN2_HI + k * LN2_LO;
  const s = f / (2 + f), z = s * s, w = z * z;
  const t1 = w * (3.999999999940941908e-01 + w * (2.222219843214978396e-01 + w * 1.531383769920937332e-01));
  const t2 = z * (6.666666666666735130e-01 + w * (2.857142874366239149e-01 + w * (1.818357216161805012e-01 + w * 1.479819860511658591e-01)));
  const R = t2 + t1;
  if (((hx - 0x6147a) | (0x6b851 - hx)) > 0) {
    const h = 0.5 * f * f;
    if (k === 0) return f - (h - s * (h + R));
    return k * LN2_HI - ((h - (s * (h + R) + k * LN2_LO)) - f);
  }
  if (k === 0) return f - s * (f - R);
  return k * LN2_HI - ((s * (f - R) - k * LN2_LO) - f);
}

/** Exponencial. */
export function exp(x) {
  if (x !== x) return NaN;
  if (x > 709.782712893384) return Infinity;
  if (x < -745.1332191019411) return 0;
  let k = 0, hi = x, lo = 0;
  if (x > 0.34657359027997264 || x < -0.34657359027997264) {
    k = Math.trunc(1.44269504088896338700 * x + (x < 0 ? -0.5 : 0.5));
    hi = x - k * LN2_HI;
    lo = k * LN2_LO;
    x = hi - lo;
  }
  const t = x * x;
  const c = x - t * (1.66666666666666019037e-01 + t * (-2.77777777770155933842e-03 + t * (6.61375632143793436117e-05
    + t * (-1.65339022054652515390e-06 + t * 4.13813679705723846039e-08))));
  if (k === 0) return 1 - ((x * c) / (c - 2) - x);
  const y = 1 - ((lo - (x * c) / (2 - c)) - hi);
  if (k > 1023) return y * 2 * dosA(k - 1);
  if (k >= -1022) return y * dosA(k);
  return y * dosA(k + 54) / DOS54;
}

/** x elevado a y, para x ≥ 0 (vale también con x negativo si y es entero). */
export function pot(x, y) {
  if (y === 0) return 1;
  if (y === 1) return x;
  if (y === 2) return x * x;
  if (y === 0.5) return Math.sqrt(x);
  if (x === 0) return y > 0 ? 0 : Infinity;
  if (x < 0) {
    if (y !== Math.floor(y)) return NaN;
    const p = exp(y * ln(-x));
    return y % 2 === 0 ? p : -p;
  }
  return exp(y * ln(x));
}

/** Tangente hiperbólica. */
export function tanh(x) {
  if (x !== x) return NaN;
  if (x > 20) return 1;
  if (x < -20) return -1;
  if (x > -1e-4 && x < 1e-4) return x - x * x * x / 3;
  const e = exp(2 * x);
  return (e - 1) / (e + 1);
}

const MEDIO_PI = 1.5707963267948966;
/** Tangente, solo para |x| < π/2 (fuera devuelve NaN). */
export function tan(x) {
  const a = Math.abs(x);
  if (!(a < MEDIO_PI)) return NaN;
  const y = a > 0.7853981633974483 ? MEDIO_PI - a : a;
  const z = y * y;
  const sen = y * (1 - z / 6 * (1 - z / 20 * (1 - z / 42 * (1 - z / 72 * (1 - z / 110 * (1 - z / 156 * (1 - z / 210)))))));
  const cos = 1 - z / 2 * (1 - z / 12 * (1 - z / 30 * (1 - z / 56 * (1 - z / 90 * (1 - z / 132 * (1 - z / 182 * (1 - z / 240)))))));
  const t = y === a ? sen / cos : cos / sen;
  return x < 0 ? -t : t;
}

/** Inversa de la normal típica (Acklam, error relativo < 1,2e-9). Un sorteo uniforme = una normal. */
export function normalInversa(p) {
  if (p <= 0) return -Infinity;
  if (p >= 1) return Infinity;
  if (p < 0.02425 || p > 0.97575) {
    const q = Math.sqrt(-2 * ln(p < 0.5 ? p : 1 - p));
    const v = (((((-7.784894002430293e-03 * q - 3.223964580411365e-01) * q - 2.400758277161838) * q - 2.549732539343734) * q
      + 4.374664141464968) * q + 2.938163982698783)
      / ((((7.784695709041462e-03 * q + 3.224671290700398e-01) * q + 2.445134137142996) * q + 3.754408661907416) * q + 1);
    return p < 0.5 ? v : -v;
  }
  const q = p - 0.5, r = q * q;
  return (((((-3.969683028665376e+01 * r + 2.209460984245205e+02) * r - 2.759285104469687e+02) * r + 1.383577518672690e+02) * r
    - 3.066479806614716e+01) * r + 2.506628277459239) * q
    / (((((-5.447609879822406e+01 * r + 1.615858368580409e+02) * r - 1.556989798598866e+02) * r + 6.680131188771972e+01) * r
    - 1.328068155288572e+01) * r + 1);
}

export function acotar(x, min, max) { return x < min ? min : x > max ? max : x; }
