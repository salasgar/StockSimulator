// Cómo le ha ido a cada estrategia (doc. 3 §3.1), con las series diarias del «fondo» formado por todos sus inversores.
// Son las cifras de UNA simulación: con una sola no se sabe qué estrategia es mejor (inferencia.js).
import { ln, exp } from '../mates.js';
import { momentos, recta, DIAS_ANIO } from './estadistica.js';
import { caidaMaxima } from './crashes.js';

/** Días en que el fondo tenía dinero la víspera: los demás no tienen rentabilidad (el registro pone 0) y se saltan. */
const activo = (s, t) => t > 0 && s.patrimonio[t - 1] > 0;

/**
 * Tasa interna de rendimiento anual (ponderada por dinero): la rentabilidad fija con la que el dinero inicial y los flujos (al cierre de cada día) acaban en
 * `final`. NaN si no la hay entre −5 % y +5 % diario.
 */
export function tir(inicial, flujos, final) {
  const f = (i) => { let b = inicial; for (let t = 0; t < flujos.length; t++) b = b * (1 + i) + flujos[t]; return b - final; };
  let a = -0.05, b = 0.05, fa = f(a);
  if (!(fa * f(b) <= 0)) return NaN;
  for (let k = 0; k < 60; k++) { const c = (a + b) / 2, fc = f(c); if (fa * fc <= 0) b = c; else { a = c; fa = fc; } }
  return exp(ln(1 + (a + b) / 2) * DIAS_ANIO) - 1;
}
/** s: una de e.estrategias. Todo anual y en tanto por uno. `ventaja` es la medida principal. */
export function metricasEstrategia(s, e) {
  const n = s.patrimonio.length, x = [], indice = [], neta = [], sinRiesgo = [], valor = [1];
  let lnNeta = 0, lnBruta = 0, lnIndice = 0, primero = -1, ultimo = -1, vidas = 0, muertes = 0, nacen = 0, costes = 0, dinero = 0;
  for (let t = 1; t < n; t++) {
    if (!activo(s, t)) continue;
    const i = e.total[t] / e.total[t - 1] - 1, r = s.rentNeta[t], k = e.tipo ? e.tipo[t - 1] / DIAS_ANIO : 0;
    if (primero < 0) primero = t;
    ultimo = t;
    lnNeta += ln(1 + r); lnBruta += ln(1 + s.rentBruta[t]); lnIndice += ln(1 + i);
    neta.push(r); indice.push(i - k); sinRiesgo.push(r - k); x.push(lnNeta); valor.push(valor[valor.length - 1] * (1 + r));
    vidas += s.inversores[t - 1]; muertes += s.muertes[t]; nacen += s.nacimientos[t]; costes += s.costes[t]; dinero += s.patrimonio[t - 1];
  }
  const dias = neta.length, a = DIAS_ANIO / dias, m = momentos(neta), q = momentos(sinRiesgo), al = recta(indice, sinRiesgo), h = vidas > 0 ? muertes / vidas * DIAS_ANIO : NaN;
  let peor = NaN;
  for (let t = DIAS_ANIO; t <= dias; t++) { const v = valor[t] / valor[t - DIAS_ANIO] - 1; if (!(v >= peor)) peor = v; }
  const cuota = (t) => { let w = 0; for (const z of e.estrategias) w += z.patrimonio[t]; return w > 0 ? s.patrimonio[t] / w : NaN; };
  const rpt = dias ? exp(lnNeta * a) - 1 : NaN, flujos = dias ? Array.from(s.flujo.subarray ? s.flujo.subarray(primero, ultimo + 1) : s.flujo.slice(primero, ultimo + 1)) : [];
  // Si se quedó sin nadie y volvió a tener gente, la TIR no tiene sentido (el saldo pasa por cero).
  const tirFondo = dias && ultimo - primero + 1 === dias ? tir(s.patrimonio[primero - 1], flujos, s.patrimonio[ultimo]) : NaN;
  return {
    etiqueta: s.etiqueta, familia: s.familia, anios: dias / DIAS_ANIO, ventaja: (lnNeta - lnIndice) * a, rpt, rptBruta: dias ? exp(lnBruta * a) - 1 : NaN, tir: tirFondo, malMomento: rpt - tirFondo,
    volatilidad: Math.sqrt(m.varianza * DIAS_ANIO), sharpe: q.media / Math.sqrt(q.varianza) * Math.sqrt(DIAS_ANIO), beta: al.b, alfa: al.a * DIAS_ANIO,
    caidaMaxima: caidaMaxima(valor).caida, peorAnio: peor, costes: dinero > 0 ? costes / dinero * DIAS_ANIO : NaN,
    ruinaAnual: h, ruina10: 1 - exp(-10 * h), ruina30: 1 - exp(-30 * h), descendencia: vidas > 0 ? (nacen - muertes) / vidas * DIAS_ANIO : NaN,
    cuotaInicial: cuota(0), cuotaFinal: cuota(n - 1), inversoresFinal: s.inversores[n - 1],
  };
}
/** Pendiente anual de ln(cuota de patrimonio), con un punto al mes y hasta que se queda sin dinero. */
export function ritmoCuota(s, e) {
  const x = [], y = [];
  for (let t = 0; t < s.patrimonio.length; t += 21) {
    let w = 0;
    for (const z of e.estrategias) w += z.patrimonio[t];
    if (!(s.patrimonio[t] > 0)) break;
    x.push(t / DIAS_ANIO); y.push(ln(s.patrimonio[t] / w));
  }
  return x.length > 2 ? recta(x, y).b : NaN;
}
/** Número efectivo de estrategias: 1/Σcuota². Con n iguales, n; con una sola, 1. */
export function numeroEfectivo(pesos) {
  let s = 0, q = 0;
  for (const w of pesos) if (w > 0) { s += w; q += w * w; }
  return q > 0 ? s * s / q : 0;
}
/**
 * Por qué cambió ln(cuota) entre los días a y b (doc. 3 §3.1): { total, ventaja (sobre la media de todos), fuga (gastos y sueldo), mutacion, ruina }; las cuatro
 * partes suman el total (`resto` es lo que falta por redondeo de las series). ln(W_t/W_{t−1}) = ln(1+r) + ln(1 + F/(W_{t−1}(1+r))), y el segundo sumando se
 * reparte en proporción a cada parte del flujo. NaN si se queda sin dinero por el camino. Lo que se pierde en ruinas sale de los sucesos.
 */
export function descomponerCuota(s, e, a = 0, b = s.patrimonio.length - 1) {
  const suya = partes([s], e, a, b), todos = partes(e.estrategias, e, a, b), r = {};
  for (const k of Object.keys(suya)) r[k] = suya[k] - todos[k];
  // Entre estrategias la mutación se compensa: en el total es 0 salvo redondeo.
  return { total: r.total, ventaja: r.ventaja, fuga: r.fuga, mutacion: r.mutacion, ruina: r.ruina, resto: r.total - r.ventaja - r.fuga - r.mutacion - r.ruina };
}
function partes(lista, e, a, b) {
  const p = { total: 0, ventaja: 0, fuga: 0, mutacion: 0, ruina: 0 }, quien = new Set(lista.map((s) => s.etiqueta)), perdido = new Map(), desde = e.desde || 0;
  for (const u of e.sucesos || []) if (u.tipo === 'ruina' && quien.has(u.estrategia)) { const w = u.patrimonio === undefined ? u.valor : u.patrimonio; if (w === w && w !== undefined) perdido.set(u.dia - desde, (perdido.get(u.dia - desde) || 0) - w); }
  for (let t = a + 1; t <= b; t++) {
    let antes = 0, hoy = 0, F = 0, muta = 0;
    for (const s of lista) { antes += s.patrimonio[t - 1]; hoy += s.patrimonio[t]; F += s.flujo[t]; muta += s.mutaEntra[t] - s.mutaSale[t]; }
    if (!(antes > 0) || !(hoy > 0)) return { total: NaN, ventaja: NaN, fuga: NaN, mutacion: NaN, ruina: NaN };
    const base = hoy - F, z = F / base, g = Math.abs(z) < 1e-6 ? 1 - z / 2 : ln(1 + z) / z, ruina = perdido.get(t) || 0;
    p.total += ln(hoy / antes); p.ventaja += ln(base / antes);
    p.mutacion += g * muta / base; p.ruina += g * ruina / base; p.fuga += g * (F - muta - ruina) / base;
  }
  return p;
}
/** Todas las estrategias, de mayor a menor ventaja. */
export function clasificacion(e) {
  return e.estrategias.map((s) => ({ ...metricasEstrategia(s, e), ritmoCuota: ritmoCuota(s, e) })).sort((a, b) => (b.ventaja === b.ventaja ? b.ventaja : -Infinity) - (a.ventaja === a.ventaja ? a.ventaja : -Infinity) || 0);
}
