// El oro y la plata frente a los mercados reales y en los crashes (reparto/diseno/5-oro-plata.md, apartados 6 y 7). Funciones puras sobre la entrada del
// análisis (registro/entrada.js): e.metales = { oro: { precio, ref, … }, plata: { … }, relacion, tipoReal }, con las series del canal 'metales'. Sin metales,
// e.metales no existe y todo devuelve vacío.
import { ln } from '../mates.js';
import { momentos, ordenar, cuantilDe, correlacion, recta } from './estadistica.js';

const ANIO = 252, MES = 21, SEMANA = 5;
/** Una burbuja de metal: el precio real se multiplica al menos por 2 en 504 sesiones o menos y después cae al menos a la mitad (la plata de 1979-80). */
export const BURBUJA_METAL = Object.freeze({ sube: 2, ventana: 504, cae: 0.5 });

/** Rendimientos logarítmicos cada `cada` sesiones de una serie (sin los tramos sin dato). */
function rendimientos(p, cada) {
  const r = [];
  for (let t = cada; t < p.length; t += cada) if (p[t] > 0 && p[t - cada] > 0) r.push(ln(p[t] / p[t - cada]));
  return Float64Array.from(r);
}
/** Lo mismo con dos series a la vez, solo donde las dos tienen dato. */
function pares(x, y, cada) {
  const a = [], b = [];
  for (let t = cada; t < x.length; t += cada) if (x[t] > 0 && x[t - cada] > 0 && y[t] > 0 && y[t - cada] > 0) { a.push(ln(x[t] / x[t - cada])); b.push(ln(y[t] / y[t - cada])); }
  return [Float64Array.from(a), Float64Array.from(b)];
}
/** El precio descontada la inflación (e.precios: nivel de precios del registro). */
function real(e, p) { const q = new Float64Array(p.length); for (let t = 0; t < p.length; t++) q[t] = p[t] / e.precios[t]; return q; }
/** Peor caída desde un máximo anterior (positiva: 0,6 = un 60 %). */
function peorCaida(p) { let max = 0, peor = 0; for (const x of p) if (x > 0) { if (x > max) max = x; else peor = Math.max(peor, 1 - x / max); } return peor; }
const dentro = (x, [a, b]) => x >= a && x <= b;

/**
 * Los hechos de los metales: M1-M5 (contra los que se ajusta, solo con ruido, correlación y memoria) y M6, M8 y M9 (que se comprueban sin tocar nada).
 * → { medidas, hechos: [{ id, nombre, valor, rango, cumple }] }. Con un solo metal, los que necesitan los dos salen en NaN.
 */
export function hechosMetales(e) {
  const x = e.metales;
  if (!x) return { medidas: {}, hechos: [] };
  const o = x.oro, s = x.plata, md = {};
  const vol = (v) => (v ? Math.sqrt(momentos(rendimientos(v.precio, MES)).varianza * 12) : NaN);
  md.volOro = vol(o); md.volPlata = vol(s); md.cocienteVol = md.volPlata / md.volOro;
  md.correlacionSemanal = o && s ? correlacion(...pares(o.precio, s.precio, SEMANA)) : NaN;
  const rel = x.relacion ? ordenar(Float64Array.from(x.relacion).filter((v) => v > 0)) : new Float64Array(0);
  md.relacionMediana = rel.length ? cuantilDe(rel, 0.5) : NaN; md.relacionP5 = rel.length ? cuantilDe(rel, 0.05) : NaN; md.relacionP95 = rel.length ? cuantilDe(rel, 0.95) : NaN;
  md.peorCaidaRealOro = o ? peorCaida(real(e, o.precio)) : NaN;
  md.correlacionAnualBolsa = o ? correlacion(...pares(o.precio, e.global, ANIO)) : NaN;
  const ro = o ? real(e, o.precio) : null;
  md.rentRealOro = ro && ro.length > ANIO ? ln(ro[ro.length - 1] / ro[0]) / ((ro.length - 1) / ANIO) : NaN;
  if (o && x.tipoReal) {      // M8: rendimiento real anual del oro frente al cambio del tipo real que se espera en ese año (aquí entran las sorpresas, no el nivel)
    const a = [], b = [];
    for (let t = ANIO; t < ro.length; t += ANIO) if (ro[t] > 0 && ro[t - ANIO] > 0) { a.push(100 * (x.tipoReal[t] - x.tipoReal[t - ANIO])); b.push(ln(ro[t] / ro[t - ANIO])); }
    md.pendienteTipoReal = a.length > 2 ? recta(Float64Array.from(a), Float64Array.from(b)).b : NaN;
  } else md.pendienteTipoReal = NaN;
  const h = (id, nombre, valor, rango) => ({ id, nombre, valor, rango, cumple: valor === valor ? dentro(valor, rango) : null });
  return { medidas: md, hechos: [
    h('M1', 'Volatilidad anual del oro (con rendimientos mensuales)', md.volOro, [0.14, 0.22]),
    h('M2', 'La plata se mueve más que el oro (cociente de volatilidades)', md.cocienteVol, [1.5, 2.5]),
    h('M3', 'Correlación semanal oro-plata', md.correlacionSemanal, [0.5, 0.8]),
    h('M4', 'Relación oro/plata: mediana', md.relacionMediana, [40, 90]),
    h('M4b', 'Relación oro/plata: percentiles 5 y 95 dentro de 16-126', md.relacionP5 >= 16 && md.relacionP95 <= 126 ? 1 : md.relacionMediana === md.relacionMediana ? 0 : NaN, [1, 1]),
    h('M5', 'Peor caída real del oro', md.peorCaidaRealOro, [0.30, 0.85]),
    h('M6', 'Correlación anual oro-bolsa', md.correlacionAnualBolsa, [-0.4, 0.2]),
    h('M8', 'Rendimiento real del oro por punto de cambio del tipo real (solo se describe)', md.pendienteTipoReal, [-Infinity, Infinity]),
    h('M9', 'Rentabilidad real anual del oro (es una entrada: tendencia − custodia ± lo de aquí)', md.rentRealOro, [-Infinity, Infinity]),
  ] };
}

/**
 * Qué hicieron el oro y la plata en cada crash de la bolsa (crashes de analisis/crashes.js, con días en posiciones de la serie): entre el pico y el suelo de la
 * bolsa, el rendimiento del metal y en qué se reparte (en logaritmo): la parte de fuera (lo que se movió ref) y la de dentro (lo que se apartó el precio de ref).
 * → [{ pico, suelo, bolsa, oro: { rend, fuera, dentro }, plata: { … } }]
 */
export function metalesEnCrashes(e, crashes) {
  const x = e.metales;
  if (!x) return [];
  const parte = (v, a, b) => {
    if (!v || !(v.precio[a] > 0 && v.precio[b] > 0)) return null;
    const fuera = ln(v.ref[b] / v.ref[a]), total = ln(v.precio[b] / v.precio[a]);
    return { rend: v.precio[b] / v.precio[a] - 1, fuera, dentro: total - fuera };
  };
  return crashes.map((c) => ({ pico: c.pico, suelo: c.suelo, bolsa: e.global[c.suelo] / e.global[c.pico] - 1, oro: parte(x.oro, c.pico, c.suelo), plata: parte(x.plata, c.pico, c.suelo) }));
}

/**
 * Burbujas de cada metal (BURBUJA_METAL), con el precio real. En el máximo de cada una, qué parte de la subida (en logaritmo, desde el mínimo de antes) es de
 * fuera (ref) y qué parte de dentro (precio − ref). → { oro: [{ inicio, pico, fin, subida, parteDentro }], plata: [...] }. Una que no ha caído aún a la mitad no cuenta.
 */
export function burbujasMetal(e, op = {}) {
  const x = e.metales, { sube, ventana, cae } = { ...BURBUJA_METAL, ...op }, r = {};
  if (!x) return r;
  for (const id of ['oro', 'plata']) {
    const v = x[id];
    if (!v) continue;
    const q = real(e, v.precio), lista = [];
    let desde = 0;
    for (let t = 1; t < q.length; t++) {
      let j = -1;
      for (let k = Math.max(desde, t - ventana); k < t; k++) if (q[k] > 0 && (j < 0 || q[k] < q[j])) j = k;
      if (j < 0 || !(q[t] >= sube * q[j])) continue;
      let pico = t, fin = -1;
      for (let k = t + 1; k < q.length; k++) {
        if (q[k] > q[pico]) pico = k;
        else if (q[k] <= cae * q[pico]) { fin = k; break; }
      }
      if (fin < 0) break;
      const total = ln(q[pico] / q[j]), deFuera = ln(v.ref[pico] / e.precios[pico] / (v.ref[j] / e.precios[j]));
      lista.push({ inicio: j, pico, fin, subida: q[pico] / q[j] - 1, parteDentro: total > 0 ? (total - deFuera) / total : NaN });
      desde = fin; t = fin;
    }
    r[id] = lista;
  }
  return r;
}
