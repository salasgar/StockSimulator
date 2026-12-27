// Primer análisis de un crash (doc. 3 §4.2): cuánto se lo merecía, quién vendió, cómo estaba la bolsa y qué pasó justo antes.
// Describe, NO demuestra causas: para eso está el contrafactual.
import { cambioLn } from './crashes.js';
import { seriesValor } from './burbujas.js';
import { mediana } from './estadistica.js';
import { exp } from '../mates.js';

/** Grupos que no cuentan como vendedores: lo que un inversor saca de un fondo ya está en su estrategia; sumar lo que vende el fondo es contarlo dos veces. */
const FUERA = new Set(['fondos']);
const TRAMOS = ['Al principio', 'Hacia la mitad', 'Al final'], ANTES = 10, RARO = 0.05;
export const MOTIVOS = Object.freeze({ SENAL: 'su propia estrategia', REBALANCEO: 'reajustar la cartera', GASTO: 'pagar sus gastos', STOP: 'órdenes de stop', MARGEN: 'llamadas de margen',
  EMBARGO: 'embargos', MODA: 'dejarse llevar por los demás', CIERRE: 'cierre', FONDO: 'fondos', RECOMPRA: 'recompras', AMPLIACION: 'ampliaciones de capital', OPV: 'salidas a bolsa', CENTRAL: 'el banco central', COBERTURA: 'la cobertura del creador de derivados' });

/**
 * Reparto EXACTO de la caída, en logaritmos: beneficios (el valor con el tipo neutral), tipos y ánimo (lo que cambia el precio respecto al valor). φ = lo merecido.
 * `prima`: qué parte del ánimo es lo que las noticias de fuera cambiaron la prima exigida (economia/prima.js); lo demás del ánimo sí sale de la propia bolsa.
 */
export function descomponer(e, a, b) {
  const total = cambioLn(e.global, a, b), { carestia, T } = seriesValor(e), animo = carestia[b] - carestia[a], tipos = T[b] - T[a];
  const phi = 1 - animo / total, prima = e.valorPrima ? e.valorPrima[b] - e.valorPrima[a] : 0;
  return { total, animo, prima, tipos, beneficios: total - animo - tipos, phi, clase: phi !== phi ? null : phi > 0.5 ? 'economica' : phi < 0.25 ? 'del mercado' : 'mixta' };
}
function sumar(v, a, b) { let s = 0; if (v) for (let t = a; t <= b; t++) s += v[t] || 0; return s; }
/**
 * Quién vendió entre los días a y b (incluidos). Neto por estrategia y motivo (ventas menos compras, si es positivo) y en parte de la suma de los netos.
 * `forzadas`: parte de TODO lo vendido (en bruto) que fue por margen o embargo.
 */
export function vendedores(e, a, b) {
  const filas = [], motivo = {}, grupo = {}, familia = {}, fam = new Map((e.estrategias || []).map((s) => [s.etiqueta, s.familia]));
  let neto = 0, bruto = 0, forzado = 0;
  for (const g of e.grupos || []) {
    if (FUERA.has(g)) continue;
    const V = (e.ventas && e.ventas[g]) || {}, C = (e.compras && e.compras[g]) || {};
    for (const m of new Set([...Object.keys(V), ...Object.keys(C)])) {
      const v = sumar(V[m], a, b), n = v - sumar(C[m], a, b);
      bruto += v;
      if (m === 'MARGEN' || m === 'EMBARGO') forzado += v;
      if (n > 0) { filas.push({ grupo: g, motivo: m, importe: n }); neto += n; }
    }
  }
  const f = fam.size ? (g) => fam.get(g) || g : (g) => g;
  for (const x of filas) { x.parte = x.importe / neto; motivo[x.motivo] = (motivo[x.motivo] || 0) + x.parte; grupo[x.grupo] = (grupo[x.grupo] || 0) + x.parte; familia[f(x.grupo)] = (familia[f(x.grupo)] || 0) + x.parte; }
  const lista = (o) => Object.entries(o).map(([clave, parte]) => ({ clave, parte })).sort((x, y) => y.parte - x.parte || (x.clave < y.clave ? -1 : 1));
  return { total: neto, bruto, forzadas: bruto > 0 ? forzado / bruto : NaN, porMotivo: lista(motivo), porGrupo: lista(grupo), porFamilia: lista(familia), detalle: filas.sort((x, y) => y.importe - x.importe).slice(0, 12) };
}
/** Cómo estaba la bolsa el día t: { clave: { valor, percentil (parte de los días ANTERIORES en que estaba más bajo; null con menos de un año de historia) } }. */
export function estado(e, t, b0) {
  const n = e.global.length, { carestia } = seriesValor(e), base = b0 === undefined || b0 === null ? mediana(carestia) : b0;
  const fomo = (e.estrategias || []).filter((s) => s.etiqueta.split('#')[0] === 'fomo'), todos = e.estrategias || [];
  const cociente = (x, y) => (d) => (y(d) > 0 ? x(d) / y(d) : NaN), patr = (l) => (d) => l.reduce((s, x) => s + x.patrimonio[d], 0), serie = (s) => (s ? (d) => s[d] : null);
  const f = {
    burbuja: (d) => carestia[d] - base, per: serie(e.per), credito: e.creditoMargen && cociente(serie(e.creditoMargen), serie(e.capitalizacion)),
    fomo: fomo.length ? cociente(patr(fomo), patr(todos)) : null, volatilidad: serie(e.volatilidad), tipo: serie(e.tipo),
    subidaTipos12m: e.tipo && ((d) => (d >= 252 ? e.tipo[d] - e.tipo[d - 252] : NaN)), subida12m: (d) => (d >= 252 ? e.global[d] / e.global[d - 252] - 1 : NaN),
    concentracion: serie(e.concentracion), amplitud: e.amplitud && ((d) => { let s = 0; for (let k = Math.max(0, d - 20); k <= d; k++) s += e.amplitud[k]; return s / (d - Math.max(0, d - 20) + 1); }),
  };
  const r = {}, dia = Math.max(0, Math.min(n - 1, t));
  for (const k of Object.keys(f)) {
    if (!f[k]) continue;
    const valor = f[k](dia);
    let menos = 0, hay = 0;
    for (let d = 0; d < dia; d++) { const x = f[k](d); if (x === x) { hay++; if (x < valor) menos++; } }
    r[k] = { valor, percentil: valor === valor && hay >= 252 ? menos / hay : null };
  }
  return r;
}
/**
 * El mayor suceso de fuera de la bolsa entre 10 sesiones antes del pico y la siguiente al pico (la noticia que lo rompe llega al día siguiente): subida de tipos,
 * quiebra, empeoramiento de la economía (bajada del valor con tipo neutral) o noticias que suben la prima exigida. `rareza`: en qué parte de las ventanas de 12 sesiones de esta simulación pasa algo
 * al menos igual de grande. Con más de un 5 % no se señala nada: tipo 'ninguno'. Son cuatro intentos: por puro azar saldría uno en 1 de cada 5 crashes.
 */
export function detonante(e, pico) {
  const n = e.global.length, a = Math.max(0, pico - ANTES), b = Math.min(n - 1, pico + 1), largo = ANTES + 1, desde = e.desde || 0, quiebras = new Float64Array(n);
  for (const s of e.sucesos || []) if (s.tipo === 'quiebra') { const d = s.dia - desde; if (d >= 0 && d < n) quiebras[d] += s.valor / e.capitalizacion[Math.max(0, d - 1)]; }
  const { carestia, T } = seriesValor(e), economia = (d) => cambioLn(e.global, d - largo, d) - (carestia[d] - carestia[d - largo]) - (T[d] - T[d - largo]);
  const medidas = {
    tipos: e.tipo ? (d) => e.tipo[d] - e.tipo[d - largo] : null,
    quiebra: (d) => { let s = 0; for (let k = d - largo; k <= d; k++) s += quiebras[k]; return s; },
    economia: e.valorN ? (d) => 1 - exp(economia(d)) : null,
    prima: e.valorPrima ? (d) => 1 - exp(e.valorPrima[d] - e.valorPrima[d - largo]) : null,
  };
  let mejor = null;
  const candidatos = [];
  if (b - a < largo) return { tipo: 'ninguno', candidatos };
  for (const tipo of Object.keys(medidas)) {
    const f = medidas[tipo], valor = f && f(b);
    if (!f || !(valor > 1e-9)) continue;
    let iguales = 0, hay = 0;
    for (let d = largo; d < n; d++) { const x = f(d); if (x === x) { hay++; if (x >= valor) iguales++; } }
    const c = { tipo, valor, rareza: iguales / hay };
    candidatos.push(c);
    if (c.rareza <= RARO && (!mejor || c.rareza < mejor.rareza)) mejor = c;
  }
  return mejor ? { ...mejor, candidatos } : { tipo: 'ninguno', candidatos };
}

const numero = (x, d = 0) => x.toFixed(d).replace('.', ',').replace(/^-/, '−');
const pct = (x, d = 0) => `${numero(100 * x, d)} %`;
function frases(c, d, tramos, antes, det) {
  const s = [`La bolsa cayó un ${pct(-c.caida)} en ${c.duracion} sesiones.`];
  const merecido = pct(Math.max(0, Math.min(1, d.phi))), fuera = d.prima / d.total;      // parte que se debe a noticias sobre la prima
  const resto = fuera > 0.1 ? `las noticias generales hicieron que se pidiera más a la bolsa (${pct(Math.min(1, fuera))} de la caída) y el resto salió de la propia bolsa` : 'el resto salió de la propia bolsa';
  if (d.clase === 'economica') s.push(`Las empresas también pasaron a valer menos: eso explica un ${merecido} de la caída.`);
  else if (d.clase === 'del mercado') s.push(`${d.phi <= 0 ? 'Lo que valían las empresas no bajó' : `Lo que valían las empresas casi no cambió (explica un ${merecido})`}: ${fuera > 0.1 ? resto : 'la caída salió de la propia bolsa'}.`);
  else if (d.clase) s.push(`Una parte (${merecido}) se debió a que las empresas valían menos; ${resto}.`);
  tramos.forEach((t, k) => {
    const m = t.porMotivo[0], g = t.porGrupo[0];
    if (m) s.push(`${TRAMOS[k]}, el motivo de venta que más pesó fue «${MOTIVOS[m.clave] || m.clave}» (${pct(m.parte)}); quien más vendió, «${g.clave}» (${pct(g.parte)}).`);
  });
  const alto = (k, texto) => { const x = antes[k]; if (x && x.percentil !== null && x.percentil >= 0.9) s.push(`Justo antes, ${texto(x.valor)}: más que en el ${pct(x.percentil)} de los días anteriores.`); };
  alto('burbuja', (v) => `la bolsa estaba un ${pct(exp(v) - 1)} por encima de su precio normal`);
  alto('credito', (v) => `lo prestado para comprar acciones era un ${pct(v, 1)} de lo que valía la bolsa`);
  alto('fomo', (v) => `el ${pct(v)} del dinero estaba en manos de inversores FOMO`);
  alto('subidaTipos12m', (v) => `el tipo oficial había subido ${numero(100 * v, 2)} puntos en un año`);
  const T = { tipos: () => `subió el tipo oficial ${numero(100 * det.valor, 2)} puntos`, quiebra: () => `quebraron empresas que pesaban un ${pct(det.valor, 1)}`, economia: () => `las noticias económicas rebajaron el valor de las empresas un ${pct(det.valor, 1)}`,
    prima: () => `las noticias generales hicieron que se pidiera más a la bolsa, lo que rebaja su valor un ${pct(det.valor, 1)}` }[det.tipo];
  s.push(T ? `En los días del máximo ${T()}, algo que solo pasa en el ${pct(det.rareza, 1)} de las quincenas.` : 'No hubo ninguna noticia fuera de lo normal en los días del máximo.');
  s.push('Esto describe lo que pasó a la vez; no demuestra qué lo causó.');
  return s;
}
/** crash: uno de los que devuelve detectarCrashes sobre e.global. op.b0: la carestía normal (burbujas.js). */
export function explicarCrash(e, crash, op = {}) {
  const { pico, suelo } = crash, largo = suelo - pico, tramos = [];
  for (let k = 0; k < 3; k++) {
    const a = pico + 1 + Math.floor(largo * k / 3), b = pico + Math.floor(largo * (k + 1) / 3);
    if (b >= a) tramos.push({ desde: a, hasta: b, caida: e.global[b] / e.global[a - 1] - 1, ...vendedores(e, a, b) });
  }
  const descomposicion = descomponer(e, pico, suelo), antes = estado(e, pico - 1, op.b0), det = detonante(e, pico);
  return { crash, descomposicion, tramos, ventas: vendedores(e, pico + 1, suelo), antes, detonante: det, frases: frases(crash, descomposicion, tramos.length === 3 ? tramos : [], antes, det) };
}
