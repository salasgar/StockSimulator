// Mira el índice cada día para avisar en el momento de un crash (caída ≥ 20 % en 42 sesiones o menos), de una extinción o de que el Estado rescata al
// banco. Es un aviso rápido: la lista buena de crashes, con su explicación, la da el análisis.
import { SUCESO } from '../motor/contratos.js';

const VENTANA = 42, CAIDA = 0.2, CALMA = 126;

export function crearVigia(m, reg) {
  const v = [];                          // últimos 253 cierres del índice
  const previos = reg.dias ? reg.serie('indices', 'global', m.dia - 253) : [m.mercado.indGlobal];
  for (const x of previos) v.push(x);
  let abierto = null, cuantos = contar(m);
  return {
    dia(m, reg) {
      const x = m.mercado.indGlobal, dia = m.dia - 1, r = { sucesos: [], crash: null, quiebraBanco: null, extincion: null };
      v.push(x); if (v.length > 253) v.shift();
      let max = 0, hace = 0;
      for (let k = 0; k <= VENTANA && k < v.length; k++) if (v[v.length - 1 - k] > max) { max = v[v.length - 1 - k]; hace = k; }
      if (abierto) {
        if (x < abierto.minimo) { abierto.minimo = x; abierto.dia = dia; }
        if (x >= (abierto.maximo + abierto.minimo) / 2 || dia - abierto.dia >= CALMA) abierto = null;
      } else if (x / max - 1 <= -CAIDA) {
        abierto = { maximo: max, minimo: x, dia };
        r.crash = { dia, tipo: 'crash', pico: dia - hace, valor: x / max - 1 };
        r.sucesos.push(r.crash);
      }
      for (const s of m.sucesos) if (s.tipo === SUCESO.RESCATE && s.casilla === m.banco && !s.quien && s.casilla !== undefined) r.quiebraBanco = { dia };
      if (m.sucesos.some((s) => s.tipo === SUCESO.RUINA) || m.vivos !== cuantos.total) {
        const antes = cuantos; cuantos = contar(m);
        for (let e = 0; e < cuantos.n.length; e++) if (antes.n[e] > 0 && cuantos.n[e] === 0) { r.extincion = { dia, estrategia: reg.plantel[e] }; r.sucesos.push({ dia, tipo: 'extincion', estrategia: reg.plantel[e] }); }
      }
      return r;
    },
    /** Variación del índice en las h últimas sesiones. */
    variacion: (h = 1) => (v.length > h ? v[v.length - 1] / v[v.length - 1 - h] - 1 : 0),
    empresas(m) { let n = 0; for (let j = 0; j < m.M; j++) n += m.viva[j]; return n; },
  };
}
function contar(m) {
  const n = new Int32Array(m.plantel.length);
  for (let i = 0; i < m.N; i++) if (m.vivo[i]) n[m.estr[i]]++;
  return { n, total: m.vivos };
}
