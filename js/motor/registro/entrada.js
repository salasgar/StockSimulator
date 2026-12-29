// Lo que necesita el análisis (js/motor/analisis/), sacado del registro: series sueltas, todas a diario, de la misma longitud y con el mismo primer día.
import { SECTORES, FAMILIAS, MOTIVO } from '../contratos.js';
import { ESTRATEGIAS } from '../estrategias/INDICE.js';
import { INSTITUCIONES } from './canales/flujos.js';

const FAMILIA = new Map(ESTRATEGIAS.map((e) => [e.id, e.familia]));
const FORZOSOS = ['MARGEN', 'EMBARGO'];

/**
 * op: { desde, hasta (días; sin ellos, todo), empresas: true (con las series de cada empresa) }.
 * Vale con el registro completo y con el resumen. Dinero en euros; tipos, inflación y rentabilidades en tanto por uno. NaN = ese día no había dato.
 */
export function entradaAnalisis(reg, op = {}) {
  const desde = Math.max(op.desde ?? 0, reg.desde), hasta = Math.min(op.hasta ?? Infinity, reg.desde + reg.dias - 1);
  const s = (canal, clave) => reg.serie(canal, clave, desde, hasta), I = (c) => s('indices', c), B = (c) => s('banca', c);
  const e = {
    desde, dias: Math.max(0, hasta - desde + 1), diasPorAnio: 252,
    global: I('global'), total: I('total'), equi: I('equi'), sectores: Object.fromEntries(SECTORES.map((x) => [x.id, I(`sector:${x.id}`)])),
    capitalizacion: I('capitalizacion'), volumen: I('volumen'), per: I('per'), per10: I('per10'), dividendo: I('dividendo'), amplitud: I('amplitud'), concentracion: I('concentracion'),
    volatilidad: I('volatilidad'), valorR: I('valorR'), valorN: I('valorN'),
    tipo: B('tipo'), tipoLargo: B('tipoLargo'), tipoDeposito: B('tipoDeposito'), inflacion: B('inflacion'), precios: B('precios'), brecha: B('brecha'), valorPrima: B('valorPrima'), credito: B('credito'), creditoMargen: B('creditoMargen'),
    grupos: reg.plantel.concat(INSTITUCIONES), motivos: Object.keys(MOTIVO), familias: { ...FAMILIAS },
    estrategias: reg.plantel.map((etiqueta) => ({ etiqueta, familia: FAMILIA.get(etiqueta.split('#')[0]), ...Object.fromEntries(
      ['inversores', 'patrimonio', 'rentNeta', 'rentBruta', 'flujo', 'mutaEntra', 'mutaSale', 'costes', 'nacimientos', 'muertes'].map((c) => [c, s('estrategias', `${c}:${etiqueta}`)])) })),
    compras: porGrupo(reg, 'compras', desde, hasta), ventas: porGrupo(reg, 'ventas', desde, hasta),
    sucesos: reg.d.sucesos.filter((x) => x.dia >= desde && x.dia <= hasta),
  };
  e.forzosas = new Float32Array(e.dias);
  for (const g of e.grupos) for (const x of FORZOSOS) { const v = e.ventas[g][x]; if (v) for (let k = 0; k < v.length; k++) e.forzosas[k] += v[k]; }
  if (reg.tiene('metales')) {      // el oro y la plata (analisis/metales.js): solo los encendidos
    const claves = new Set(reg.descripcion('metales').map((c) => c.clave)), M = (c) => s('metales', c);
    e.metales = { relacion: M('relacion'), tipoReal: M('tipoReal') };
    for (const id of ['oro', 'plata']) if (claves.has(`${id}:precio`)) e.metales[id] = Object.fromEntries(['precio', 'ref', 'volumen', 'inversores', 'parte', 'deFuera', 'fuera', 'minado', 'consumido', 'custodia', 'profundidad'].map((c) => [c, M(`${id}:${c}`)]));
  }
  if (op.empresas) {
    e.empresas = reg.d.empresas.ficha.filter((f) => f && f.nace <= hasta && (f.muere < 0 || f.muere > desde)).map((f) => ({ id: f.id, simbolo: f.simbolo, nombre: f.nombre, sector: SECTORES[f.sector].id,
      nace: f.nace, muere: f.muere, cierre: reg.cierres(f.id, desde, hasta, 'precio').y, cierreTotal: reg.cierres(f.id, desde, hasta, 'dividendos').y, volumen: volumen(reg, f.id, desde, hasta) }));
  }
  return e;
}
/** { grupo: { MOTIVO: serie } }; solo los motivos que alguna vez han aparecido. */
function porGrupo(reg, lado, desde, hasta) {
  const r = {};
  for (const g of reg.plantel.concat(INSTITUCIONES)) {
    r[g] = {};
    for (const x of Object.keys(MOTIVO)) { const v = reg.serie('flujos', `${lado}:${g}:${x}`, desde, hasta); if (v.some((y) => y !== 0)) r[g][x] = v; }
  }
  return r;
}
/** Acciones negociadas, ajustadas por splits. */
function volumen(reg, id, desde, hasta) {
  const v = reg.serie('empresas', `volumen:${id}`, desde, hasta), f = reg.ajuste(id, reg.x('empresas', desde, hasta));
  for (let k = 0; k < v.length; k++) v[k] /= f[k];
  return v;
}
