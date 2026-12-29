// Plantel: qué estrategias juegan en este mundo y cómo se leen sus genes.
// m.estr[i] es un índice en m.plantel (lista de etiquetas), NUNCA en INDICE.js: así añadir un fichero de estrategia no
// cambia las simulaciones que no la usan. Etiqueta = id de la estrategia, o 'id#algo' para tener varias copias iguales
// (liga de monos: 'mono#1' … 'mono#25'; etiqueta gemela: 'momentum' y 'momentum#b').
import { GENES_COMUNES, GEN, GEN_N, GEN_DEUDA, COMUNES_N } from './contratos.js';
import { exp, ln } from './mates.js';
import { ESTRATEGIAS } from './estrategias/INDICE.js';

const POR_ID = new Map(ESTRATEGIAS.map((e) => [e.id, e]));
export function estrategiaPorId(etiqueta) {
  const e = POR_ID.get(String(etiqueta).split('#')[0]);
  if (!e) throw new Error(`no existe la estrategia «${etiqueta}»`);
  return e;
}

/**
 * Composición por defecto: todas a partes iguales, menos las que llevan porDefecto: false. Con el mercado de derivados o algún metal encendido, 2 para cada
 * una de esas, `pesoDerivados` para cada estrategia que usa derivados (derivados: true) y `pesoMetales` para cada una que usa metales (metales: true); con
 * peso 0 no están ni en el plantel. Se llama con { derivados, pesoDerivados, metales, pesoMetales } o, como antes, con (conDerivados, peso).
 */
export function composicionPorDefecto(op = false, peso = 1) {
  const { derivados = false, pesoDerivados = 1, metales = false, pesoMetales = 1 } = op !== null && typeof op === 'object' ? op : { derivados: op, pesoDerivados: peso };
  const de = (clave, w) => ESTRATEGIAS.filter((e) => e[clave] === true).map((e) => [e.id, w]);
  return Object.fromEntries(ESTRATEGIAS.filter((e) => e.porDefecto !== false).map((e) => [e.id, derivados || metales ? 2 : 1])
    .concat(derivados && pesoDerivados > 0 ? de('derivados', pesoDerivados) : [], metales && pesoMetales > 0 ? de('metales', pesoMetales) : []));
}

/**
 * Reparte n inversores según los pesos de la composición ({ etiqueta: peso }). Un peso 0 deja la estrategia en el plantel
 * sin sembrarla: solo entra por mutación. Devuelve { etiquetas, cuantos }.
 */
export function repartirPlantel(composicion, n) {
  const etiquetas = Object.keys(composicion);
  if (!etiquetas.length || etiquetas.length > 255) throw new Error('la composición necesita entre 1 y 255 estrategias');
  etiquetas.forEach(estrategiaPorId);
  const pesos = etiquetas.map((e) => Number(composicion[e]));
  const total = pesos.reduce((s, p) => s + p, 0);
  if (!(total > 0) || pesos.some((p) => !(p >= 0))) throw new Error('los pesos de la composición no son válidos');
  const cuantos = pesos.map((p) => Math.floor(n * p / total));
  let faltan = n - cuantos.reduce((s, c) => s + c, 0);
  const orden = pesos.map((p, i) => i).sort((i, j) => (n * pesos[j] / total - cuantos[j]) - (n * pesos[i] / total - cuantos[i]) || i - j);
  for (let k = 0; faltan > 0; k++, faltan--) cuantos[orden[k]]++;
  return { etiquetas, cuantos };
}

/** Objeto de la estrategia número e del plantel. */
export function estrategiaDe(m, e) {
  const t = m.tmp;
  if (!t.plantel) t.plantel = m.plantel.map(estrategiaPorId);
  return t.plantel[e];
}

/** Genes de la estrategia e: los comunes y detrás los suyos. El gen k está en m.genes[i * GEN_N + k]. */
export function genesDe(m, e) {
  const t = m.tmp;
  if (!t.genesDe) t.genesDe = [];
  return t.genesDe[e] || (t.genesDe[e] = GENES_COMUNES.concat(estrategiaDe(m, e).genes));
}

/** De la escala [0, 1] del gen a sus unidades. Con u uniforme, siembra uniforme en su escala. */
export function valorGen(gen, u, min = gen.min, max = gen.max) {
  let v;
  if (gen.entero) {   // cada entero ocupa el mismo trozo de su escala
    v = gen.escala === 'log' ? exp(ln(min) + u * (ln(max + 1) - ln(min))) : min + u * (max + 1 - min);
    v = Math.floor(v);
  } else v = gen.escala === 'log' ? exp(ln(min) + u * (ln(max) - ln(min))) : min + u * (max - min);
  return v < min ? min : v > max ? max : v;
}
/** De unidades del gen a la escala [0, 1] (en los enteros, el centro de su trozo). */
export function unidadGen(gen, v) {
  const { min, max } = gen;
  if (!(max > min)) return 0;
  let u;
  if (gen.entero) {
    u = gen.escala === 'log' ? (ln(v + 0.5) - ln(min)) / (ln(max + 1) - ln(min)) : (v + 0.5 - min) / (max + 1 - min);
  } else u = gen.escala === 'log' ? (ln(v) - ln(min)) / (ln(max) - ln(min)) : (v - min) / (max - min);
  return u < 0 ? 0 : u > 1 ? 1 : u;
}

/** Siembra los genes propios (desde el hueco COMUNES_N) de la casilla i; con `comunes`, también los comunes. Un sorteo por gen. */
export function sembrarGenes(m, i, azar, comunes = true) {
  const est = estrategiaDe(m, m.estr[i]), genes = genesDe(m, m.estr[i]), base = i * GEN_N;
  for (let k = comunes ? 0 : COMUNES_N; k < GEN_N; k++) {
    const u = azar.uniforme();
    if (k >= genes.length) { if (comunes || k !== GEN_DEUDA) m.genes[base + k] = 0; continue; }   // el rasgo de la deuda no es de la estrategia: se conserva
    m.genes[base + k] = k === GEN.periodo ? valorGen(genes[k], u, est.periodo[0], est.periodo[1]) : valorGen(genes[k], u);
  }
}
