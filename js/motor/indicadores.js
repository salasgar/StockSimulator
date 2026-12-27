// Indicadores públicos: se calculan una vez al día, para todos, con los cierres hasta ayer y los resultados ya publicados.
import { IND, IND_N, FUND, FUND_N, HIST_DIAS as H, HIST_TRIM as Q, CTA, K, DIAS_TRIM } from './contratos.js';
import { pot, acotar } from './mates.js';
import { HV, HR, ventana, anotarCierres, inventarHistoria } from './historia.js';

export { ventana };
export const PARAMETROS = [
  { clave: 'atencion.previstos', nombre: 'Valorar con beneficios previstos', ayuda: 'Quien compara el precio con lo que gana la empresa usa el beneficio que se espera, con las noticias ya sabidas. Apagado: solo el de los cuatro últimos trimestres publicados', defecto: true, cambio: 'nada' },
];

/** Se llama con las empresas y los inversores ya creados: inventa la historia y calcula los primeros indicadores. */
export function crearIndicadores(m) {
  inventarHistoria(m);
  m.ricos = { dia: -1, n: 0, filas: 0, pendiente: null, acum: null };
  calcularIndicadores(m);
  cerrarCarterasRicos(m);
  publicarCarterasRicos(m);
}

export function pasoIndicadores(m) {
  anotarCierres(m);
  calcularIndicadores(m);
  const fase = m.dia % DIAS_TRIM;
  if (fase === 31) publicarCarterasRicos(m);       // 45 días naturales después del cierre del trimestre
  if (fase === 0) cerrarCarterasRicos(m);
}

const VENTANAS_R = [[IND.R1, 1], [IND.R5, 5], [IND.R10, 10], [IND.R21, 21], [IND.R63, 63], [IND.R126, 126], [IND.R252, 252],
  [IND.R504, 504], [IND.R756, 756]];

export function calcularIndicadores(m) {
  const { A, M, ind, viva } = m;
  m.tmp.rankings = null; m.tmp.zetas = null;
  let cap = 0;
  for (let j = 0; j < M; j++) if (viva[j]) cap += m.precio[j] * m.emitidas[j];
  for (let a = 0; a < A; a++) {
    if (a < M && !viva[a]) continue;
    dePrecio(m, a, a * IND_N);
    if (a < M) { deResultados(m, a, a * IND_N); ind[a * IND_N + IND.PESO] = ind[a * IND_N + IND.CAP] / cap; }
  }
  deFondos(m, cap);
}

function dePrecio(m, a, b) {
  const { ind, hist: h } = m, c = h.cierre, r = h.r, dias = h.dias[a];
  const u = a * 2 * H + h.k + H, p = c[u];               // u: hueco del último cierre
  for (const [k, n] of VENTANAS_R) ind[b + k] = p / c[u - n] - 1;
  ind[b + IND.R12_1] = c[u - 21] / c[u - 252] - 1;
  let s = 0, max = 0;
  for (let q = 0; q < 252; q++) {
    const v = c[u - q];
    if (v > max) max = v;                                  // los NaN de antes de cotizar no cuentan
    if (q < 200) {
      s += v;
      if (q === 19) ind[b + IND.MM20] = s / 20;
      else if (q === 49) ind[b + IND.MM50] = s / 50;
      else if (q === 199) ind[b + IND.MM200] = s / 200;
    }
  }
  ind[b + IND.CAIDA252] = 1 - p / max;
  ind[b + IND.CAIDA_MAX] = Math.max(0, 1 - p / h.maximo[a]);
  const ur = a * 2 * HR + h.kr + HR, ui = m.M * 2 * HR + h.kr + HR;
  let s1 = 0, s2 = 0, si = 0, sii = 0, sri = 0;
  for (let q = 0; q < HR; q++) {
    const x = r[ur - q], y = r[ui - q];
    s1 += x; s2 += x * x; si += y; sii += y * y; sri += x * y;
    if (q === 20) ind[b + IND.VOL21] = Math.sqrt(Math.max(0, (s2 - s1 * s1 / 21) / 20));
  }
  ind[b + IND.VOL252] = Math.sqrt(Math.max(0, (s2 - s1 * s1 / HR) / (HR - 1)));
  const vi = sii - si * si / HR;
  ind[b + IND.BETA] = vi > 0 ? (sri - s1 * si / HR) / vi : NaN;
  let v = 0;
  for (let q = a * HV; q < (a + 1) * HV; q++) v += h.volumen[q];
  v /= Math.max(1, Math.min(HV, dias));
  ind[b + IND.VOLUMEN63] = v;
  ind[b + IND.VOLREL] = v > 0 ? h.volumen[a * HV + h.kv] / v : NaN;
  ind[b + IND.DIAS_COTIZA] = dias;
}

const sumar = (v, desde, n) => { let s = 0; for (let q = 0; q < n; q++) s += v[desde + q]; return s; };
const cociente = (p, x) => (x > 0 ? p / x : x <= 0 ? Infinity : NaN);

function deResultados(m, j, b) {
  const { ind, fund, hist: h } = m, f = j * FUND_N, t0 = j * Q, p = m.precio[j], n = m.emitidas[j], u = t0 + Q - 4;
  const bpa = sumar(h.bpa, u, 4), dpa = sumar(h.dpa, u, 4);
  ind[b + IND.PUBLICA_HOY] = h.publica[j] === m.dia ? 1 : 0;
  ind[b + IND.CAP] = p * n;
  ind[b + IND.BPA] = bpa;
  ind[b + IND.DPA] = dpa;
  ind[b + IND.PER] = cociente(p, bpa);
  ind[b + IND.DIV] = dpa / p;
  ind[b + IND.BPAE] = fund[f + FUND.BENEF_ESP] / n;
  ind[b + IND.BPAV] = m.p['atencion.previstos'] ? ind[b + IND.BPAE] : bpa;
  ind[b + IND.PERV] = cociente(p, ind[b + IND.BPAV]);
  const vc = fund[f + FUND.VC];
  ind[b + IND.PVC] = cociente(p * n, vc);
  ind[b + IND.ROE] = vc > 0 ? bpa * n / vc : NaN;
  ind[b + IND.DEUDA] = cociente(fund[f + FUND.DEUDA], vc);
  let real = 0;
  for (let q = 0; q < Q; q++) real += h.bpa[t0 + q] / h.ipc[t0 + q];
  real *= 4 / Q;
  ind[b + IND.BPA10] = real * m.macro.ipc;
  ind[b + IND.PER10] = cociente(p, ind[b + IND.BPA10]);
  // crecimiento a 5 años: últimos 4 trimestres frente a los 4 de 20 trimestres antes
  const crece = (hoy, antes) => (hoy > 0 && antes > 0 ? pot(hoy / antes, 0.2) - 1 : NaN);
  const gv = crece(sumar(h.ventas, u, 4), sumar(h.ventas, u - 20, 4)), gb = crece(bpa, sumar(h.bpa, u - 20, 4));
  ind[b + IND.G5] = gb === gb ? (gv === gv ? (gv + gb) / 2 : gb) : gv;
  let s1 = 0, s2 = 0;
  for (let q = t0 + Q - 20; q < t0 + Q; q++) { s1 += h.bpa[q]; s2 += h.bpa[q] * h.bpa[q]; }
  ind[b + IND.VARBPA] = s1 > 0 ? Math.sqrt(Math.max(0, s2 / 20 - s1 * s1 / 400)) / (s1 / 20) : Infinity;
  let q = t0 + Q - 1;
  while (q >= t0 + 4 && h.dpa[q] > 0 && h.dpa[q] >= h.dpa[q - 4] * 0.999) q--;
  ind[b + IND.ANOS_SIN_RECORTE] = Math.floor((t0 + Q - 1 - q) / 4);
}

/** Los fondos llevan los datos de su cartera: el PER del fondo índice es el PER del mercado. */
function deFondos(m, cap) {
  const { M, ind, viva } = m, b1 = M * IND_N, b2 = b1 + IND_N;
  for (const [per, x] of [[IND.PER, IND.BPA], [IND.PERV, IND.BPAV], [IND.PER10, IND.BPA10], [IND.DIV, IND.DPA], [IND.PVC, -1]]) {
    let g = 0, e = 0, n = 0;                               // sumas de (dato / precio): por capitalización y a partes iguales
    for (let j = 0; j < M; j++) {
      if (!viva[j]) continue;
      const b = j * IND_N, y = x < 0 ? 1 / ind[b + IND.PVC] : ind[b + x] / m.precio[j];
      if (y !== y) continue;
      g += y * ind[b + IND.CAP] / cap; e += y; n++;
    }
    e /= n;
    ind[b1 + per] = per === IND.DIV ? g : cociente(1, g);
    ind[b2 + per] = per === IND.DIV ? e : cociente(1, e);
    if (x >= 0) { ind[b1 + x] = g * m.precio[M]; ind[b2 + x] = e * m.precio[M + 1]; }
  }
  for (const b of [b1, b2]) { ind[b + IND.PESO] = 0; ind[b + IND.PUBLICA_HOY] = 0; }
  ind[b1 + IND.CAP] = cap;
  ind[b2 + IND.CAP] = m.precio[M + 1] * m.emitidas[M + 1];
}

/**
 * Empresas cotizadas ordenadas de MAYOR a menor por el indicador k (Int32Array; sin fondos ni empresas sin dato).
 * Para el menor primero, recorrerla desde el final. Se calcula una vez al día y se comparte: no modificarla.
 */
export function ranking(m, k) {
  const t = m.tmp;
  if (!t.rankings) t.rankings = [];
  if (t.rankings[k]) return t.rankings[k];
  const lista = [], { ind } = m;
  for (let j = 0; j < m.M; j++) if (m.viva[j] && ind[j * IND_N + k] === ind[j * IND_N + k]) lista.push(j);
  lista.sort((i, j) => { const x = ind[i * IND_N + k], y = ind[j * IND_N + k]; return x === y ? i - j : y > x ? 1 : -1; });
  return (t.rankings[k] = Int32Array.from(lista));
}

/** Puntuación típica del indicador k entre las cotizadas, recortada a ±3 (Float64Array por activo). Sin dato o infinito = 0. */
export function z(m, k) {
  const t = m.tmp;
  if (!t.zetas) t.zetas = [];
  if (t.zetas[k]) return t.zetas[k];
  const { ind, M } = m, v = new Float64Array(m.A);
  let n = 0, s = 0, s2 = 0;
  for (let j = 0; j < M; j++) {
    const x = ind[j * IND_N + k];
    if (m.viva[j] && Number.isFinite(x)) { n++; s += x; }
  }
  const media = s / n;
  for (let j = 0; j < M; j++) {
    const x = ind[j * IND_N + k];
    if (m.viva[j] && Number.isFinite(x)) s2 += (x - media) * (x - media);
  }
  const dt = Math.sqrt(s2 / n);
  if (dt > 0) for (let j = 0; j < M; j++) {
    const x = ind[j * IND_N + k];
    if (m.viva[j] && Number.isFinite(x)) v[j] = acotar((x - media) / dt, -3, 3);
  }
  return (t.zetas[k] = v);
}

// ---------------------------------------------------------------- carteras de los más ricos (como los formularios 13F)
/** Parte de los más ricos cuyas carteras se publican. */
export const RICOS = 0.05;
/** Al cerrar el trimestre: valor en euros de la cartera de los más ricos, acumulado por puesto (fila r = suma de los r+1 primeros). */
function cerrarCarterasRicos(m) {
  const { A, M, N } = m, lista = [];
  for (let i = 0; i < N; i++) if (m.vivo[i]) lista.push(i);
  lista.sort((i, j) => m.patr[j] - m.patr[i] || m.idInv[i] - m.idInv[j]);
  const filas = Math.max(1, Math.ceil(lista.length * RICOS)), acum = new Float64Array(filas * A);
  const indice = CTA.FONDO_INDICE * A, equi = CTA.FONDO_EQUI * A;
  for (let r = 0; r < filas && r < lista.length; r++) {
    const b = (K + lista[r]) * A;
    // las participaciones de un fondo cuentan como las acciones que hay dentro
    const p1 = m.emitidas[M] ? m.pos[b + M] / m.emitidas[M] : 0, p2 = m.emitidas[M + 1] ? m.pos[b + M + 1] / m.emitidas[M + 1] : 0;
    for (let j = 0; j < M; j++) {
      const n = m.pos[b + j] + p1 * m.pos[indice + j] + p2 * m.pos[equi + j];
      acum[r * A + j] = (r ? acum[(r - 1) * A + j] : 0) + n * m.precio[j] / 100;
    }
  }
  m.ricos.pendiente = acum;
  m.ricos.filasPendientes = filas;
}
function publicarCarterasRicos(m) {
  if (!m.ricos.pendiente) return;
  m.ricos.acum = m.ricos.pendiente; m.ricos.filas = m.ricos.filasPendientes; m.ricos.dia = m.dia;
}
/**
 * Pesos (suman 1; todo 0 si nadie tiene acciones) de la cartera conjunta del `cabeza` más rico (0,01-0,05) según lo último
 * publicado. Vista compartida de longitud A: se machaca en la siguiente llamada.
 */
export function carterasRicos(m, cabeza = RICOS) {
  const { A, M, ricos } = m, w = m.tmp.pesosRicos || (m.tmp.pesosRicos = new Float64Array(A));
  const r = Math.min(ricos.filas, Math.max(1, Math.round(ricos.filas * cabeza / RICOS))) - 1;
  let s = 0;
  for (let j = 0; j < M; j++) { w[j] = m.viva[j] ? ricos.acum[r * A + j] : 0; s += w[j]; }
  for (let j = 0; j < M; j++) w[j] = s > 0 ? w[j] / s : 0;
  return w;
}
