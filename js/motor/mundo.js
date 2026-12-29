// El estado del mundo: qué arrays hay, altas y bajas de casillas y reparto inicial.
// Todo lo que cuelga de m se guarda, salvo m.tmp (cachés que se rehacen solas) y m.libro (órdenes del día).
import { K, F, CTA, CONCEPTO, CONCEPTO_N, FUND_N, IND_N, GEN_N, MEM_N, GEN, GENES_COMUNES, VERSION_MODELO, METALES } from './contratos.js';
import { crearAzar } from './azar.js';
import { crearLibro, mover, cuentaInversor } from './libro.js';
import { repartirPlantel } from './plantel.js';
import { crearHistoria } from './historia.js';
import { crearDerivados, nInversores } from './derivadosComun.js';

export { ventana, anotarResultados, iniciarHistoria, ajustarPorSplit } from './historia.js';
export { estrategiaDe, genesDe, sembrarGenes, valorGen, unidadGen } from './plantel.js';
export { P, Q, VIDA_PEDIDO, INDICE, RECHAZO, FASE, nInversores, mesa, camara, mercadoAbierto, mediaHorquilla, tasa, posicionDe, cambiarPosicion, garantiaDe, medirCliente,
  cobraCliente, pagaCliente, cobrarDeuda, deshacerCliente, cerrarCliente, partirContratos, recogerPedidos, apartar, limpiarPedidos } from './derivadosComun.js';
export { apalancamientoDe, describirRasgo, riesgoTotal, sembrarDeuda, todosSeEndeudan } from './apalancamiento.js';

export const PARAMETROS = [
  { clave: 'mundo.inversores', nombre: 'Inversores', ayuda: 'Población de partida y de referencia. Cada inversor representa a un grupo', defecto: 1000, min: 10, max: 4000, entero: true, cambio: 'reiniciar' },
  { clave: 'mundo.casillas', nombre: 'Casillas de inversor', ayuda: 'Tope de inversores vivos a la vez', defecto: 3000, min: 10, max: 4096, entero: true, cambio: 'reiniciar', avanzado: true },
  { clave: 'mundo.empresas', nombre: 'Empresas', ayuda: 'Empresas cotizadas al empezar', defecto: 40, min: 8, max: 64, entero: true, cambio: 'reiniciar' },
  { clave: 'mundo.casillasEmpresas', nombre: 'Casillas de empresa', ayuda: 'Tope de empresas cotizadas a la vez', defecto: 60, min: 8, max: 64, entero: true, cambio: 'reiniciar', avanzado: true },
  { clave: 'mundo.patrimonioInicial', nombre: 'Patrimonio inicial', ayuda: 'El mismo para todos', defecto: 1e6, min: 1e4, max: 1e7, unidad: '€', escala: 'log', cambio: 'reiniciar', avanzado: true },
  { clave: 'mundo.pesoBolsa', nombre: 'Parte en bolsa al empezar', ayuda: 'Porción idéntica del mercado con la que nacen todos; el resto, en efectivo', defecto: 0.65, min: 0.1, max: 0.95, cambio: 'reiniciar', avanzado: true },
  { clave: 'mundo.composicion', nombre: 'Composición inicial', ayuda: 'Peso de cada estrategia: { id: peso }. Vacía = todas a partes iguales', tipo: 'composicion', defecto: null, cambio: 'reiniciar' },
];

/** Estado vacío: todos los arrays creados, sin empresas, inversores ni dinero. p: parámetros completos (resolverParametros). */
export function crearEstado(p, semilla) {
  const N = Math.max(p['mundo.casillas'], p['mundo.inversores']) + (p['derivados.activo'] === true ? 2 : 0);   // las dos de más, para la mesa y la cámara
  const M = Math.max(p['mundo.casillasEmpresas'], p['mundo.empresas']);
  const metales = metalesEncendidos(p), A = M + F + metales.length, T = K + N;
  const m = {
    version: VERSION_MODELO, semilla: semilla >>> 0, sorteo: 0, dia: 0, N, M, A, p, cambios: [],
    azar: crearAzar(semilla >>> 0, 0),
    dineroTotal: 0,                                  // lo que suman todos los saldos, siempre
    saldo: new Float64Array(T + M),
    pos: new Int32Array(T * A),
    emitidas: new Float64Array(A),
    // inversores
    coste: new Float32Array(N * A), maxCompra: new Float32Array(N * A),
    vivo: new Uint8Array(N), estr: new Uint8Array(N),
    genes: new Float32Array(N * GEN_N), memoria: new Float32Array(N * MEM_N),
    idInv: new Int32Array(N).fill(-1), padre: new Int32Array(N).fill(-1), linaje: new Int32Array(N).fill(-1), nace: new Int32Array(N),
    proxima: new Int32Array(N), diasRojo: new Int32Array(N), embargado: new Uint8Array(N), cierresAltos: new Uint8Array(N),
    lineaMargen: new Float64Array(N), entus: new Float32Array(N), habito: new Float32Array(N), patr: new Float64Array(N),
    siguienteId: 0, vivos: 0,
    // empresas y fondos
    precio: new Float64Array(A), viva: new Uint8Array(M), sector: new Uint8Array(M), beta: new Float32Array(M),
    idEmp: new Int32Array(M).fill(-1), naceEmp: new Int32Array(M), siguienteEmp: 0, banco: -1,
    nombre: new Array(A).fill(''), simbolo: new Array(A).fill(''),
    fund: new Float64Array(M * FUND_N), ind: new Float64Array(A * IND_N).fill(NaN),
    // economía: tipos anuales en tanto por uno; L y Wmedio, en céntimos por inversor
    macro: { y: 0, pi: 0.02, ipc: 1, pib: 1, i: 0.03, iL: 0.042, iNeutral: 0.03, iDeposito: 0.02, L: 0, Wmedio: 0,
      ultimoMov: 0, diaUltimoMov: -1, diaUltimaSubida: -1, diaUltimaBajada: -1 },
    // flujos de dinero y sucesos de HOY (se vacían al empezar cada día)
    flujo: new Float64Array(CONCEPTO_N), flujoEstr: null, sucesos: [],
    plantel: [], hist: null,
    econ: {}, banca: {}, creador: {}, mercado: {}, fondos: {}, moda: {}, evol: {},
  };
  metales.forEach((c, g) => { m.nombre[M + F + g] = METALES[c].nombre; m.simbolo[M + F + g] = METALES[c].simbolo; });
  const reparto = repartirPlantel(p['mundo.composicion'], p['mundo.inversores']);
  m.plantel = reparto.etiquetas;
  m.evol.siembra = reparto.cuantos;
  m.flujoEstr = new Float64Array(m.plantel.length * CONCEPTO_N);
  // volumen y precio previo los usa el histórico; el resto de m.mercado lo pone cada módulo del mercado
  m.mercado.volumen = new Float64Array(A);
  m.mercado.previo = new Float64Array(A);
  crearHistoria(m);
  crearDerivados(m);
  prepararVolatil(m);
  return m;
}

/** Metales encendidos (`cual` de METALES, en orden). Sin metales.activo, ninguno: entonces A = M + F, como siempre. */
export function metalesEncendidos(p) { return p['metales.activo'] === true ? METALES.map((x, c) => c).filter((c) => p[METALES[c].interruptor] === true) : []; }
/** ¿Es a uno de los dos fondos? ¿Es un metal? Sin metales, esFondo(m, a) es lo mismo que a >= m.M. */
export const esFondo = (m, a) => a >= m.M && a < m.M + F;
export const esMetal = (m, a) => a >= m.M + F;

/**
 * Tras decidir: quien tiene metal con una estrategia que no lo usa (sin `metales: true`) lo vende, y con `metales.sinTendencia` la que persigue a los
 * metales deja esa parte en efectivo. Las 25 de siempre no miran el metal: sin esto, un hijo que cambia de estrategia lo guardaría para siempre.
 */
export function soltarMetal(m, est, yo, salida) {
  const mt = m.metal, ajena = est.metales !== true, quieta = !ajena && est.id === 'metales-tendencia' && m.p['metales.sinTendencia'] === true;
  if (!ajena && !quieta) return;
  for (let g = 0; g < mt.G; g++) if (quieta || yo.acciones[mt.a[g]] > 0) salida.peso[mt.a[g]] = 0;
}

/** Campos que no se guardan. */
export const VOLATIL = ['tmp', 'libro'];
export function prepararVolatil(m) {
  m.tmp = {};
  m.libro = crearLibro(m);
  return m;
}

/** Dinero que entra desde la economía real (que puede quedar en negativo): la suma no cambia. */
export function dotar(m, cuenta, centimos, concepto = CONCEPTO.INICIAL) { mover(m, CTA.REAL, cuenta, Math.round(centimos), concepto); }

// ---------------------------------------------------------------- casillas
/** Ocupa la primera casilla libre: id nuevo, todo lo demás a cero. Devuelve la casilla, o −1 si no quedan. */
export function altaInversor(m, estr, padre = -1) {
  const n = nInversores(m);
  let i = 0;
  while (i < n && m.vivo[i]) i++;
  if (i === n) return -1;
  limpiarInversor(m, i);
  m.vivo[i] = 1; m.vivos++;
  m.estr[i] = estr;
  m.idInv[i] = m.siguienteId++;
  m.padre[i] = padre < 0 ? -1 : m.idInv[padre];
  m.linaje[i] = padre < 0 ? m.idInv[i] : m.linaje[padre];
  m.nace[i] = m.dia;
  m.proxima[i] = m.dia;
  return i;
}
/** Vacía la casilla. Antes hay que haberle dejado el saldo y las posiciones a cero (si no, error). */
export function bajaInversor(m, i) {
  const t = cuentaInversor(i);
  if (m.saldo[t] !== 0) throw new Error(`baja del inversor ${m.idInv[i]} con saldo ${m.saldo[t]}`);
  for (let a = 0; a < m.A; a++) if (m.pos[t * m.A + a] !== 0) throw new Error(`baja del inversor ${m.idInv[i]} con acciones`);
  if (m.deriv && (m.deriv.cuantos[i] !== 0 || m.deriv.debe[i] !== 0)) throw new Error(`baja del inversor ${m.idInv[i]} con contratos o con deudas en la cámara`);
  limpiarInversor(m, i);
  m.vivo[i] = 0; m.vivos--;
}
function limpiarInversor(m, i) {
  const { A } = m;
  m.coste.fill(0, i * A, (i + 1) * A); m.maxCompra.fill(0, i * A, (i + 1) * A);
  m.genes.fill(0, i * GEN_N, (i + 1) * GEN_N); m.memoria.fill(0, i * MEM_N, (i + 1) * MEM_N);
  for (const c of ['estr', 'nace', 'proxima', 'diasRojo', 'embargado', 'cierresAltos', 'lineaMargen', 'entus', 'habito', 'patr']) m[c][i] = 0;
  for (const c of ['idInv', 'padre', 'linaje']) m[c][i] = -1;
}

/** Ocupa la primera casilla de empresa libre. Quien llama pone precio, emitidas, pos, fund… y llama a iniciarHistoria. −1 si no quedan. */
export function altaEmpresa(m, sector, nombre, simbolo) {
  let j = 0;
  while (j < m.M && m.viva[j]) j++;
  if (j === m.M) return -1;
  m.fund.fill(0, j * FUND_N, (j + 1) * FUND_N);
  m.viva[j] = 1; m.sector[j] = sector; m.nombre[j] = nombre; m.simbolo[j] = simbolo;
  m.idEmp[j] = m.siguienteEmp++; m.naceEmp[j] = m.dia;
  m.mercado.volumen[j] = 0;
  return j;
}
/** Quiebra: las acciones valen 0 y desaparecen. Antes hay que haber dejado a cero su saldo (si no, error). */
export function bajaEmpresa(m, j) {
  const { A, N } = m;
  if (j === m.banco) throw new Error('el banco cotizado no puede desaparecer');
  if (m.saldo[K + N + j] !== 0) throw new Error(`baja de la empresa ${m.simbolo[j]} con saldo ${m.saldo[K + N + j]}`);
  for (let t = 0; t < K + N; t++) m.pos[t * A + j] = 0;
  for (let i = 0; i < N; i++) { m.coste[i * A + j] = 0; m.maxCompra[i * A + j] = 0; }
  m.emitidas[j] = 0; m.viva[j] = 0; m.precio[j] = 0; m.mercado.volumen[j] = 0; m.mercado.previo[j] = 0;
  m.fund.fill(0, j * FUND_N, (j + 1) * FUND_N);
  m.ind.fill(NaN, j * IND_N, (j + 1) * IND_N);
  for (const v of [m.ricos.acum, m.ricos.pendiente]) if (v) for (let q = j; q < v.length; q += A) v[q] = 0;
}

// ---------------------------------------------------------------- ayudas de lectura
/** Patrimonio neto del inversor i a los precios de m.precio, en céntimos. Con derivados, también lo que valen sus opciones menos lo que deba a la cámara. */
export function patrimonio(m, i) {
  const { A, pos, precio } = m, b = (K + i) * A;
  let s = m.saldo[K + i];
  if (m.deriv) s += m.deriv.valor[i] - m.deriv.debe[i];
  for (let a = 0; a < A; a++) if (pos[b + a]) s += pos[b + a] * precio[a];
  return s;
}
export function gen(m, i, k) { return m.genes[i * GEN_N + k]; }
/** Valor de un gen común por su clave: genComun(m, i, 'colchon'). */
export function genComun(m, i, clave) { return m.genes[i * GEN_N + GEN[clave]]; }
export { GENES_COMUNES };

/**
 * Reparto inicial: lo que no tengan ya las instituciones, a partes iguales entre los inversores vivos (los picos, al creador),
 * y a cada uno el efectivo que le falta hasta el patrimonio inicial. Lo llama crearMundo después de los crear…(m).
 */
export function repartoInicial(m) {
  const { M, N, A, pos, emitidas, viva } = m, vivos = m.vivos;
  const inicial = Math.round(m.p['mundo.patrimonioInicial'] * 100);
  for (let j = 0; j < M; j++) {
    if (!viva[j]) continue;
    let libres = emitidas[j];
    for (let t = 0; t < K; t++) libres -= pos[t * A + j];
    const cada = Math.floor(libres / vivos);
    pos[CTA.CREADOR * A + j] += libres - cada * vivos;
    for (let i = 0; i < N; i++) {
      if (!m.vivo[i]) continue;
      pos[(K + i) * A + j] = cada;
      m.coste[i * A + j] = cada ? m.precio[j] : 0;
      m.maxCompra[i * A + j] = m.coste[i * A + j];
    }
  }
  for (let i = 0; i < N; i++) {
    if (!m.vivo[i]) continue;
    dotar(m, K + i, inicial - patrimonio(m, i));
    m.patr[i] = inicial;
  }
  m.macro.L = inicial; m.macro.Wmedio = inicial;
}
