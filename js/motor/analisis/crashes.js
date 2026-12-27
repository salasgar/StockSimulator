// Detector de caídas sobre una serie de cierres (sin dividendos). Cada definición, al lado de su constante.
// Los días son posiciones en la serie; quien tenga un primer día distinto de 0 suma `desde`.
import { ln } from '../mates.js';

export const CRASH = Object.freeze({ umbral: 0.20, ventana: 42, sinMinimos: 126, recupera: 0.5 });
const ULP = 1e-9;   // que un −20 % justo no dependa del redondeo

/**
 * Crashes: el cierre queda un `umbral` o más por debajo del máximo de las `ventana` sesiones anteriores. El suceso dura hasta que se recupera la mitad de lo
 * perdido o pasan `sinMinimos` sesiones sin mínimo nuevo; mientras dura, no se abre otro. Uno nuevo solo mira los máximos posteriores al suelo del anterior.
 * → [{ pico, apertura, suelo, cierre, caida (−0,35), duracion (pico → suelo), aperturaEn (pico → apertura), recuperacion (día en que se vuelve al
 *      precio del pico, o null), abierto (la serie se acaba antes de cerrarlo) }]
 */
export function detectarCrashes(p, op = {}) {
  const { umbral, ventana, sinMinimos, recupera } = { ...CRASH, ...op }, salida = [];
  let c = null, desde = 0;
  for (let t = 1; t < p.length; t++) {
    if (!(p[t] > 0)) continue;
    if (!c) {
      let pico = -1;
      for (let i = Math.max(desde, t - ventana); i < t; i++) if (p[i] > 0 && (pico < 0 || p[i] >= p[pico])) pico = i;
      if (pico < 0 || p[t] / p[pico] - 1 > -umbral + ULP) continue;
      c = { pico, apertura: t, suelo: t };
      continue;
    }
    if (p[t] < p[c.suelo]) c.suelo = t;
    else if (p[t] >= p[c.suelo] + recupera * (p[c.pico] - p[c.suelo]) || t - c.suelo >= sinMinimos) { salida.push(completar(p, c, t, false)); desde = c.suelo; c = null; }
  }
  if (c) salida.push(completar(p, c, p.length - 1, true));
  return salida;
}
function completar(p, c, cierre, abierto) {
  return { pico: c.pico, apertura: c.apertura, suelo: c.suelo, cierre, caida: p[c.suelo] / p[c.pico] - 1, duracion: c.suelo - c.pico, aperturaEn: c.apertura - c.pico,
    recuperacion: vuelta(p, c.suelo, p[c.pico]), abierto };
}
function vuelta(p, desde, nivel) { for (let t = desde; t < p.length; t++) if (p[t] >= nivel) return t; return null; }

/**
 * Fases bajistas, con la regla de siempre: empieza en un máximo desde el que se cae `umbral` o más y acaba en el mínimo desde el que se sube `rebote`
 * o más. Con 0,20/0,20 es como se cuentan los «mercados bajistas»; con 0,10/0,10, las correcciones. → [{ pico, suelo, caida, duracion, recuperacion, abierto }]
 */
export function fasesBajistas(p, umbral = 0.20, rebote = umbral) {
  const salida = [];
  let baja = false, max = -1, min = -1;
  const anotar = (abierto) => salida.push({ pico: max, suelo: min, caida: p[min] / p[max] - 1, duracion: min - max, recuperacion: vuelta(p, min, p[max]), abierto });
  for (let t = 0; t < p.length; t++) {
    if (!(p[t] > 0)) continue;
    if (!baja) {
      if (max < 0 || p[t] >= p[max]) max = t;
      else if (p[t] / p[max] - 1 <= -umbral + ULP) { baja = true; min = t; }
    } else if (p[t] < p[min]) min = t;
    else if (p[t] / p[min] - 1 >= rebote - ULP) { anotar(false); baja = false; max = t; }
  }
  if (baja) anotar(true);
  return salida;
}

/** Caídas de `umbral` o más desde el máximo HISTÓRICO, una por cada vez que se pierde: [{ pico, suelo, caida, recuperacion (null = aún no) }]. */
export function caidasDesdeMaximo(p, umbral = 0.5) {
  const salida = [];
  let max = -1, min = -1;
  const cerrar = (t) => { if (min >= 0 && p[min] / p[max] - 1 <= -umbral + ULP) salida.push({ pico: max, suelo: min, caida: p[min] / p[max] - 1, recuperacion: t }); };
  for (let t = 0; t < p.length; t++) {
    if (!(p[t] > 0)) continue;
    if (max < 0 || p[t] >= p[max]) { cerrar(t); max = t; min = -1; } else if (min < 0 || p[t] < p[min]) min = t;
  }
  if (max >= 0) cerrar(null);
  return salida;
}
/** La mayor caída desde un máximo anterior: { caida (negativa o 0), pico, suelo }. */
export function caidaMaxima(p) {
  let max = -1, r = { caida: 0, pico: -1, suelo: -1 };
  for (let t = 0; t < p.length; t++) {
    if (!(p[t] >= 0)) continue;
    if (max < 0 || p[t] >= p[max]) max = t;
    else if (p[t] / p[max] - 1 < r.caida) r = { caida: p[t] / p[max] - 1, pico: max, suelo: t };
  }
  return r;
}
/** Sesiones con una bajada de `umbral` o más: [{ dia, caida }]. */
export function desplomes(p, umbral = 0.07) {
  const s = [];
  for (let t = 1; t < p.length; t++) if (p[t] / p[t - 1] - 1 <= -umbral + ULP) s.push({ dia: t, caida: p[t] / p[t - 1] - 1 });
  return s;
}

/**
 * Todo a la vez, sobre la entrada del análisis (LEEME.md). Un crash sectorial es el del índice de un sector que no se solapa (de pico a cierre) con uno global.
 * → { crashes, bajistas, correcciones, desplomes, sectoriales: [{ sector, … }] }, cada uno con `tipo`.
 */
export function detectarCaidas(e, op = {}) {
  const con = (tipo, l) => l.map((x) => ({ tipo, ...x })), crashes = con('crash', detectarCrashes(e.global, op)), sectoriales = [];
  for (const s of Object.keys(e.sectores || {})) for (const c of detectarCrashes(e.sectores[s], op)) {
    if (!crashes.some((g) => c.pico <= g.cierre && g.pico <= c.cierre)) sectoriales.push({ tipo: 'sector', sector: s, ...c });
  }
  return { crashes, bajistas: con('bajista', fasesBajistas(e.global, 0.20)), correcciones: con('correccion', fasesBajistas(e.global, 0.10)),
    desplomes: con('desplome', desplomes(e.global)), sectoriales: sectoriales.sort((a, b) => a.pico - b.pico) };
}
/** Variación logarítmica de una serie entre dos días. */
export const cambioLn = (s, a, b) => (s[a] > 0 && s[b] > 0 ? ln(s[b] / s[a]) : NaN);
// La explicación de cada crash está en explicar.js.
