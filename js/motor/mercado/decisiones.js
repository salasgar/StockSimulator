// Quién decide hoy: a quien le toca revisión, a quien su estrategia lo pide con vigilar() y a quien algo le llama la atención.
import { USO, GEN, GEN_N, IND, IND_N, FUND, FUND_N, K, DIAS_ANIO } from '../contratos.js';
import { azarInversor } from '../azar.js';
import { ln, exp, acotar } from '../mates.js';
import { estrategiaDe, recogerPedidos, soltarMetal } from '../mundo.js';
import { prepararEstrategias, cargarYo, crearSalida, limpiarSalida } from '../contexto.js';
import { prepararExposicion, ajustarExposicion } from './exposicion.js';
import { crearEjecucion, abrirEjecucion, porComprar, pesosAEncargos, enviarEncargos } from './ejecucion.js';
import { crearOpiniones, recordarNoticia, opinar } from './opinion.js';

export const PARAMETROS = [
  { clave: 'atencion.fuerza', nombre: 'Fuerza de la atención', ayuda: 'Cuánto hacen reaccionar las noticias y los saltos de precio a quien no le tocaba decidir (0 = nadie reacciona)', defecto: 2, min: 0, max: 5, cambio: 'nada' },
  { clave: 'mundo.llegada', nombre: 'Llegada de los inversores', ayuda: 'Años en que se reparten las primeras decisiones de los inversores del principio (0 = cada uno, dentro de su periodo de revisión)', defecto: 1, min: 0, max: 5, unidad: 'años', cambio: 'reiniciar', avanzado: true },
  { clave: 'atencion.propias', nombre: 'Mirar lo propio', ayuda: 'Parte de las veces que uno se fija en una empresa de las que tiene y no en una cualquiera', defecto: 0.5, min: 0, max: 1, cambio: 'nada', avanzado: true },
];
// Lo que llama la atención una empresa, de 0 a 1: publicar resultados; una noticia o un salto del tamaño de costumbre, un décimo.
const PUBLICAR = 1, COSTUMBRE = 0.1;
/** Lo que se puede digerir de una noticia en un día (en logaritmo): el resto queda para los siguientes. */
const NOTICIA_MAX = 0.2;

/**
 * Todos nacen con la misma porción del mercado, que casi nadie quiere conservar. Si cada uno la cambiara en su primer periodo de revisión, los que
 * revisan a menudo (que venden) irían por delante de los que revisan una vez al año (que compran), y la bolsa se hundiría y rebotaría sin motivo.
 * Por eso las primeras decisiones se reparten por igual a lo largo de `mundo.llegada`, y hasta la suya nadie hace nada.
 */
export function crearDecisiones(m) {
  const plazo = Math.round(m.p['mundo.llegada'] * DIAS_ANIO);
  m.mercado.espera = new Int32Array(m.N).fill(-1);   // id del inversor que aún no ha tomado su primera decisión
  for (let i = 0; i < m.N; i++) if (m.vivo[i]) {
    m.proxima[i] = m.dia + azarInversor(m, m.idInv[i], USO.ATENCION).entero(Math.max(plazo, m.genes[i * GEN_N + GEN.periodo]));
    if (plazo > 0) m.mercado.espera[i] = m.idInv[i];
  }
  m.mercado.esperado = new Float64Array(m.M);        // beneficio esperado por acción que ya está digerido, para saber si hay noticia hoy
  m.mercado.noticia = new Float64Array(m.M);         // la de hoy: cuánto ha cambiado, en logaritmo
  m.mercado.idEsperado = new Int32Array(m.M).fill(-1);
  crearOpiniones(m);
  crearEjecucion(m);
  llamativas(m);
}

export function pasoDecisiones(m) {
  const ctx = prepararEstrategias(m), salida = m.tmp.salida || (m.tmp.salida = crearSalida(m.A)), { forzado } = abrirEjecucion(m);
  const llama = llamativas(m), fuerza = m.p['atencion.fuerza'], sinFomo = m.p['contrafactual.pararFomo'] === true, { espera } = m.mercado;
  prepararExposicion(m);
  for (let i = 0; i < m.N; i++) {
    if (!m.vivo[i] || m.embargado[i] || forzado[i]) continue;
    const est = estrategiaDe(m, m.estr[i]);
    if (sinFomo && est.id === 'fomo') continue;
    const toca = m.proxima[i] <= m.dia;
    if (espera[i] >= 0) { if (!toca && espera[i] === m.idInv[i]) continue; espera[i] = -1; }
    let solo = -1;
    if (toca) m.proxima[i] = m.dia + Math.max(1, m.genes[i * GEN_N + GEN.periodo]);
    else if (!(est.vigilar && est.vigilar(ctx, cargarYo(m, i, USO.VIGILAR)))) {
      if (!est.matizable || !(fuerza > 0)) continue;
      solo = seFija(m, i, llama, fuerza);
      if (solo < 0) continue;
    }
    const yo = cargarYo(m, i);
    if (!(yo.patrimonio > 0)) continue;
    limpiarSalida(salida).moda = 0;
    est.decidir(ctx, yo, salida);
    if (m.metal) soltarMetal(m, est, yo, salida);
    if (m.deriv && est.derivados) recogerPedidos(m, i, salida);
    if (est.matizable) ajustarExposicion(m, i, yo, salida);
    if (solo >= 0) opinar(m, i, yo, salida, solo, porComprar(m, i, solo));
    pesosAEncargos(m, i, yo, salida, solo);
  }
  enviarEncargos(m);
}

/**
 * La noticia de hoy de cada empresa y cuánto llama la atención: resultados y noticias de hoy, y lo que se movió ayer sin noticia que lo
 * explicara. Por acción, para que ampliar capital no parezca una buena noticia; un split no lo es.
 */
function llamativas(m) {
  const { ind, fund, mercado: k } = m, v = m.tmp.llama || (m.tmp.llama = new Float64Array(m.M)), s0 = m.p['creador.sigma0'];
  for (let j = 0; j < m.M; j++) {
    const ayer = k.noticia[j], misma = k.idEsperado[j] === m.idEmp[j];
    v[j] = 0; k.noticia[j] = 0;
    if (!m.viva[j]) continue;
    const b = j * IND_N, E = fund[j * FUND_N + FUND.BENEF_ESP] / m.emitidas[j], r = ind[b + IND.R1];
    recordarNoticia(m, j, misma ? ayer : 0, misma && r === r ? ln(1 + r) : 0, misma);
    const antes = misma ? k.esperado[j] * m.precio[j] / k.cierre[j] : E;
    const nueva = (E > 0 && antes > 0 ? ln(E / antes) : 0) + m.beta[j] * (m.macro.noticiaPrima + m.macro.noticiaTipo), x = k.noticia[j] = acotar(nueva, -NOTICIA_MAX, NOTICIA_MAX);
    v[j] = Math.min(1, (ind[b + IND.PUBLICA_HOY] ? PUBLICAR : 0) + COSTUMBRE * (Math.abs(x) + (r === r ? Math.abs(ln(1 + r) - ayer) : 0)) / s0);
    k.esperado[j] = E * exp(x - nueva); k.idEsperado[j] = m.idEmp[j];
  }
  return v;
}

/** El inversor i se fija en UNA empresa, suya o cualquiera: cuanto más llama la atención, más probable. Devuelve cuál, si le hace actuar, o −1. Siempre gasta dos sorteos. */
function seFija(m, i, llama, fuerza) {
  const r = azarInversor(m, m.idInv[i], USO.ATENCION), { M, A, pos } = m, b = (K + i) * A, propias = m.p['atencion.propias'];
  let u = r.uniforme(), j = -1;
  const actua = r.uniforme(), mia = u < propias;
  u = mia ? u / propias : (u - propias) / (1 - propias);
  let suma = 0;
  for (let a = 0; a < M; a++) if (llama[a] > 0 && (!mia || pos[b + a] > 0)) suma += llama[a];
  if (!(suma > 0)) return -1;
  u *= suma;
  for (let a = 0; a < M; a++) if (llama[a] > 0 && (!mia || pos[b + a] > 0)) { j = a; u -= llama[a]; if (u < 0) break; }
  return j >= 0 && actua < fuerza * m.genes[i * GEN_N + GEN.atencion] * llama[j] ? j : -1;
}
