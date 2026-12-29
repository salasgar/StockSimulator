// Tablas (no series): empresas, estrategias, inversores, sucesos, genes de hoy, genealogía. Se piden con { lista: 'empresas', … }.
import { IND, IND_N, SECTORES, GEN_N, CTA, K, HIST_DIAS } from '../motor/contratos.js';
import { ventana, genesDe, estrategiaDe, apalancamientoDe, describirRasgo, mesa } from '../motor/mundo.js';
import { CAUSAS } from '../motor/registro/inversores.js';
import { entradaAnalisis } from '../motor/registro/entrada.js';
import { familiaDe } from './consultas.js';
import { derivados } from './derivados.js';
import { metales } from './metales.js';

const LISTAS = { entrada: ({ reg }, q) => entradaAnalisis(reg, q), empresas, estrategias, inversores, sucesos, genes, genealogia, resultados, instantaneas, derivados, metales };

export function listar(sim, q) {
  const f = LISTAS[q.lista];
  if (!f) throw new Error(`no existe la lista «${q.lista}»`);
  return f(sim, q);
}

const VENTANAS = { d1: 1, d5: 5, d21: 21, d63: 63, d252: 252, d1260: 1260 };
/** Datos de hoy de una empresa o fondo. Las variaciones llegan hasta el último cierre; los indicadores (PER…), con el precio de hoy. */
export function datosDeActivo(m, a) {
  const p = m.precio[a], ind = (k) => m.ind[a * IND_N + k], var_ = {}, k = p / m.hist.cierre[a * 2 * HIST_DIAS + m.hist.k];
  for (const c of Object.keys(VENTANAS)) var_[c] = p / ventana(m, a, VENTANAS[c])[0] - 1;
  const bpa = ind(IND.BPA), por = (x) => (x > 0 ? p / x : x <= 0 ? Infinity : NaN), dpa = ind(IND.DPA);
  return { precio: p / 100, variacion: var_, capitalizacion: p * m.emitidas[a] / 100, acciones: m.emitidas[a], volumen: m.mercado.volumen[a], per: por(bpa), per10: por(ind(IND.BPA10)),
    pvc: ind(IND.PVC) * k, dividendo: dpa / p, bpa: bpa / 100, dpa: dpa / 100, bpaEsperado: ind(IND.BPAE) / 100, crecimiento5: ind(IND.G5), roe: ind(IND.ROE), deuda: ind(IND.DEUDA),
    volatilidad: ind(IND.VOL252) * Math.sqrt(252), beta: ind(IND.BETA), caidaMaxima: ind(IND.CAIDA_MAX), anosSinRecorte: ind(IND.ANOS_SIN_RECORTE), sesiones: ind(IND.DIAS_COTIZA) };
}

/** { mini: 40 } añade una minigráfica del último año con ese número de puntos; { quebradas: true }, también las que ya no están. */
function empresas({ m, reg }, q) {
  const filas = [];
  for (const e of reg.d.empresas.ficha) {
    if (!e) continue;
    const viva = e.muere < 0;
    if (!viva && !q.quebradas) continue;
    const f = { id: e.id, nombre: e.nombre, simbolo: e.simbolo, sector: SECTORES[e.sector].id, sectorNombre: SECTORES[e.sector].nombre, nace: e.nace, muere: e.muere, esBanco: viva && e.casilla === m.banco };
    if (viva) Object.assign(f, datosDeActivo(m, e.casilla), q.mini ? { mini: mini(m, e.casilla, q.mini) } : {});
    filas.push(f);
  }
  const fondos = [['indice', m.M], ['equi', m.M + 1]].map(([id, a]) => ({ id, nombre: m.nombre[a], simbolo: m.simbolo[a], ...datosDeActivo(m, a), ...(q.mini ? { mini: mini(m, a, q.mini) } : {}) }));
  return { dia: m.dia - 1, filas, fondos };
}
function mini(m, a, n) {
  const v = ventana(m, a, 251), r = new Float32Array(n);
  for (let k = 0; k < n - 1; k++) r[k] = v[Math.floor(k * 251 / (n - 1))] / 100;
  r[n - 1] = m.precio[a] / 100;
  return r;
}

/** Clasificación entre { desde, hasta }: del «fondo» de cada estrategia. ventaja = media anual de ln(rentabilidad) menos la del índice con dividendos. */
function estrategias({ m, reg }, q) {
  const desde = Math.max(q.desde ?? 0, reg.desde), hasta = Math.min(q.hasta ?? Infinity, reg.desde + reg.dias - 1), x = reg.x('estrategias', desde, hasta), n = x.length;
  const ind = reg.serie('indices', 'total', desde - 1, hasta), total = reg.suma('estrategias', reg.plantel.map((e) => `patrimonio:${e}`), hasta, hasta)[0];
  const rInd = Float64Array.from(x, (_, k) => { const j = k + ind.length - n; return j > 0 ? ind[j] / ind[j - 1] - 1 : 0; });
  const filas = reg.plantel.map((e, k) => {
    const est = estrategiaDe(m, k), s = (c, d = desde) => reg.serie('estrategias', `${c}:${e}`, d, hasta), suma = (v) => v.reduce((a, b) => a + b, 0), fin = (c) => s(c, hasta)[0];
    const inv = s('inversores');
    return { etiqueta: e, nombre: est.nombre, familia: est.familia, inversores: fin('inversores'), patrimonio: fin('patrimonio'), cuota: fin('patrimonio') / total,
      ...medidas(s('rentNeta'), rInd, inv), brutaAnual: medidas(s('rentBruta'), rInd, inv).rentabilidad, nacimientos: suma(s('nacimientos')), ruinas: suma(s('muertes')), costes: suma(s('costes')) };
  });
  return { desde, hasta, filas, indice: medidas(rInd, rInd, null) };
}
/** Rentabilidad anual compuesta, volatilidad, caída máxima y ventaja de una serie de rentabilidades diarias. Solo cuentan los días con inversores. */
function medidas(r, rInd, inv) {
  let v = 1, max = 1, caida = 0, s1 = 0, s2 = 0, l = 0, li = 0, n = 0;
  for (let k = 0; k < r.length; k++) {
    if (inv && !(inv[k] > 0)) continue;
    v *= 1 + r[k]; if (v > max) max = v; if (1 - v / max > caida) caida = 1 - v / max;
    s1 += r[k]; s2 += r[k] * r[k]; l += Math.log(Math.max(1e-9, 1 + r[k])); li += Math.log(Math.max(1e-9, 1 + rInd[k])); n++;
  }
  if (n < 2) return { rentabilidad: NaN, volatilidad: NaN, caidaMaxima: NaN, ventaja: NaN, dias: n };
  return { rentabilidad: Math.exp(l * 252 / n) - 1, volatilidad: Math.sqrt(Math.max(0, (s2 - s1 * s1 / n) / (n - 1)) * 252), caidaMaxima: caida, ventaja: (l - li) * 252 / n, dias: n };
}

/** { orden: 'ricos' | 'pobres' | 'antiguos' | 'nuevos' | 'arruinados' | 'azar', estrategia?, linaje?, limite: 20 }. */
function inversores({ m, reg }, q) {
  const v = reg.d.inversores.vidas, c = v.col, orden = q.orden || 'ricos', muertos = orden === 'arruinados', ids = [];
  for (let id = 0; id < v.n; id++) {
    if (c.casilla[id] < 0 || (c.muere[id] >= 0) !== muertos) continue;
    if (q.estrategia && reg.plantel[c.estr[id]] !== q.estrategia) continue;
    if (q.linaje !== undefined && c.linaje[id] !== q.linaje) continue;
    ids.push(id);
  }
  const w = (id) => m.patr[c.casilla[id]];
  const por = { ricos: (a, b) => w(b) - w(a), pobres: (a, b) => w(a) - w(b), antiguos: (a, b) => c.nace[a] - c.nace[b] || a - b, nuevos: (a, b) => c.nace[b] - c.nace[a] || b - a,
    arruinados: (a, b) => c.muere[b] - c.muere[a] || b - a, azar: null };
  if (!(orden in por)) throw new Error(`no existe el orden «${orden}»`);
  if (por[orden]) ids.sort(por[orden]); else for (let k = ids.length - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); [ids[k], ids[j]] = [ids[j], ids[k]]; }
  return { total: ids.length, filas: ids.slice(0, q.limite ?? 20).map((id) => vida(reg, id, muertos ? NaN : w(id) / 100)) };
}
export function vida(reg, id, patrimonio) {
  const c = reg.d.inversores.vidas.col, e = reg.plantel[c.estr[id]];
  return { id, estrategia: e, familia: familiaDe(e), nace: c.nace[id], muere: c.muere[id], causa: CAUSAS[c.causa[id]], padre: c.padre[id], linaje: c.linaje[id], maximo: c.maximo[id], patrimonio };
}

/** { tipos?: ['quiebra', …], empresa?, inversor?, desde, hasta, limite: 200 }: los más recientes primero. Sin tipos, no se dan nacimientos, ruinas ni vencimientos e impagos de derivados. */
function sucesos({ reg }, q) {
  const r = [], t = reg.d.sucesos, limite = q.limite ?? 200;
  for (let k = t.length - 1; k >= 0 && r.length < limite; k--) {
    const s = t[k];
    if (s.dia > (q.hasta ?? Infinity)) continue;
    if (s.dia < (q.desde ?? 0)) break;
    if (q.tipos ? !q.tipos.includes(s.tipo) : ['nacimiento', 'ruina', 'margen', 'embargo', 'vencimiento', 'impago'].includes(s.tipo) && q.inversor === undefined) continue;
    if (q.empresa !== undefined && s.empresa !== q.empresa) continue;
    if (q.inversor !== undefined && s.inversor !== q.inversor) continue;
    r.push(ponerNombre(reg, s));
  }
  return { filas: r };
}
export function ponerNombre(reg, s) {
  const e = s.empresa !== undefined && s.empresa >= 0 ? reg.d.empresas.ficha[s.empresa] : null;
  return e ? { ...s, nombre: e.nombre, simbolo: e.simbolo } : { ...s };
}

/** Un valor por inversor vivo, para histogramas y dispersiones: { genes: ['periodo', 'n'], estrategia? } → { id, estr, patrimonio, valores: { periodo } }. */
function genes({ m, reg }, q) {
  const cas = [], e0 = q.estrategia === undefined ? -1 : reg.plantel.indexOf(q.estrategia);
  if (q.estrategia !== undefined && e0 < 0) throw new Error(`no juega la estrategia «${q.estrategia}»`);
  for (let i = 0; i < m.N; i++) if (m.vivo[i] && (e0 < 0 || m.estr[i] === e0)) cas.push(i);
  const valores = {}, definiciones = {};
  for (const clave of q.genes) {
    if (clave === describirRasgo(m).clave) {
      definiciones[clave] = describirRasgo(m); valores[clave] = Float32Array.from(cas, (i) => apalancamientoDe(m, i));
      continue;
    }
    const donde = reg.plantel.map((_, e) => genesDe(m, e).findIndex((g) => g.clave === clave)), quien = donde.findIndex((k) => k >= 0);
    if (quien < 0) throw new Error(`no existe el gen «${clave}»`);
    const { nombre, ayuda, min, max, escala, entero } = genesDe(m, e0 < 0 ? quien : e0)[donde[e0 < 0 ? quien : e0]] ?? genesDe(m, quien)[donde[quien]];
    definiciones[clave] = { nombre, ayuda, min, max, escala, entero };
    valores[clave] = Float32Array.from(cas, (i) => (donde[m.estr[i]] < 0 ? NaN : m.genes[i * GEN_N + donde[m.estr[i]]]));
  }
  return { id: Int32Array.from(cas, (i) => m.idInv[i]), estr: Uint8Array.from(cas, (i) => m.estr[i]), plantel: reg.plantel, patrimonio: Float32Array.from(cas, (i) => m.patr[i] / 100), valores, definiciones };
}

/** Todas las vidas, por columnas (id = posición). { vivas: true }: solo los linajes con alguien vivo; entonces `id` dice de quién es cada fila. */
function genealogia({ reg }, q) {
  const v = reg.d.inversores.vidas, c = v.col, viven = new Set(), ids = [];
  for (let id = 0; id < v.n; id++) if (c.casilla[id] >= 0 && c.muere[id] < 0) viven.add(c.linaje[id]);
  for (let id = 0; id < v.n; id++) if (c.casilla[id] >= 0 && (!q.vivas || viven.has(c.linaje[id])) && (q.linaje === undefined || c.linaje[id] === q.linaje)) ids.push(id);
  const col = (x, T) => T.from(ids, (id) => x[id]);
  return { id: Int32Array.from(ids), padre: col(c.padre, Int32Array), linaje: col(c.linaje, Int32Array), estr: col(c.estr, Uint8Array), nace: col(c.nace, Int32Array), muere: col(c.muere, Int32Array),
    causa: col(c.causa, Uint8Array), maximo: col(c.maximo, Float64Array), plantel: reg.plantel, causas: CAUSAS };
}

/** Cuentas trimestrales publicadas por una empresa: { empresa, limite: 40 }, de la más nueva a la más vieja. */
function resultados({ reg }, q) {
  const c = reg.d.empresas.resultados, r = [];
  for (let k = c.n - 1; k >= 0 && r.length < (q.limite ?? 40); k--) if (c.col.id[k] === q.empresa) {
    const [b, v, d, n] = [c.col.beneficio[k], c.col.ventas[k], c.col.dividendo[k], c.col.acciones[k]];
    r.push({ dia: c.col.dia[k], beneficio: b, ventas: v, dividendo: d, bpa: b / n, dpa: d / n });
  }
  return { filas: r };
}
function instantaneas({ inst }) { return { filas: inst ? inst.lista() : [] }; }

/** Mayores accionistas de un activo: instituciones e inversores, de más a menos. */
export function accionistas(m, reg, a, n = 10) {
  const nombres = ['Economía real', 'Banco', 'Banco central', 'Creador de mercado', 'Fondo índice', 'Fondo equiponderado'], r = [];
  for (let t = 0; t < K + m.N; t++) {
    const q = m.pos[t * m.A + a];
    if (q > 0) r.push(m.deriv && t === mesa(m) ? { cuenta: 'MESA', nombre: 'Creador de derivados', acciones: q } : t < K ? { cuenta: Object.keys(CTA)[t], nombre: nombres[t], acciones: q } : { inversor: m.idInv[t - K], nombre: `Inversor ${m.idInv[t - K]}`, estrategia: reg.plantel[m.estr[t - K]], acciones: q });
  }
  r.sort((x, y) => y.acciones - x.acciones);
  return r.slice(0, n).map((x) => ({ ...x, parte: x.acciones / m.emitidas[a] }));
}
