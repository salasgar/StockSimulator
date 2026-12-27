// Ficha de cada empresa que ha existido (por idEmp, que no se reutiliza) y sus splits, dividendos y resultados.
import { crearLista, anotar } from './tabla.js';
import { FUND, FUND_N } from '../contratos.js';
import { ventana } from '../mundo.js';

export function crearEmpresas(m) {
  const e = { ficha: [], splits: crearLista({ dia: 'i32', id: 'i32', factor: 'f64' }), dividendos: crearLista({ dia: 'i32', id: 'i32', porAccion: 'f64' }),
    resultados: crearLista({ dia: 'i32', id: 'i32', beneficio: 'f64', ventas: 'f64', dividendo: 'f64', acciones: 'f64' }) };
  altas(m, e);
  return e;
}
function altas(m, e) {
  for (let j = 0; j < m.M; j++) {
    const id = m.idEmp[j];
    if (!m.viva[j] || (e.ficha[id] && e.ficha[id].casilla === j)) continue;
    while (e.ficha.length <= id) e.ficha.push(null);
    e.ficha[id] = { id, casilla: j, nombre: m.nombre[j], simbolo: m.simbolo[j], sector: m.sector[j], nace: m.naceEmp[j], muere: -1 };
  }
}
/** Se llama antes de recordarHoy: cierreAntes son los cierres de ayer en céntimos. */
export function medirEmpresas(m, e, hoy, idAntes) {
  for (let j = 0; j < m.M; j++) {
    const antes = idAntes[j];
    if (antes >= 0 && (!m.viva[j] || m.idEmp[j] !== antes) && e.ficha[antes]) e.ficha[antes].muere = m.dia;
    if (!m.viva[j]) { idAntes[j] = -1; continue; }
    const id = m.idEmp[j];
    if (antes === id) {
      const factor = factorSplit(hoy.cierreAntes[j], ventana(m, j, 1)[0]);
      if (factor !== 1) anotar(e.splits, { dia: m.dia, id, factor });
    }
    idAntes[j] = id;
    if (m.econ.divHoy[j] > 0) anotar(e.dividendos, { dia: m.dia, id, porAccion: m.econ.divHoy[j] / m.emitidas[j] / 100 });
    if (m.hist.publica[j] === m.dia) {
      const f = j * FUND_N, F = m.fund;
      anotar(e.resultados, { dia: m.dia, id, beneficio: F[f + FUND.BENEF_TRIM] / 100, ventas: F[f + FUND.VENTAS_TRIM] / 100, dividendo: F[f + FUND.DIVID_TRIM] / 100, acciones: m.emitidas[j] });
    }
  }
  altas(m, e);
}
/** El histórico del motor guarda el cierre de ayer ya ajustado: si no coincide con el que apuntamos, hoy ha habido split. */
function factorSplit(apuntado, ajustado) {
  if (!(apuntado > 0) || !(ajustado > 0) || Math.fround(apuntado) === ajustado) return 1;
  const r = apuntado / ajustado, k = r > 1 ? Math.round(r) : 1 / Math.round(1 / r);
  return Math.abs(r / k - 1) < 0.6 / Math.min(apuntado, ajustado) + 1e-6 ? k : r;
}

/** Acciones de hoy por cada acción de entonces: por cuánto dividir un precio del día d para compararlo con los de ahora. */
export function ajustes(e, id, dias, dividendos, cierreDe) {
  const f = new Float64Array(dias.length).fill(1), S = e.splits, D = e.dividendos, sucesos = [];
  for (let q = 0; q < S.n; q++) if (S.col.id[q] === id) sucesos.push([S.col.dia[q], 1 / S.col.factor[q]]);
  if (dividendos) for (let q = 0; q < D.n; q++) if (D.col.id[q] === id) {
    const d = D.col.dia[q], p = cierreDe(d);                 // el cierre del día del dividendo ya va sin él
    if (p > 0) sucesos.push([d, p / (p + D.col.porAccion[q])]);
  }
  sucesos.sort((x, y) => x[0] - y[0]);
  let x = 1, k = sucesos.length - 1;
  for (let q = dias.length - 1; q >= 0; q--) {
    while (k >= 0 && sucesos[k][0] > dias[q]) x *= sucesos[k--][1];
    f[q] = x;
  }
  return f;
}
