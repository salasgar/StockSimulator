// Cálculos de escalas, marcas y reducción de puntos. Sin DOM: se prueban en Node (tests/ui/graficas.test.js).
import { SESIONES_ANIO, SESIONES_MES, partesFecha, MESES_CORTOS, numero, porcentaje, compacto, euros }
  from '../formato.js';

/** Paso «redondo» (1, 2, 2,5, 5 × 10ⁿ) para tener unas `objetivo` marcas en [min, max]. */
export function pasoRedondo(min, max, objetivo = 5) {
  const crudo = (max - min) / Math.max(1, objetivo);
  if (!(crudo > 0) || !Number.isFinite(crudo)) return 1;
  const mag = 10 ** Math.floor(Math.log10(crudo));
  const n = crudo / mag;
  return (n < 1.5 ? 1 : n < 2.25 ? 2 : n < 3.5 ? 2.5 : n < 7 ? 5 : 10) * mag;
}

/** Múltiplos de `paso` dentro de [min, max], sin ruido de coma flotante. */
export function marcasConPaso(min, max, paso) {
  const dec = Math.max(0, Math.min(12, -Math.floor(Math.log10(paso)) + 2));
  const out = [];
  const k0 = Math.ceil(min / paso - 1e-9), k1 = Math.floor(max / paso + 1e-9);
  for (let k = k0; k <= k1 && out.length < 200; k++) out.push(Number((k * paso).toFixed(dec)));
  return out;
}

/**
 * Dominio y marcas de un eje lineal. Amplía el rango a las marcas redondas vecinas.
 * { cero: true } obliga a incluir el 0. Devuelve { min, max, marcas, paso }.
 */
export function escalaLineal(lo, hi, objetivo = 5, { cero = false } = {}) {
  if (!(lo <= hi)) { lo = 0; hi = 1; }
  if (cero) { lo = Math.min(lo, 0); hi = Math.max(hi, 0); }
  if (hi === lo) { const d = lo === 0 ? 1 : Math.abs(lo) * 0.05; lo -= d; hi += d; }
  const paso = pasoRedondo(lo, hi, objetivo);
  const min = Math.floor(lo / paso + 1e-9) * paso;
  const max = Math.ceil(hi / paso - 1e-9) * paso;
  return { min, max, marcas: marcasConPaso(min, max, paso), paso };
}

/**
 * Dominio y marcas de un eje logarítmico (lo, hi > 0). Con varias décadas: 1, 2, 5 × 10ⁿ (o solo potencias de 10);
 * con menos de una década: marcas lineales redondas, que en log también se leen bien.
 */
export function escalaLog(lo, hi, objetivo = 5) {
  if (!(lo > 0)) lo = hi > 0 ? hi / 10 : 1;
  if (!(hi > lo)) hi = lo * 1.1;
  const min = lo / 1.03, max = hi * 1.03;   // un poco de aire arriba y abajo
  const decadas = Math.log10(max / min);
  let marcas = [];
  if (decadas < 1.2) {
    const paso = pasoRedondo(min, max, objetivo);
    marcas = marcasConPaso(min, max, paso).filter(v => v > 0);
    return { min, max, marcas, paso, log: true };
  }
  const e0 = Math.floor(Math.log10(min)), e1 = Math.ceil(Math.log10(max));
  const mult = decadas * 3 <= objetivo + 1 ? [1, 2, 5] : decadas * 2 <= objetivo + 1 ? [1, 3] : [1];
  const salto = Math.max(1, Math.ceil(decadas / Math.max(1, objetivo)));
  for (let e = e0; e <= e1; e += salto) {
    for (const m of mult) {
      const v = Number((m * 10 ** e).toPrecision(12));
      if (v >= min && v <= max) marcas.push(v);
    }
  }
  return { min, max, marcas, paso: -1, log: true };
}

/** Funciones valor → píxel y píxel → valor de un eje vertical. */
export function proyeccionY(esc, y0, alto) {
  if (esc.log) {
    const l0 = Math.log(esc.min), l1 = Math.log(esc.max), k = alto / (l1 - l0);
    return {
      aPx: v => (v > 0 ? y0 + alto - (Math.log(v) - l0) * k : NaN),
      dePx: py => Math.exp(l0 + (y0 + alto - py) / k),
    };
  }
  const k = alto / (esc.max - esc.min);
  return {
    aPx: v => y0 + alto - (v - esc.min) * k,
    dePx: py => esc.min + (y0 + alto - py) / k,
  };
}

/** Decimales que pide un paso: 0,5 → 1; 2 → 0; 0,25 → 2. */
export function decimalesDePaso(paso) {
  if (!(paso > 0)) return undefined;
  for (let d = 0; d < 10; d++) if (Math.abs(Math.round(paso * 10 ** d) - paso * 10 ** d) < 1e-6) return d;
  return 10;
}

/**
 * Texto de un valor según el formato de un panel: 'numero' | 'compacto' | 'porcentaje' (tanto por uno) |
 * 'variacion' (tanto por uno, con signo) | 'dinero' (céntimos) | 'euros' | función.
 * Con `paso` (marcas de eje), los decimales salen del paso.
 */
export function formatear(v, formato = 'numero', paso) {
  if (typeof formato === 'function') return formato(v, paso);
  if (v !== v || v === null || v === undefined) return '—';
  switch (formato) {
    case 'porcentaje': case 'variacion': {
      const decimales = paso > 0 ? decimalesDePaso(paso * 100) : undefined;
      return porcentaje(v, { decimales, signo: formato === 'variacion' && v !== 0 });
    }
    case 'dinero': case 'euros': {
      const e = formato === 'dinero' ? v / 100 : v;
      if (Math.abs(e) >= 1e5) return euros(e, { compacto: true });
      const p = paso > 0 ? (formato === 'dinero' ? paso / 100 : paso) : undefined;
      return euros(e, p === undefined ? {} : { decimales: Math.min(2, decimalesDePaso(p)) });
    }
    case 'compacto': return compacto(v);
    default:
      if (Math.abs(v) >= 1e6) return compacto(v);
      return numero(v, paso > 0 ? decimalesDePaso(paso) : undefined);
  }
}

// ------------------------------------------------------------------ eje de tiempo en sesiones

const UNIDADES = [1, 5, SESIONES_MES, 3 * SESIONES_MES, 6 * SESIONES_MES, SESIONES_ANIO, 2 * SESIONES_ANIO,
  5 * SESIONES_ANIO, 10 * SESIONES_ANIO, 20 * SESIONES_ANIO, 50 * SESIONES_ANIO, 100 * SESIONES_ANIO];

/**
 * Marcas de un eje de sesiones simuladas entre `desde` y `hasta`, como mucho `objetivo`.
 * Devuelve [{ x, texto, mayor }]: `mayor` = empieza año (o el bloque de años de la unidad).
 */
export function marcasTiempo(desde, hasta, objetivo = 6) {
  const span = Math.max(1, hasta - desde);
  let u = UNIDADES[UNIDADES.length - 1];
  for (const c of UNIDADES) if (span / c <= objetivo) { u = c; break; }
  const out = [];
  for (let x = Math.ceil(desde / u) * u; x <= hasta && out.length < 100; x += u) {
    const f = partesFecha(x);
    let texto;
    if (u >= SESIONES_ANIO) texto = `año ${f.anio}`;
    else if (u >= SESIONES_MES) texto = f.mes === 0 ? `año ${f.anio}` : `${MESES_CORTOS[f.mes]}`;
    else texto = f.sesionMes === 0 ? `${MESES_CORTOS[f.mes]} a. ${f.anio}` : `${f.dia}`;
    out.push({ x, texto, mayor: f.sesionAnio === 0 });
  }
  return out;
}

/** Marcas de un eje numérico cualquiera, con su texto. */
export function marcasNumero(desde, hasta, objetivo, formato) {
  const paso = pasoRedondo(desde, hasta, objetivo);
  return marcasConPaso(desde, hasta, paso).map(x => ({ x, texto: formatear(x, formato, paso), mayor: false }));
}

// ------------------------------------------------------------------ búsqueda y reducción

/** Primer índice i con xs[i] >= v (xs creciente). */
export function buscarDesde(xs, v) {
  let lo = 0, hi = xs.length;
  while (lo < hi) { const m = (lo + hi) >> 1; if (xs[m] < v) lo = m + 1; else hi = m; }
  return lo;
}

/** Índice del punto de xs más cercano a v; −1 si xs está vacío. */
export function indiceCercano(xs, v) {
  const n = xs.length;
  if (!n) return -1;
  const i = buscarDesde(xs, v);
  if (i <= 0) return 0;
  if (i >= n) return n - 1;
  return v - xs[i - 1] <= xs[i] - v ? i - 1 : i;
}

/** Tramo de índices [i0, i1] que hay que pintar para ver [desde, hasta] (con un punto de margen a cada lado). */
export function tramoVisible(xs, desde, hasta) {
  const n = xs.length;
  if (!n) return [0, -1];
  const i0 = Math.max(0, buscarDesde(xs, desde) - 1);
  const i1 = Math.min(n - 1, buscarDesde(xs, hasta));
  return [i0, i1];
}

/**
 * Reducción mínimo-máximo por columna de píxel: de cada columna se quedan el primero, el mínimo, el máximo y el
 * último (en orden de aparición). Así una serie de 50 000 puntos se pinta con ~4 por píxel sin perder picos.
 * xs, ys: arrays; [i0, i1]: tramo; aCol(x) → columna. Los NaN se conservan (cortan la línea).
 * Devuelve un Int32Array de índices.
 */
export function reducirMinMax(xs, ys, i0, i1, aCol) {
  const n = i1 - i0 + 1;
  if (n <= 0) return new Int32Array(0);
  const out = new Int32Array(Math.min(n, 4 * n));
  let k = 0, col = NaN, iP = -1, iMin = -1, iMax = -1, iU = -1;
  const vaciar = () => {
    if (iP < 0) return;
    const ids = [iP, iMin, iMax, iU].sort((a, b) => a - b);
    let prev = -1;
    for (const i of ids) if (i !== prev) { out[k++] = i; prev = i; }
    iP = -1;
  };
  for (let i = i0; i <= i1; i++) {
    const y = ys[i];
    if (y !== y) { vaciar(); out[k++] = i; col = NaN; continue; }
    const c = Math.floor(aCol(xs[i]));
    if (c !== col) { vaciar(); col = c; iP = iMin = iMax = iU = i; continue; }
    if (y < ys[iMin]) iMin = i;
    if (y > ys[iMax]) iMax = i;
    iU = i;
  }
  vaciar();
  return out.subarray(0, k);
}

/** Mínimo y máximo de los finitos de ys en [i0, i1] (con `positivos`, solo > 0). null si no hay. */
export function extremos(ys, i0, i1, positivos = false) {
  let lo = Infinity, hi = -Infinity;
  for (let i = i0; i <= i1; i++) {
    const v = ys[i];
    if (!(v === v) || v === Infinity || v === -Infinity || (positivos && v <= 0)) continue;
    if (v < lo) lo = v;
    if (v > hi) hi = v;
  }
  return lo <= hi ? [lo, hi] : null;
}

// ------------------------------------------------------------------ histograma

/**
 * Cuenta `valores` en `cubos` intervalos iguales entre min y max (si no se dan, los de los datos).
 * Devuelve { bordes (cubos+1), cuentas, n, media, desv }.
 */
export function contarHistograma(valores, cubos = 30, min, max) {
  let n = 0, s = 0, s2 = 0, lo = Infinity, hi = -Infinity;
  for (const v of valores) {
    if (!(v === v) || !Number.isFinite(v)) continue;
    n++; s += v; s2 += v * v;
    if (v < lo) lo = v;
    if (v > hi) hi = v;
  }
  min ??= lo; max ??= hi;
  if (!(max > min)) { min = (min || 0) - 0.5; max = min + 1; }
  const ancho = (max - min) / cubos;
  const cuentas = new Float64Array(cubos);
  for (const v of valores) {
    if (!(v === v) || v < min || v > max) continue;
    cuentas[Math.min(cubos - 1, Math.floor((v - min) / ancho))]++;
  }
  const media = n ? s / n : NaN;
  const desv = n > 1 ? Math.sqrt(Math.max(0, (s2 - n * media * media) / (n - 1))) : NaN;
  const bordes = Array.from({ length: cubos + 1 }, (_, i) => min + i * ancho);
  return { bordes, cuentas, n, media, desv };
}
