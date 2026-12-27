// Nacimientos (doc. 3, 2.5) y entradas de fuera (2.8). La bipartición no crea riqueza ni vende nada: parte cada posición, el efectivo,
// la deuda y el crédito por la mitad (los picos, a cara o cruz) y copia todo lo demás. La madre conserva sus genes; la hija muta.
import { K, GEN, GEN_N, MEM_N, CONCEPTO, SUCESO, USO, FLUJO } from '../contratos.js';
import { azar, azarInversor } from '../azar.js';
import { mover, anotarSuceso } from '../libro.js';
import { altaInversor, patrimonio, sembrarGenes, dotar, partirContratos } from '../mundo.js';
import { nacerInversor } from '../contexto.js';
import { mutar } from './mutacion.js';
import { apuntarNacimiento, ORIGEN } from './genealogia.js';
import { heredarCartera } from './cartera.js';

/** A fin de mes: quien lleva `evolucion.cierres` cierres seguidos con patrimonio ≥ u·W̄ se parte. Sin casillas libres, espera. */
export function biparticiones(m) {
  const umbral = m.p['evolucion.u'] * m.macro.Wmedio, hacen = m.p['evolucion.cierres'];
  const quien = m.tmp.bipartir || (m.tmp.bipartir = new Int32Array(m.N));
  let n = 0;
  for (let i = 0; i < m.N; i++) {
    if (!m.vivo[i]) continue;
    if (!(umbral > 0) || m.patr[i] < umbral || m.embargado[i]) { m.cierresAltos[i] = 0; continue; }
    if (m.cierresAltos[i] < 255) m.cierresAltos[i]++;
    if (m.cierresAltos[i] >= hacen) quien[n++] = i;
  }
  for (let k = 0; k < n; k++) if (bipartir(m, quien[k]) < 0) break;
}

/** Parte al inversor de la casilla i. Devuelve la casilla de la hija, o −1 si no quedan casillas. */
export function bipartir(m, i) {
  const h = altaInversor(m, m.estr[i], i);
  if (h < 0) return -1;
  const { A, pos } = m, bi = (K + i) * A, bh = (K + h) * A, r = azarInversor(m, m.idInv[h], USO.NACER);
  for (let a = 0; a < A; a++) {
    const q = pos[bi + a];
    if (q === 0) continue;
    const mitad = (q >> 1) + ((q & 1) && r.uniforme() < 0.5 ? 1 : 0);
    pos[bi + a] -= mitad; pos[bh + a] = mitad;
  }
  if (m.deriv) partirContratos(m, i, h);
  const curso = m.mercado.curso;                      // con media cartera, medios encargos (la hija decide los suyos)
  for (let e = 0; e < curso.n; e++) if (curso.i[e] === i && curso.id[e] === m.idInv[i]) curso.resto[e] /= 2;
  const s = m.saldo[K + i], c = s >= 0 ? s : -s, x = Math.floor(c / 2) + ((c % 2) && r.uniforme() < 0.5 ? 1 : 0);
  if (s >= 0) mover(m, K + i, K + h, x, CONCEPTO.BIPARTICION); else mover(m, K + h, K + i, x, CONCEPTO.BIPARTICION);
  const linea = m.lineaMargen[i], lh = Math.floor(linea / 2);
  m.lineaMargen[h] = lh; m.lineaMargen[i] = linea - lh;
  m.coste.copyWithin(h * A, i * A, (i + 1) * A);
  m.maxCompra.copyWithin(h * A, i * A, (i + 1) * A);
  m.genes.copyWithin(h * GEN_N, i * GEN_N, (i + 1) * GEN_N);
  m.memoria.copyWithin(h * MEM_N, i * MEM_N, (i + 1) * MEM_N);
  m.entus[h] = m.entus[i]; m.habito[h] = m.habito[i];
  m.cierresAltos[i] = 0;
  m.proxima[h] = m.dia + 1 + r.entero(Math.max(1, m.genes[h * GEN_N + GEN.periodo]));
  const muta = mutar(m, h, azarInversor(m, m.idInv[h], USO.GENES));
  if (muta) nacerInversor(m, h);
  m.patr[i] = patrimonio(m, i); m.patr[h] = patrimonio(m, h);
  heredarCartera(m, h, i);
  apuntarNacimiento(m, h, muta ? ORIGEN.MUTANTE : ORIGEN.NACIMIENTO);
  anotarSuceso(m, SUCESO.NACIMIENTO, { inversor: m.idInv[h], padre: m.idInv[i], casilla: h, estrategia: m.plantel[m.estr[h]], muta });
  return h;
}

/**
 * Entradas de fuera, a fin de mes, cada una con L(t) en efectivo (dinero nuevo, CONCEPTO.INMIGRACION):
 *  · rescate: si quedan menos de rescateUmbral·N*, hasta llegar a ese umbral, con estrategias por igual;
 *  · goteo: `evolucion.goteo`·N* al año, con estrategias por igual;
 *  · oleada: `evolucion.oleada`·F·ē·N* al año con ē > 0 (entusiasmo medio), que copian a un famoso de la moda.
 * El goteo y la oleada acumulan las fracciones de un mes a otro: no gastan sorteos si no entra nadie.
 */
export function entradas(m) {
  const { p, evol } = m, Nref = p['mundo.inversores'];
  if (p['evolucion.rescate']) {
    const falta = Math.ceil(p['evolucion.rescateUmbral'] * Nref) - m.vivos;
    for (let k = 0; k < falta; k++) if (entrar(m, 'rescate') < 0) break;
  }
  evol.goteoResto += p['evolucion.goteo'] * Nref / 12;
  for (; evol.goteoResto >= 1; evol.goteoResto--) if (entrar(m, 'goteo') < 0) { evol.goteoResto = 0; break; }
  const F = p['moda.F'] ?? 0;
  if (p['evolucion.oleada'] > 0 && F > 0) {
    let e = 0;
    for (let i = 0; i < m.N; i++) if (m.vivo[i]) e += m.entus[i];
    e = m.vivos ? e / m.vivos : 0;
    evol.oleadaResto += p['evolucion.oleada'] * F * Math.max(0, e) * Nref / 12;
  }
  for (; evol.oleadaResto >= 1; evol.oleadaResto--) if (entrar(m, 'oleada') < 0) { evol.oleadaResto = 0; break; }
}

const ORIGEN_DE = { rescate: ORIGEN.RESCATE, goteo: ORIGEN.GOTEO, oleada: ORIGEN.OLEADA };

/** Un inversor nuevo de fuera. Devuelve su casilla, o −1 si no quedan. */
function entrar(m, via) {
  const r = azar(m, FLUJO.EVOLUCION), famoso = via === 'oleada' ? elegirFamoso(m, r) : -1;
  const e = famoso >= 0 ? m.estr[famoso] : r.entero(m.plantel.length);
  const i = altaInversor(m, e);
  if (i < 0) return -1;
  const id = m.idInv[i];
  if (famoso >= 0) {
    m.genes.copyWithin(i * GEN_N, famoso * GEN_N, (famoso + 1) * GEN_N);
    mutar(m, i, azarInversor(m, id, USO.GENES));
  } else sembrarGenes(m, i, azarInversor(m, id, USO.GENES));
  const L = Math.max(0, Math.round(m.macro.L));
  dotar(m, K + i, L, CONCEPTO.INMIGRACION);
  m.patr[i] = L;
  heredarCartera(m, i, -1);
  m.proxima[i] = m.dia + 1 + azarInversor(m, id, USO.NACER).entero(Math.max(1, m.genes[i * GEN_N + GEN.periodo]));
  nacerInversor(m, i);
  if (via === 'rescate') m.evol.rescatados++;
  apuntarNacimiento(m, i, ORIGEN_DE[via]);
  anotarSuceso(m, SUCESO.INMIGRACION, { inversor: id, casilla: i, estrategia: m.plantel[m.estr[i]], via, valor: L, copia: famoso >= 0 ? m.idInv[famoso] : -1 });
  return i;
}

/** Uno al azar de los famosos que publica la moda (m.moda.famosos, por id), o −1 si no hay. Gasta un sorteo si hay alguno. */
function elegirFamoso(m, r) {
  const f = m.moda && m.moda.famosos, n = f ? m.moda.nFamosos : 0;
  if (!n) return -1;
  const id = f[r.entero(n)];
  for (let i = 0; i < m.N; i++) if (m.vivo[i] && m.idInv[i] === id) return i;
  return -1;
}
