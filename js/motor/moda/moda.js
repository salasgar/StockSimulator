// La moda (doc. 1, 4): cada inversor mira a 8 (vecinos fijos y algún famoso) y se entusiasma o se desengaña con lo que ve.
//   e ← (1 − olvido)·e + F·2·f·[ 0,03·tanh(8·(R_vecinos − R_hábito)) + 0,03·(ē_vecinos − h) ]       una vez por semana, escalonado
// f = gen `gregario`; R_vecinos = rentabilidad de la cartera de los observados en el último trimestre (sin gastos ni aportaciones),
// recortada a ±40 %; R_hábito = media lenta (1 año) de lo que se suele ver; h = media lenta (1 año) del propio e: el HARTAZGO, que
// agota las modas (sin él y sin el hábito, el entusiasmo se queda pegado en ±0,7). Con moda.F = 0 no hace nada ni gasta sorteos.
// Escribe m.entus, m.habito y m.moda.calor (lo usa mercado/exposicion.js); m.moda.famosos lo usa la oleada de evolucion/.
import { IND, IND_N, K, GEN, GEN_N, FLUJO } from '../contratos.js';
import { azar } from '../azar.js';
import { tanh, acotar } from '../mates.js';

export const PARAMETROS = [
  { clave: 'moda.F', nombre: 'Fuerza de la moda', ayuda: 'Cuánto se contagian los inversores unos a otros (0 = nada; 1 = calibrado; 2 = exagerado)', defecto: 1, min: 0, max: 3, cambio: 'nada' },
  { clave: 'moda.olvido', nombre: 'Olvido del entusiasmo', ayuda: 'Parte del entusiasmo que se pierde cada semana si nada lo alimenta', defecto: 0.03, min: 0.005, max: 0.2, cambio: 'nada', avanzado: true },
  { clave: 'moda.famosos', nombre: 'Peso de los famosos', ayuda: 'Parte de a quién mira cada uno que son los famosos: los de mayor rentabilidad del último año', defecto: 0.2, min: 0, max: 1, cambio: 'nada', avanzado: true },
  { clave: 'moda.hartazgo', nombre: 'Hartazgo', ayuda: 'Las modas se agotan: cuenta menos el entusiasmo ajeno si uno ya lleva tiempo entusiasmado', defecto: true, cambio: 'nada', avanzado: true },
  { clave: 'moda.habito', nombre: 'Costumbre', ayuda: 'Lo que ganan los demás se compara con lo que suelen ganar, no con cero', defecto: true, cambio: 'nada', avanzado: true },
];
/** Observados por inversor; días entre actualizaciones; parte de la población que es famosa; recorte de R_vecinos. */
export const RED = 8;
const SEMANA = 5, FAMA = 0.02, TOPE_R = 0.4, K_R = 0.03, K_E = 0.03, PENDIENTE = 8;
const SEMANAS_TRIM = 13, SEMANAS_ANIO = 52, DIAS_CALOR = 10;

/** m.moda.calor[a]: lo de moda que está cada activo, en puntuación típica entre las empresas (±3). m.entus[i]: entusiasmo, en [−1, 1]. */
export function crearModa(m) {
  Object.assign(m.moda, {
    calor: new Float32Array(m.A),
    racha: new Float64Array(m.M),            // rentabilidad exponencial de unos 10 días de cada empresa
    idCalor: new Int32Array(m.M).fill(-1),   // a qué empresa se refiere cada fila
    red: new Int32Array(m.N * RED),          // casilla observada, o −1 = un famoso
    idRed: new Int32Array(m.N).fill(-1),     // inversor para el que se tejió la fila (si cambia, es otro y se teje de nuevo)
    rTrim: new Float32Array(m.N), rAnio: new Float32Array(m.N),   // rentabilidad de la cartera en un trimestre y en un año (exponenciales)
    rHab: 0,                                 // R_hábito, común a todos
    famosos: new Int32Array(m.N), famCasilla: new Int32Array(m.N), nFamosos: 0,
  });
}

export function pasoModa(m) {
  const F = m.p['moda.F'];
  if (!(F > 0) || m.p['contrafactual.pararFomo'] === true) return;
  calor(m);
  if (m.dia % SEMANA === 0) famosos(m);
  contagio(m, F);
}

/** Calor de cada empresa: su racha de unos 10 días, en puntuación típica entre las que cotizan. Los fondos, 0. */
function calor(m) {
  const { M, ind, moda: d } = m;
  let n = 0, s1 = 0, s2 = 0;
  for (let j = 0; j < M; j++) {
    if (!m.viva[j]) continue;
    if (d.idCalor[j] !== m.idEmp[j]) { d.idCalor[j] = m.idEmp[j]; d.racha[j] = 0; }
    const r = ind[j * IND_N + IND.R1];
    d.racha[j] = d.racha[j] * (1 - 1 / DIAS_CALOR) + (r === r ? r : 0);
    n++; s1 += d.racha[j]; s2 += d.racha[j] * d.racha[j];
  }
  const media = n ? s1 / n : 0, sd = n > 1 ? Math.sqrt(Math.max(0, s2 / n - media * media)) : 0;
  for (let a = 0; a < m.A; a++) d.calor[a] = a < M && m.viva[a] && sd > 0 ? acotar((d.racha[a] - media) / sd, -3, 3) : 0;
}

/** Los de mayor rentabilidad del último año: el 2 % de los vivos (al menos 1). */
function famosos(m) {
  const d = m.moda, orden = m.tmp.modaOrden || (m.tmp.modaOrden = new Int32Array(m.N));
  let n = 0;
  for (let i = 0; i < m.N; i++) if (m.vivo[i] && d.idRed[i] === m.idInv[i]) orden[n++] = i;
  const v = orden.subarray(0, n).sort((x, y) => d.rAnio[y] - d.rAnio[x] || m.idInv[x] - m.idInv[y]);
  d.nFamosos = Math.min(n, Math.max(1, Math.round(FAMA * n)));
  for (let k = 0; k < d.nFamosos; k++) { d.famCasilla[k] = v[k]; d.famosos[k] = m.idInv[v[k]]; }
}

/** Una semana de cada inversor, escalonada por su id. */
function contagio(m, F) {
  const { p, moda: d, entus, habito } = m, r = azar(m, FLUJO.MODA), olvido = 1 - p['moda.olvido'];
  const harto = p['moda.hartazgo'] !== false, costumbre = p['moda.habito'] !== false;
  let suma = 0, cuantos = 0;
  for (let i = 0; i < m.N; i++) {
    if (!m.vivo[i]) continue;
    if (d.idRed[i] !== m.idInv[i]) tejer(m, i, r);
    if ((m.dia + m.idInv[i]) % SEMANA !== 0) continue;
    const g = semana(m, i);
    d.rTrim[i] = d.rTrim[i] * (1 - 1 / SEMANAS_TRIM) + g;
    d.rAnio[i] = d.rAnio[i] * (1 - 1 / SEMANAS_ANIO) + g;
    let R = 0, E = 0, n = 0;
    for (let k = 0; k < RED; k++) {
      let c = d.red[i * RED + k];
      if (c < 0) {
        if (!d.nFamosos) continue;
        const q = r.entero(d.nFamosos);
        c = d.famCasilla[q];
        if (m.idInv[c] !== d.famosos[q]) continue;
      }
      else if (!m.vivo[c]) c = d.red[i * RED + k] = vecino(m, i, r);    // el vecino se fue: otro en su lugar
      if (c < 0 || c === i || !m.vivo[c] || d.idRed[c] !== m.idInv[c]) continue;
      R += acotar(d.rTrim[c], -TOPE_R, TOPE_R); E += entus[c]; n++;
    }
    if (n === 0) continue;
    R /= n; E /= n;
    suma += R; cuantos++;
    const f = m.genes[i * GEN_N + GEN.gregario], h = harto ? habito[i] : 0, base = costumbre ? d.rHab : 0;
    entus[i] = acotar(olvido * entus[i] + F * 2 * f * (K_R * tanh(PENDIENTE * (R - base)) + K_E * (E - h)), -1, 1);
    if (harto) habito[i] += (entus[i] - habito[i]) / SEMANAS_ANIO;
  }
  // R_hábito: media lenta (1 año) de lo que ven todos
  if (cuantos) d.rHab += (suma / cuantos - d.rHab) / (SEMANAS_ANIO * SEMANA);
}

/** Rentabilidad de la cartera de hoy en las 5 últimas sesiones (sin dividendos, gastos ni aportaciones). */
function semana(m, i) {
  const { A, pos, precio, ind } = m, b = (K + i) * A, w = m.patr[i];
  if (!(w > 0)) return 0;
  let g = 0;
  for (let a = 0; a < A; a++) {
    const q = pos[b + a];
    if (q === 0) continue;
    const r = ind[a * IND_N + IND.R5];
    if (r === r) g += q * precio[a] * r;
  }
  return g / w;
}

/**
 * Teje la fila del inversor i: cada uno de los 8 es un vecino fijo (otro inversor vivo al azar; si se va, se busca otro) o, con
 * probabilidad moda.famosos, «un famoso» que se sortea cada semana. Una hija hereda las rentabilidades de su madre.
 */
function tejer(m, i, r) {
  const d = m.moda, pf = m.p['moda.famosos'];
  for (let k = 0; k < RED; k++) {
    d.red[i * RED + k] = r.uniforme() < pf ? -1 : vecino(m, i, r);
  }
  d.idRed[i] = m.idInv[i];
  d.rTrim[i] = 0; d.rAnio[i] = 0;
  if (m.padre[i] < 0) return;
  for (let c = 0; c < m.N; c++) {
    if (c !== i && m.vivo[c] && m.idInv[c] === m.padre[i] && d.idRed[c] === m.idInv[c]) { d.rTrim[i] = d.rTrim[c]; d.rAnio[i] = d.rAnio[c]; return; }
  }
}

/** Otro inversor vivo al azar (casilla), o −1 si no aparece en 64 intentos. */
function vecino(m, i, r) {
  for (let k = 0; k < 64; k++) {
    const c = r.entero(m.N);
    if (c !== i && m.vivo[c]) return c;
  }
  return -1;
}
