// Mutación (doc. 3, 2.6). Los genes se mueven en su escala llevada a [0, 1] (logarítmica en los «log»), con rebote en los bordes:
// sin selección, cada gen acaba uniforme en su escala, así que lo que se aparte de eso es selección. El rango de un gen es también
// el tope de la mutación (el `periodo` se siembra en el tramo de cada estrategia, pero muta en todo su rango).
import { GEN_N, GEN_DEUDA, RASGO_DEUDA, COMUNES_N } from '../contratos.js';
import { genesDe, valorGen, unidadGen, sembrarGenes } from '../mundo.js';

export const PARAMETROS = [
  { clave: 'mutacion.sigma', nombre: 'Tamaño de la mutación', ayuda: 'Desviación típica del cambio de cada gen, en partes de su rango', defecto: 0.10, min: 0, max: 0.5, cambio: 'nada' },
  { clave: 'mutacion.estrategia', nombre: 'Cambio de estrategia', ayuda: 'Probabilidad de que una hija cambie de estrategia, a otra cualquiera por igual', defecto: 0.02, min: 0, max: 1, cambio: 'nada' },
];

/**
 * Un gen de sí o no está siempre en el centro de su mitad, y con pasos pequeños no saldría nunca de ella. Cambia con probabilidad σ/2:
 * 0,05 con la mutación de fábrica (doc. 3). El sorteo sale de las cifras menudas de z, que son uniformes.
 */
const cambiaSiNo = (z, s) => (Math.abs(z) * 1e5) % 1 < s / 2;

/** Rebote en [0, 1]: lo que se pasa de un borde vuelve hacia dentro. */
export function rebotar(u) {
  for (let k = 0; k < 8 && (u < 0 || u > 1); k++) u = u < 0 ? -u : 2 - u;
  return u < 0 ? 0 : u > 1 ? 1 : u;
}

/**
 * Muta a la casilla i con el azar `r`: primero decide si cambia de estrategia (un sorteo); si cambia, conserva los genes comunes,
 * mutados, y siembra los propios de la nueva. Gasta 1 + GEN_N sorteos, y si cambia, 1 + GEN_N − COMUNES_N más. Devuelve true si cambió.
 * Quien llama tiene que llamar a nacerInversor si cambió (la memoria de la estrategia vieja no vale).
 */
export function mutar(m, i, r) {
  const p = m.p, E = m.plantel.length, base = i * GEN_N;
  let cambia = r.uniforme() < p['mutacion.estrategia'] && E > 1;
  if (cambia) {
    let e = r.entero(E - 1);
    if (e >= m.estr[i]) e++;
    m.estr[i] = e;
  }
  const genes = genesDe(m, m.estr[i]), s = p['mutacion.sigma'];
  for (let k = 0; k < GEN_N; k++) {
    const z = r.normal();
    if (k === GEN_DEUDA && s > 0 && m.genes[base + k] !== 0) m.genes[base + k] = valorGen(RASGO_DEUDA, rebotar(unidadGen(RASGO_DEUDA, m.genes[base + k]) + s * z));
    if (k >= genes.length || (cambia && k >= COMUNES_N) || !(s > 0)) continue;
    const g = genes[k];
    if (g.entero && g.max - g.min === 1) {
      if (cambiaSiNo(z, s)) m.genes[base + k] = g.min + g.max - m.genes[base + k];
      continue;
    }
    m.genes[base + k] = valorGen(g, rebotar(unidadGen(g, m.genes[base + k]) + s * z));
  }
  if (cambia) sembrarGenes(m, i, r, false);
  return cambia;
}
