// El mercado de derivados para la página: la lista 'derivados' y los contratos de la ficha de un inversor. Dinero en euros, volatilidades en tanto por uno.
import { DER, IND, IND_N } from '../motor/contratos.js';
import { P, FASE, INDICE, nInversores, mediaHorquilla } from '../motor/mundo.js';

const NOMBRE = { [DER.FUTURO]: 'futuro', [DER.COMPRA]: 'compra', [DER.VENTA]: 'venta' };
const idDe = (m, u) => (u === INDICE ? 'indice' : m.deriv.idEmp[u]);
/** Lo que vale el contrato c al último cierre. En un futuro, el precio a plazo por el tamaño: no se paga. */
const contrato = (m, c) => {
  const d = m.deriv, u = d.u[c];
  return { c, u, subyacente: idDe(m, u), simbolo: m.simbolo[d.activo[u]], tipo: NOMBRE[d.tipo[c]], vence: d.vence[c], quedan: d.vence[c] - m.dia + 1, precioPactado: d.tipo[c] === DER.FUTURO ? null : d.K[c] / 100, tamano: d.mult[c] };
};

/** { hay: false } si la simulación nació sin derivados. */
export function derivados({ m, reg }) {
  const d = m.deriv;
  if (!d) return { hay: false };
  const cap = m.mercado.capitalizacion, subyacentes = [], contratos = [], cuantos = new Int32Array(reg.plantel.length);
  for (let u = 0; u < d.activo.length; u++) {
    const a = d.activo[u];
    if (a >= 0) subyacentes.push({ u, id: idDe(m, u), nombre: m.nombre[a], simbolo: m.simbolo[a], precio: m.precio[a] / 100, sigma: d.b[u], coste: d.c[u] });
  }
  let delta = 0, gamma = 0, vega = 0, volumen = 0;
  for (let c = 0; c < d.u.length; c++) {
    if (d.u[c] < 0) continue;
    const w = d.w[c], signo = (s) => (w + s * mediaHorquilla(m, c, w, s)) / 100;
    contratos.push({ ...contrato(m, c), prima: w / 100, compra: signo(1), vende: signo(-1), sigma: d.iv[c], delta: d.dn[c] / 100, abiertos: 2 * d.largos[c] - d.neto[c], neto: d.neto[c], volumen: d.vol[c] });
    delta += d.neto[c] * d.dn[c]; gamma += d.neto[c] * d.gam[c]; vega += d.neto[c] * d.vega[c];
  }
  for (let j = 0; j < m.M; j++) if (m.viva[j]) volumen += (m.ind[j * IND_N + IND.VOLUMEN63] || 0) * m.precio[j];
  for (let i = 0, n = nInversores(m); i < n; i++) if (d.cuantos[i] > 0) cuantos[m.estr[i]]++;
  return { hay: true, dia: m.dia - 1, abierto: d.fase === FASE.ABIERTO, abreDia: d.fase === FASE.ABIERTO ? null : d.abreDia, porQuiebra: d.fase === FASE.CERRADO, miedo: d.miedo, bolsa: cap / 100, volumenBolsa: volumen / 100, subyacentes, contratos,
    mesa: { capital: d.capital / 100, objetivo: m.p['derivados.capital'] * cap / 100, delta: delta / 100, gamma: -gamma / 100, vega: vega / 100, coberturaHoy: d.cobertura / 100, quiebras: d.quiebras, ultimaQuiebra: d.ultimaQuiebra < 0 ? null : d.ultimaQuiebra, puesto: d.puesto / 100, devuelto: d.devuelto / 100 },
    camara: { fondo: d.fondo / 100, impagos: d.impagos / 100, cuantosImpagos: d.cuantosImpagos, adelantos: d.adelantos / 100, recortado: d.recortado / 100 },
    resultados: reg.plantel.map((estrategia, e) => ({ estrategia, inversores: cuantos[e], primas: (d.primas[e] || 0) / 100, resultado: (d.resultado[e] || 0) / 100 })) };
}

/** Lo que añade a la ficha de un inversor. Nada, si no hay derivados. */
export function contratosDe(m, i) {
  const d = m.deriv, r = [];
  if (!d) return {};
  for (let k = i * P; k < (i + 1) * P; k++) if (d.pc[k] >= 0) { const c = d.pc[k]; r.push({ ...contrato(m, c), posicion: d.pn[k], valor: d.tipo[c] === DER.FUTURO ? 0 : d.pn[k] * d.w[c] / 100 }); }
  return { contratos: r, garantia: d.bloqueo[i] / 100, debeCamara: d.debe[i] / 100 };
}
