// Quién decide hoy: a quien le toca revisión, a quien su estrategia lo pide con vigilar() y a quien algo le llama la atención.
import { USO, GEN, GEN_N, IND, IND_N, FUND, FUND_N, K } from '../contratos.js';
import { azarInversor } from '../azar.js';
import { ln } from '../mates.js';
import { estrategiaDe } from '../mundo.js';
import { prepararEstrategias, cargarYo, crearSalida, limpiarSalida } from '../contexto.js';
import { prepararExposicion, ajustarExposicion } from './exposicion.js';
import { crearEjecucion, abrirEjecucion, pesosAEncargos, enviarEncargos } from './ejecucion.js';

export const PARAMETROS = [
  { clave: 'atencion.fuerza', nombre: 'Fuerza de la atención', ayuda: 'Cuánto hacen reaccionar las noticias y los saltos de precio a quien no le tocaba decidir (0 = nadie reacciona)', defecto: 1, min: 0, max: 5, cambio: 'nada' },
  { clave: 'atencion.propias', nombre: 'Mirar lo propio', ayuda: 'Parte de las veces que uno se fija en una empresa de las que tiene y no en una cualquiera', defecto: 0.5, min: 0, max: 1, cambio: 'nada', avanzado: true },
];
// Lo que llama la atención una empresa, de 0 a 1: publicar resultados; una noticia o un salto del tamaño de costumbre, un décimo.
const PUBLICAR = 1, COSTUMBRE = 0.1;

/** Primera revisión al azar dentro del periodo de cada uno, para que no actúen todos el mismo día. */
export function crearDecisiones(m) {
  for (let i = 0; i < m.N; i++) if (m.vivo[i]) m.proxima[i] = m.dia + azarInversor(m, m.idInv[i], USO.ATENCION).entero(m.genes[i * GEN_N + GEN.periodo]);
  m.mercado.esperado = new Float64Array(m.M);        // beneficio esperado de ayer, para saber si hay noticia hoy
  m.mercado.idEsperado = new Int32Array(m.M).fill(-1);
  crearEjecucion(m);
  llamativas(m);
}

export function pasoDecisiones(m) {
  const ctx = prepararEstrategias(m), salida = m.tmp.salida || (m.tmp.salida = crearSalida(m.A)), { forzado } = abrirEjecucion(m);
  const llama = llamativas(m), fuerza = m.p['atencion.fuerza'], sinFomo = m.p['contrafactual.pararFomo'] === true;
  prepararExposicion(m);
  for (let i = 0; i < m.N; i++) {
    if (!m.vivo[i] || m.embargado[i] || forzado[i]) continue;
    const est = estrategiaDe(m, m.estr[i]);
    if (sinFomo && est.id === 'fomo') continue;
    const toca = m.proxima[i] <= m.dia;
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
    if (est.matizable) ajustarExposicion(m, i, yo, salida);
    pesosAEncargos(m, i, yo, salida, solo);
  }
  enviarEncargos(m);
}

/** Cuánto llama hoy la atención cada empresa: resultados y noticias de hoy, y el movimiento de ayer. */
function llamativas(m) {
  const { ind, fund, mercado: k } = m, v = m.tmp.llama || (m.tmp.llama = new Float64Array(m.M)), s0 = m.p['creador.sigma0'];
  for (let j = 0; j < m.M; j++) {
    v[j] = 0;
    if (!m.viva[j]) continue;
    const b = j * IND_N, E = fund[j * FUND_N + FUND.BENEF_ESP], antes = k.idEsperado[j] === m.idEmp[j] ? k.esperado[j] : E, r = ind[b + IND.R1];
    const noticia = E > 0 && antes > 0 ? Math.abs(ln(E / antes)) : 0;
    v[j] = Math.min(1, (ind[b + IND.PUBLICA_HOY] ? PUBLICAR : 0) + COSTUMBRE * (noticia + (r === r ? Math.abs(r) : 0)) / s0);
    k.esperado[j] = E; k.idEsperado[j] = m.idEmp[j];
  }
  return v;
}

/** El inversor i mira UNA empresa al azar, suya o cualquiera. Devuelve cuál, si le hace actuar, o −1. Siempre gasta dos sorteos. */
function seFija(m, i, llama, fuerza) {
  const r = azarInversor(m, m.idInv[i], USO.ATENCION), { M, A, pos } = m, b = (K + i) * A, propias = m.p['atencion.propias'];
  let u = r.uniforme(), j = -1;
  const actua = r.uniforme(), mia = u < propias;
  u = mia ? u / propias : (u - propias) / (1 - propias);
  let n = 0;
  for (let a = 0; a < M; a++) if (mia ? pos[b + a] > 0 : m.viva[a]) n++;
  if (n === 0) return -1;
  let k = Math.floor(u * n);
  for (let a = 0; a < M; a++) if ((mia ? pos[b + a] > 0 : m.viva[a]) && k-- === 0) { j = a; break; }
  return j >= 0 && actua < fuerza * m.genes[i * GEN_N + GEN.atencion] * llama[j] ? j : -1;
}
