// El creador de mercado: filial del banco con caja e inventario FINITOS. Cada día publica, para cada empresa, una curva que dice
// cuánto compra o vende a cada precio (doc. 1, 1.3). Todo el estado va en unidades que un split no cambia: la referencia,
// como distancia al último cierre, y el volumen medio, como parte de las acciones.
import { CTA, CONCEPTO, DIAS_MES, SUCESO } from '../contratos.js';
import { exp, ln, tan, acotar } from '../mates.js';
import { mover, anotarSuceso } from '../libro.js';
import { dotar } from '../mundo.js';

export const PARAMETROS = [
  { clave: 'creador.activo', nombre: 'Creador de mercado', ayuda: 'Alguien que siempre ofrece comprar y vender un poco. Sin él, solo hay precio si se encuentran compradores y vendedores', defecto: true, cambio: 'nada', avanzado: true },
  { clave: 'creador.inventario', nombre: 'Inventario del creador', ayuda: 'Parte de las acciones de cada empresa que quiere tener (nunca pasa del doble)', defecto: 0.02, min: 0, max: 0.1, cambio: 'nada', avanzado: true },
  { clave: 'creador.capital', nombre: 'Capital del creador', ayuda: 'Caja más acciones que debe tener, en partes de la capitalización. Con menos, da menos profundidad', defecto: 0.04, min: 0.005, max: 0.2, cambio: 'nada', avanzado: true },
  { clave: 'creador.impacto', nombre: 'Impacto en el precio', ayuda: 'Cuánto se mueve el precio al comprar mucho de golpe (Y)', defecto: 2.5, min: 0.2, max: 4, cambio: 'nada', avanzado: true },
  { clave: 'creador.sigma0', nombre: 'Agitación de referencia', ayuda: 'Volatilidad diaria normal de una acción', defecto: 0.012, min: 0.004, max: 0.04, cambio: 'nada', avanzado: true },
  { clave: 'creador.theta', nombre: 'Memoria de la agitación', ayuda: 'Cuánto se aparta el creador cuando la acción está agitada (0 = nada; menos de 1 siempre)', defecto: 0.8, min: 0, max: 0.95, cambio: 'nada', avanzado: true },
  { clave: 'creador.rho', nombre: 'Inferencia entre acciones', ayuda: 'Si todas las acciones reciben ventas, el creador supone que la causa es común y baja todas (0 = mira cada una por separado)', defecto: 0.75, min: 0, max: 0.95, cambio: 'nada' },
  { clave: 'creador.noticias', nombre: 'Noticias en la cotización', ayuda: 'Qué parte de una noticia pública (lo que cambia el beneficio esperado) recoge el creador en el precio al que ofrece comprar y vender', defecto: 1, min: 0, max: 1, cambio: 'nada' },
  { clave: 'creador.sesgo', nombre: 'Prisa por volver a su inventario', ayuda: 'Cuánto encarece lo que le falta y abarata lo que le sobra', defecto: 0.4, min: 0, max: 2, cambio: 'nada', avanzado: true },
  { clave: 'creador.phiMax', nombre: 'Tope de lo pasajero', ayuda: 'Parte máxima de un movimiento que el creador puede llegar a tomar por pasajera', defecto: 0.98, min: 0, max: 1, cambio: 'nada', avanzado: true },
  { clave: 'creador.aprende', nombre: 'Aprendizaje del creador', ayuda: 'Velocidad con que aprende qué parte de cada movimiento es pasajera (0 = no aprende)', defecto: 0.01, min: 0, max: 0.1, cambio: 'nada', avanzado: true },
];
const RESCATE_MAX = 0.05;      // parte de su capital que el banco pone, como mucho, cada mes
const PHI0 = 0.4, LINEAL = 0.3, V_MIN = 0.001, OLVIDO_SIGMA = 0.95, OLVIDO_VOLUMEN = 0.99, OLVIDO_INDICE = 0.98;

/** Inventario inicial de cada empresa y caja hasta el capital objetivo. */
export function crearCreador(m) {
  const { M } = m, v = () => new Float64Array(M);
  Object.assign(m.creador, {
    id: new Int32Array(M).fill(-1),   // a qué empresa se refiere cada fila (una casilla se reutiliza)
    desvio: v(),                      // referencia de mañana menos el último cierre (en logaritmo)
    sigma: v(), vbar: v(),            // volatilidad diaria reciente; volumen medio, en partes de las acciones
    phi: v(), previo: v(),            // parte pasajera de los movimientos propios; última rentabilidad propia
    phiComun: PHI0, sigmaInd: 0.01, rInd: 0,
    rescates: 0, retirado: 0,         // céntimos acumulados que le ha puesto, y que le ha dado, el banco
  });
  let cap = 0;
  for (let j = 0; j < M; j++) {
    if (!m.viva[j]) continue;
    m.pos[CTA.CREADOR * m.A + j] = Math.round(m.p['creador.inventario'] * m.emitidas[j]);
    cap += m.precio[j] * m.emitidas[j];
    estrenar(m, j);
  }
  dotar(m, CTA.CREADOR, Math.max(0, m.p['creador.capital'] - m.p['creador.inventario']) * cap);
}
function estrenar(m, j) {
  const c = m.creador;
  c.id[j] = m.idEmp[j]; c.desvio[j] = 0; c.sigma[j] = m.p['creador.sigma0']; c.vbar[j] = 0.003; c.phi[j] = PHI0; c.previo[j] = 0;
}

/** Prepara las curvas de hoy: { ref, s, S, peso, vende, compra } por empresa, y la caja que puede gastar en cada una. */
export function abrirCreador(m) {
  const { M, A, p, creador: c } = m, t = m.tmp, activo = p['creador.activo'], s0 = p['creador.sigma0'];
  const q = t.creador || (t.creador = { ref: new Float64Array(M), s: new Float64Array(M), S: new Float64Array(M), peso: new Float64Array(M),
    vende: new Float64Array(M), compra: new Float64Array(M), comun: 0 });
  let cap = 0, inventario = 0;
  for (let j = 0; j < M; j++) {
    if (!m.viva[j]) continue;
    if (c.id[j] !== m.idEmp[j]) estrenar(m, j);
    cap += m.precio[j] * m.emitidas[j];
    inventario += m.pos[CTA.CREADOR * A + j] * m.precio[j];
  }
  const objetivo = p['creador.capital'] * cap;
  if (activo) ajustarCapital(m, m.saldo[CTA.CREADOR] + inventario, objetivo);
  const dep = acotar((m.saldo[CTA.CREADOR] + inventario) / objetivo, 0.1, 1);
  const y = p['creador.impacto'], th = p['creador.theta'];
  q.comun = 0;
  for (let j = 0; j < M; j++) {
    if (!m.viva[j]) continue;
    const l0 = ln(m.precio[j]), i0 = p['creador.inventario'] * m.emitidas[j], tiene = m.pos[CTA.CREADOR * A + j];
    q.s[j] = y * s0 * exp(th * ln(acotar(c.sigma[j] / s0, 0.3, 6)));
    q.peso[j] = 0.6 + 0.4 * m.beta[j];
    if (!activo) { q.ref[j] = l0; q.S[j] = 0; q.vende[j] = 0; q.compra[j] = 0; continue; }
    const sesgo = i0 >= 1 ? p['creador.sesgo'] * q.s[j] * tan(1.4 * acotar((tiene - i0) / i0, -1, 1)) : 0;
    q.ref[j] = l0 + acotar(c.desvio[j] - sesgo + p['creador.noticias'] * m.mercado.noticia[j], -0.25, 0.25);
    q.S[j] = dep * Math.max(c.vbar[j], V_MIN) * m.emitidas[j];
    limites(m, j, m.precio[j]);
  }
  return q;
}

/** Límites duros: no vende lo que no tiene, no pasa del doble del inventario normal ni gasta más de 1/4 de su caja en una acción. */
export function limites(m, j, precio) {
  const q = m.tmp.creador, tiene = m.pos[CTA.CREADOR * m.A + j];
  if (!m.p['creador.activo']) { q.vende[j] = 0; q.compra[j] = 0; return; }
  q.vende[j] = tiene;
  q.compra[j] = Math.max(0, Math.min(Math.floor(2 * m.p['creador.inventario'] * m.emitidas[j]) - tiene, Math.floor(m.saldo[CTA.CREADOR] / 4 / precio)));
}

/** Acciones que compra (> 0) o vende (< 0) el creador si el precio de j es exp(x). */
export function curva(q, j, x) {
  const z = (q.ref[j] + q.comun * q.peso[j] - x) / q.s[j], d = q.S[j] * (LINEAL * z + (1 - LINEAL) * z * Math.abs(z));
  return d > q.compra[j] ? q.compra[j] : d < -q.vende[j] ? -q.vende[j] : d;
}

/** Con poco capital, el banco lo repone una vez al mes (rescate); lo que le sobra se lo va llevando el banco. */
function ajustarCapital(m, capital, objetivo) {
  const c = m.creador;
  if (capital > 1.3 * objetivo) {
    const x = Math.min(Math.floor((capital - 1.3 * objetivo) / DIAS_MES), Math.max(0, m.saldo[CTA.CREADOR]));
    mover(m, CTA.CREADOR, CTA.BANCO, x, CONCEPTO.OTROS);
    c.retirado += x;
  } else if (capital < 0.25 * objetivo && m.dia % DIAS_MES === 0) {
    const x = Math.floor(Math.min(0.25 * objetivo - capital, RESCATE_MAX * Math.max(0, m.saldo[CTA.BANCO])));
    mover(m, CTA.BANCO, CTA.CREADOR, x, CONCEPTO.OTROS);
    c.rescates += x;
    anotarSuceso(m, SUCESO.RESCATE, { empresa: m.idEmp[m.banco], casilla: m.banco, valor: x, quien: 'creador' });
  }
}

/** Al cerrar la subasta de j: referencia de mañana, volatilidad y volumen medios. x: ln del nuevo precio; r: rentabilidad de hoy. */
export function recordarCruce(m, j, x, r, volumen) {
  const c = m.creador, q = m.tmp.creador, comun = q.comun * q.peso[j];
  c.desvio[j] = volumen > 0 ? -c.phi[j] * (x - q.ref[j] - comun) - c.phiComun * comun : q.ref[j] - x;
  c.sigma[j] = Math.sqrt(OLVIDO_SIGMA * c.sigma[j] * c.sigma[j] + (1 - OLVIDO_SIGMA) * r * r);
  c.vbar[j] = OLVIDO_VOLUMEN * c.vbar[j] + (1 - OLVIDO_VOLUMEN) * volumen / m.emitidas[j];
}

/** Aprende qué parte de cada movimiento se deshace al día siguiente: φ sube si las rentabilidades se repiten y baja si rebotan. */
export function aprender(m, rentab, rInd) {
  const c = m.creador, vel = m.p['creador.aprende'];
  const paso = (v, prod, s, max) => acotar(v + vel * acotar(prod / (s * s), -3, 3), 0, max), pm = m.p['creador.phiMax'];
  for (let j = 0; j < m.M; j++) {
    if (!m.viva[j]) continue;
    const propia = rentab[j] - rInd;
    if (c.sigma[j] > 0) c.phi[j] = paso(c.phi[j], propia * c.previo[j], c.sigma[j], pm);
    c.previo[j] = propia;
  }
  if (c.sigmaInd > 0) c.phiComun = paso(c.phiComun, rInd * c.rInd, c.sigmaInd, pm);
  c.rInd = rInd;
  c.sigmaInd = Math.sqrt(OLVIDO_INDICE * c.sigmaInd * c.sigmaInd + (1 - OLVIDO_INDICE) * rInd * rInd);
}
