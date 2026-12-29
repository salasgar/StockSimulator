// El oro y la plata para la página: la lista 'metales' y el metal de la ficha de un inversor. Dinero en euros; partes en tanto por uno.
import { K, F, CTA, METALES } from '../motor/contratos.js';
import { nInversores } from '../motor/mundo.js';
import { exp } from '../motor/mates.js';
import { entradaAnalisis } from '../motor/registro/entrada.js';
import { detectarCrashes } from '../motor/analisis/crashes.js';
import { metalesEnCrashes } from '../motor/analisis/metales.js';

const CUSTODIA = ['metales.custodiaOro', 'metales.custodiaPlata'];
/** 'oro' o 'plata' si el activo a es un metal; si no, null. */
export const idMetal = (m, a) => (m.metal && a >= m.M + F && a < m.A ? METALES[m.metal.cual[a - m.M - F]].id : null);
/** Id del activo a como lo ve la página: el de la empresa, 'indice', 'equi', 'oro' o 'plata'. */
export const idActivo = (m, a) => (a < m.M ? m.idEmp[a] : a === m.M ? 'indice' : a === m.M + 1 ? 'equi' : idMetal(m, a));

/**
 * { hay: false } si la simulación nació sin metales. Si no: { metales: [{ cual, a, precio, ref, relacion, onzasInversores, onzasFuera, parteInversores, custodiaAnual,
 * custodiaOnza }], quien: [{ estrategia, oro, plata }] (euros por estrategia), crashes: lo de metalesEnCrashes con los días absolutos (q.desde: sin el rodaje) }.
 */
export function metales({ m, reg }, q = {}) {
  const mt = m.metal;
  if (!mt) return { hay: false };
  const { A, pos, precio } = m, n = nInversores(m), oro = mt.cual.indexOf(0), plata = mt.cual.indexOf(1);
  const relacion = oro >= 0 && plata >= 0 ? precio[mt.a[oro]] / precio[mt.a[plata]] : NaN, quien = reg.plantel.map((estrategia) => ({ estrategia, oro: 0, plata: 0 }));
  const lista = Array.from(mt.a, (a, g) => {
    const cual = METALES[mt.cual[g]].id;
    let suyas = 0;
    for (let i = 0; i < n; i++) { const x = m.vivo[i] ? pos[(K + i) * A + a] : 0; if (x > 0) { suyas += x; quien[m.estr[i]][cual] += x * precio[a] / 100; } }
    return { cual, a, nombre: m.nombre[a], simbolo: m.simbolo[a], precio: precio[a] / 100, ref: exp(mt.ref[g]) / 100, relacion, onzasInversores: suyas, onzasFuera: pos[CTA.REAL * A + a],
      parteInversores: m.emitidas[a] > 0 ? suyas / m.emitidas[a] : 0, custodiaAnual: m.p[CUSTODIA[mt.cual[g]]], custodiaOnza: m.p[CUSTODIA[mt.cual[g]]] * precio[a] / 100 };
  });
  let crashes = [];
  if (reg.tiene('metales') && reg.dias > 1) {
    const e = entradaAnalisis(reg, { desde: q.desde ?? 0 });
    crashes = metalesEnCrashes(e, detectarCrashes(e.global)).map((c) => ({ ...c, pico: c.pico + e.desde, suelo: c.suelo + e.desde }));
  }
  return { hay: true, dia: m.dia - 1, metales: lista, quien: quien.filter((x) => x.oro > 0 || x.plata > 0), crashes };
}

/** Lo que añade a la ficha de un inversor: su metal. Nada, si no hay metales. */
export function metalesDe(m, i) {
  const mt = m.metal;
  if (!mt) return {};
  const w = m.patr[i], r = [];
  for (let g = 0; g < mt.G; g++) {
    const a = mt.a[g], onzas = m.pos[(K + i) * m.A + a], valor = onzas * m.precio[a];
    if (onzas > 0) r.push({ cual: METALES[mt.cual[g]].id, onzas, valor: valor / 100, parte: w > 0 ? valor / w : NaN, custodiaMes: Math.floor(valor * m.p[CUSTODIA[mt.cual[g]]] / 12) / 100 });
  }
  return { metales: r };
}
