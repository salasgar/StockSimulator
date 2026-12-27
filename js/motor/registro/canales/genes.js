// Genes de cada estrategia, a fin de mes: media y percentiles 10, 50 y 90 de sus inversores, en las unidades del gen.
// Se pide como 'p50:momentum:periodo'. Como los genes solo cambian al nacer o morir alguien, cada mes se rehacen las estrategias tocadas.
import { GEN_N } from '../../contratos.js';
import { genesDe, estrategiaDe } from '../../plantel.js';
import { apalancamientoDe, describirRasgo } from '../../apalancamiento.js';

const MEDIDAS = [['media', 'Media'], ['p10', 'Percentil 10'], ['p50', 'Mediana'], ['p90', 'Percentil 90']];

export default {
  id: 'genes', cada: 'mes', vacio: NaN,
  canales(m) {
    const r = [];
    m.plantel.forEach((e, i) => genesDe(m, i).forEach((g) => MEDIDAS.forEach(([x, nombre]) => r.push({ clave: `${x}:${e}:${g.clave}`, nombre: `${g.nombre}: ${nombre}`, unidad: '', agrega: 'ultimo' }))));
    // el rasgo del apalancamiento, en veces, solo si la simulación nace con la regla en «todos»: si no, el registro tiene la forma de siempre
    if (m.p['banco.margen'] === 'todos') conRasgo(m, (e) => MEDIDAS.forEach(([x, nombre]) => r.push({ clave: `${x}:${m.plantel[e]}:${describirRasgo(m).clave}`, nombre: `${describirRasgo(m).nombre}: ${nombre}`, unidad: 'veces', agrega: 'ultimo' })));
    return r;
  },
  medir(m, fila, hoy) {
    const E = m.plantel.length, { cuantos, orden, valores, tocada } = hoy;
    // orden: casillas vivas agrupadas por estrategia
    let t = 0;
    for (let e = 0; e < E; e++) { cuantos[e] = t; t += hoy.estr.inversores[e]; }        // la fila conserva lo del mes pasado
    for (let i = 0; i < m.N; i++) if (m.vivo[i]) orden[cuantos[m.estr[i]]++] = i;
    const inicio = new Int32Array(E);
    let c = 0, desde = 0;
    const apuntar = (n, valor) => {
      if (n === 0) { fila.fill(NaN, c, c + 4); return; }
      const v = valores.subarray(0, n);
      let s = 0;
      for (let q = 0; q < n; q++) s += v[q] = valor(orden[desde + q]);
      v.sort();
      fila[c] = s / n; fila[c + 1] = percentil(v, 0.1); fila[c + 2] = percentil(v, 0.5); fila[c + 3] = percentil(v, 0.9);
    };
    for (let e = 0; e < E; e++) {
      const n = cuantos[e] - desde, G = genesDe(m, e).length;
      inicio[e] = desde;
      if (!tocada[e]) { c += 4 * G; desde += n; continue; }
      tocada[e] = 0;
      for (let k = 0; k < G; k++, c += 4) apuntar(n, (i) => m.genes[i * GEN_N + k]);
      desde += n;
    }
    // el rasgo se rehace siempre: también cambia al acabar el rodaje o si cambia el máximo del banco
    if (c < fila.length) conRasgo(m, (e) => { desde = inicio[e]; apuntar(cuantos[e] - desde, (i) => apalancamientoDe(m, i)); c += 4; });
  },
};
/** Las estrategias a las que se aplica: las que no se endeudan ya por su propia regla. */
function conRasgo(m, f) { for (let e = 0; e < m.plantel.length; e++) if (estrategiaDe(m, e).apalanca !== true) f(e); }

/** Percentil de una lista ya ordenada, interpolando. */
export function percentil(v, p) {
  const x = p * (v.length - 1), k = Math.floor(x);
  return k + 1 < v.length ? v[k] + (x - k) * (v[k + 1] - v[k]) : v[k];
}
