// Datos para llevarse: CSV para una hoja de cálculo en español (separador «;» y coma decimal) o JSON.
import { listar } from './listas.js';
import { ESTRATEGIAS } from '../motor/motor.js';
import { DIAS_ANIO, DIAS_MES, VERSION_MODELO } from '../motor/contratos.js';

const celda = (v) => (v === null || v === undefined || v !== v ? '' : typeof v === 'number' ? String(v).replace('.', ',') : /[;"\n]/.test(v) ? `"${String(v).replaceAll('"', '""')}"` : String(v));
export const csv = (filas) => '\ufeff' + filas.map((f) => f.map(celda).join(';')).join('\r\n') + '\r\n';
const corto = (v) => (Number.isFinite(v) ? Number(v.toPrecision(7)) : v === Infinity ? 'sin beneficios' : null);

/** Series de un canal, una columna por serie, con el día, el año y el mes simulados (los dos, desde 1). */
function series(reg, canal, claves, nombres = claves) {
  const x = reg.x(canal), y = claves.map((c) => reg.serie(canal, c));
  return [['dia', 'año', 'mes', ...nombres]].concat(Array.from(x, (d, k) => [d, Math.floor(d / DIAS_ANIO) + 1, Math.floor((d % DIAS_ANIO) / DIAS_MES) + 1, ...y.map((v) => corto(v[k]))]));
}
const planas = (filas, primeras = []) => {
  const claves = [...new Set(primeras.concat(filas.flatMap((f) => Object.keys(f))))];
  return [claves].concat(filas.map((f) => claves.map((c) => (typeof f[c] === 'number' ? corto(f[c]) : typeof f[c] === 'object' && f[c] !== null ? JSON.stringify(f[c]) : f[c]))));
};

const QUE = {
  indices: ({ reg }) => series(reg, 'indices', reg.descripcion('indices').map((c) => c.clave)),
  banca: ({ reg }) => series(reg, 'banca', reg.descripcion('banca').map((c) => c.clave)),
  /** Cierres diarios de todas las empresas que han existido, ajustados por splits. */
  precios({ reg }) {
    const e = reg.d.empresas.ficha.filter(Boolean), x = reg.x('empresas'), y = e.map((f) => reg.cierres(f.id).y);
    return [['dia', 'año', ...e.map((f) => f.simbolo)]].concat(Array.from(x, (d, k) => [d, Math.floor(d / DIAS_ANIO) + 1, ...y.map((v) => corto(v[k]))]));
  },
  estrategias: ({ reg }) => series(reg, 'estrategias', reg.plantel.flatMap((e) => ['inversores', 'patrimonio', 'rentNeta'].map((c) => `${c}:${e}`))),
  clasificacion: (sim) => planas(listar(sim, { lista: 'estrategias' }).filas),
  empresas: (sim) => planas(listar(sim, { lista: 'empresas', quebradas: true }).filas.map(({ variacion, ...f }) => ({ ...f, ...variacion }))),
  sucesos: (sim) => planas(listar(sim, { lista: 'sucesos', limite: Infinity }).filas.reverse(), ['dia', 'tipo']),
};

/** que: 'indices', 'banca', 'precios', 'estrategias', 'clasificacion', 'empresas', 'sucesos' (csv o json) o 'parametros' (json). */
export function exportar(sim, que, formato = 'csv') {
  const nombre = `bolsa-${que}-semilla-${sim.m.semilla}.${que === 'parametros' ? 'json' : formato}`;
  if (que === 'parametros') {
    return { nombre, tipo: 'application/json', texto: JSON.stringify({ version: VERSION_MODELO, semilla: sim.m.semilla, dias: sim.m.dia, parametros: sim.m.p, cambios: sim.m.cambios, estrategias: ESTRATEGIAS.length }, null, 1) };
  }
  if (!QUE[que]) throw new Error(`no se puede exportar «${que}»`);
  const filas = QUE[que](sim);
  if (formato === 'csv') return { nombre, tipo: 'text/csv', texto: csv(filas) };
  if (formato !== 'json') throw new Error(`formato desconocido: ${formato}`);
  return { nombre, tipo: 'application/json', texto: JSON.stringify(filas.slice(1).map((f) => Object.fromEntries(filas[0].map((c, k) => [c, f[k]])))) };
}
