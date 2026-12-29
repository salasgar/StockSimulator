// Memoria pública del mercado: cierres (1300 sesiones), volúmenes (63) y resultados trimestrales por acción (40).
// m.hist lo escriben SOLO las funciones de este fichero; los demás módulos las importan desde mundo.js.
import { HIST_DIAS as H, HIST_TRIM as Q, FUND, FUND_N, FLUJO, IND_N } from './contratos.js';
import { azar } from './azar.js';
import { exp, ln } from './mates.js';

/** Sesiones de volumen que se guardan. */
export const HV = 63;
/** Rentabilidades logarítmicas diarias que se guardan (para volatilidad y beta). */
export const HR = 252;

/**
 * cierre: cada activo ocupa 2H huecos y cada dato se escribe dos veces (k y k+H), así las últimas h sesiones son siempre un
 * trozo seguido. k: hueco del último cierre. bpa, ventas, dpa (por acción) e ipc: Q trimestres del más viejo al más nuevo.
 */
export function crearHistoria(m) {
  const { A, M } = m, nan = (n) => new Float64Array(n).fill(NaN);
  m.hist = { k: H - 1, cierre: new Float32Array(A * 2 * H).fill(NaN), maximo: new Float64Array(A), dias: new Int32Array(A),
    kv: HV - 1, volumen: new Float32Array(A * HV), kr: HR - 1, r: new Float32Array(A * 2 * HR).fill(NaN),
    bpa: nan(M * Q), ventas: nan(M * Q), dpa: nan(M * Q), ipc: nan(M * Q), publica: new Int32Array(M).fill(-1) };
}

/** Las últimas h sesiones (≤ 1300) del activo a, de la más vieja a ayer. Vista de solo lectura; NaN antes de cotizar. */
export function ventana(m, a, h) {
  const fin = a * 2 * H + m.hist.k + H + 1;
  return m.hist.cierre.subarray(fin - (h > H ? H : h), fin);
}

/** Las últimas h (≤ 252) rentabilidades logarítmicas diarias, de la más vieja a la de ayer. */
export function rentabilidades(m, a, h) {
  const fin = a * 2 * HR + m.hist.kr + HR + 1;
  return m.hist.r.subarray(fin - (h > HR ? HR : h), fin);
}

/** Guarda en el histórico el cierre y el volumen de ayer (lo llama pasoIndicadores al empezar el día). */
export function anotarCierres(m) {
  const h = m.hist, { A, M } = m;
  const ayer = h.k;
  h.k = (h.k + 1) % H; h.kv = (h.kv + 1) % HV; h.kr = (h.kr + 1) % HR;
  for (let a = 0; a < A; a++) {
    const cotiza = a >= M || m.viva[a], b = a * 2 * H + h.k, p = cotiza ? m.precio[a] : NaN;
    const r = cotiza ? ln(p / h.cierre[a * 2 * H + ayer]) : NaN, br = a * 2 * HR + h.kr;
    h.cierre[b] = p; h.cierre[b + H] = p;
    h.r[br] = r; h.r[br + HR] = r;
    h.volumen[a * HV + h.kv] = cotiza ? m.mercado.volumen[a] : 0;
    if (!cotiza) continue;
    if (h.dias[a] < H) h.dias[a]++;
    if (p > h.maximo[a]) h.maximo[a] = p;
  }
}

/** Publica un trimestre de la empresa j: importes TOTALES en céntimos. Los guarda por acción (con las acciones de hoy) y en FUND. */
export function anotarResultados(m, j, beneficio, ventas, dividendo) {
  const h = m.hist, b = j * Q, n = m.emitidas[j], f = j * FUND_N;
  for (const c of [h.bpa, h.ventas, h.dpa, h.ipc]) c.copyWithin(b, b + 1, b + Q);
  h.bpa[b + Q - 1] = beneficio / n; h.ventas[b + Q - 1] = ventas / n; h.dpa[b + Q - 1] = dividendo / n;
  h.ipc[b + Q - 1] = m.macro.ipc;
  h.publica[j] = m.dia;
  m.fund[f + FUND.BENEF_TRIM] = beneficio; m.fund[f + FUND.VENTAS_TRIM] = ventas; m.fund[f + FUND.DIVID_TRIM] = dividendo;
}

/**
 * Empresa nueva en la casilla j (al crear el mundo y en cada OPV): borra lo que hubiera e inventa 10 años de resultados
 * que acaban en los actuales (FUND.BENEF_TRIM, VENTAS_TRIM, DIVID_TRIM). Con `cierres`, inventa también 1300 sesiones.
 * Necesita precio, emitidas y fund ya puestos.
 */
export function iniciarHistoria(m, j, cierres = false, comun = null) {
  const h = m.hist, r = azar(m, FLUJO.HISTORIA), f = j * FUND_N, n = m.emitidas[j], b = j * Q;
  const E = m.fund[f + FUND.BENEF_TRIM] / n, V = m.fund[f + FUND.VENTAS_TRIM] / n, D = m.fund[f + FUND.DIVID_TRIM] / n;
  const g = 0.01 + 0.012 * r.normal();          // crecimiento trimestral
  let desvio = 0;
  for (let q = Q - 1; q >= 0; q--) {
    const escala = exp(-g * (Q - 1 - q));
    h.bpa[b + q] = E * escala * (1 + desvio);
    h.ventas[b + q] = V * escala * (1 + 0.2 * desvio);
    h.dpa[b + q] = D * escala;
    h.ipc[b + q] = m.macro.ipc * exp(-0.005 * (Q - 1 - q));
    desvio = 0.7 * desvio + 0.08 * r.normal();
  }
  h.publica[j] = -1;
  borrarCierres(m, j);
  if (cierres) inventarCierres(m, j, comun);
}
function borrarCierres(m, a) {
  const h = m.hist;
  h.cierre.fill(NaN, a * 2 * H, (a + 1) * 2 * H);
  h.volumen.fill(0, a * HV, (a + 1) * HV);
  h.r.fill(NaN, a * 2 * HR, (a + 1) * 2 * HR);
  h.dias[a] = 0; h.maximo[a] = 0;
  m.ind.fill(NaN, a * IND_N, (a + 1) * IND_N);
}
/** Camino hacia atrás desde el precio de hoy (que se anotará al empezar el primer día). comun: rentabilidad del mercado. */
function inventarCierres(m, j, comun) {
  const h = m.hist, r = azar(m, FLUJO.HISTORIA), beta = 0.5 + 0.5 * m.beta[j];
  let x = 0;
  for (let k = H - 1; k >= 0; k--) {
    x -= 0.0002 + beta * comun[k] + 0.012 * r.normal();
    const p = Math.max(1, Math.round(m.precio[j] * exp(x)));
    ponerCierre(h, j, k, p);
  }
  h.volumen.fill(Math.round(0.003 * m.emitidas[j]), j * HV, (j + 1) * HV);
}
function ponerCierre(h, a, k, p) {
  h.cierre[a * 2 * H + k] = p; h.cierre[a * 2 * H + k + H] = p;
  h.dias[a] = H;
  if (p > h.maximo[a]) h.maximo[a] = p;
}

/** Metal nuevo en el activo a (al crear el mundo, antes de inventarHistoria): 1300 sesiones hacia atrás desde su precio, con su propio azar r y su agitación diaria s. Sin volumen. */
export function inventarCierresMetal(m, a, r, s) {
  const h = m.hist;
  let x = 0;
  for (let k = H - 1; k >= 0; k--) {
    x -= s * r.normal();
    ponerCierre(h, a, k, Math.max(1, Math.round(m.precio[a] * exp(x))));
  }
}

/** Historia de todas las empresas vivas y de los dos fondos. Al crear el mundo, con hist.k en el último hueco. */
export function inventarHistoria(m) {
  const { M, precio, emitidas, viva } = m, h = m.hist, r = azar(m, FLUJO.HISTORIA), comun = new Float64Array(H);
  for (let k = 0; k < H; k++) comun[k] = 0.008 * r.normal();
  for (let j = 0; j < M; j++) if (viva[j]) iniciarHistoria(m, j, true, comun);
  let cap = 0, vivas = 0;
  for (let j = 0; j < M; j++) if (viva[j]) { cap += precio[j] * emitidas[j]; vivas++; }
  for (let k = 0; k < H; k++) {
    let global = 0, equi = 0;
    for (let j = 0; j < M; j++) {
      if (!viva[j]) continue;
      const c = h.cierre[j * 2 * H + k];
      global += c * emitidas[j] / cap; equi += c / precio[j] / vivas;
    }
    ponerCierre(h, M, k, Math.max(1, Math.round(precio[M] * global)));
    ponerCierre(h, M + 1, k, Math.max(1, Math.round(precio[M + 1] * equi)));
  }
  for (let a = 0; a < m.A; a++) {
    if (a < M && !viva[a]) continue;
    for (let q = 0; q < HR; q++) {
      const c = a * 2 * H + H - HR + q, r = ln(h.cierre[c] / h.cierre[c - 1]);
      h.r[a * 2 * HR + q] = r; h.r[a * 2 * HR + q + HR] = r;
    }
  }
}

/**
 * Split: cada acción pasa a ser `factor` (0,1 en un contrasplit de 10 a 1). Ajusta precio, histórico, resultados por acción,
 * precio de compra y máximos. NO toca pos ni emitidas: eso, y pagar los picos, lo hace quien llama (sucesos.js).
 */
export function ajustarPorSplit(m, j, factor) {
  const h = m.hist, { N, A } = m, por = (v, desde, hasta, x) => { for (let q = desde; q < hasta; q++) v[q] *= x; };
  m.precio[j] = Math.max(1, Math.round(m.precio[j] / factor));
  m.mercado.previo[j] /= factor;
  m.mercado.volumen[j] = Math.round(m.mercado.volumen[j] * factor);
  por(h.cierre, j * 2 * H, (j + 1) * 2 * H, 1 / factor);
  por(h.volumen, j * HV, (j + 1) * HV, factor);
  h.maximo[j] /= factor;
  for (const c of [h.bpa, h.ventas, h.dpa]) por(c, j * Q, (j + 1) * Q, 1 / factor);
  for (let i = 0; i < N; i++) { m.coste[i * A + j] /= factor; m.maxCompra[i * A + j] /= factor; }
}

/** Indicador k del activo a. */
export function indicador(m, a, k) { return m.ind[a * IND_N + k]; }
