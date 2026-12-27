// Las empresas: noticias diarias, resultados cada trimestre, dividendo, inversión, deuda y recompras (doc. 1, 2.2 y 2.3).
// El dinero es de verdad: los beneficios entran de la economía real, y lo que se invierte, se paga o se debe sale o entra allí.
import { SECTORES, SECTOR, FUND, FUND_N, FLUJO, CONCEPTO, CTA, DIAS_TRIM, SUCESO } from '../contratos.js';
import { azar } from '../azar.js';
import { mover, repartirPorAcciones, cuentaEmpresa, anotarSuceso } from '../libro.js';
import { altaEmpresa, anotarResultados, dotar } from '../mundo.js';
import { NOMBRES } from './nombres.js';
import { preparar, valorar } from './valor.js';
import { PARA, azarEmpresa, tipoEmpresas, competencia, sumarCapital, inversion, cuesta, beneficioAnual, ponerEsperado, alDia, esEnergia,
  PALANCA, VUELTA, VUELTA_R0, CUMPLE, CICLO, CAJA_NORMAL, CAJA_ALTA, CAJA_MINIMA, ROE_BANCO, exp, ln, acotar } from './comun.js';

export const PARAMETROS = [
  { clave: 'empresas.noticias', nombre: 'Noticias', ayuda: 'Cada día llegan noticias de cada empresa, de su sector y de toda la economía que cambian el beneficio que se espera', defecto: true, cambio: 'nada' },
  { clave: 'empresas.noticiaComun', nombre: 'Tamaño de las noticias de la economía', ayuda: 'Lo que cambia en un día normal, por una noticia general, el beneficio que se espera de todas las empresas', defecto: 0.0065, min: 0, max: 0.02, cambio: 'nada', avanzado: true },
  { clave: 'empresas.noticiaPropia', nombre: 'Tamaño de las noticias de una empresa', ayuda: 'Lo que cambia en un día normal, por una noticia suya, el beneficio que se espera de ella', defecto: 0.008, min: 0, max: 0.03, cambio: 'nada', avanzado: true },
  { clave: 'empresas.sorpresas', nombre: 'Sorpresas en los resultados', ayuda: 'Al publicar, lo que se aparta de lo previsto cambia también lo que se espera después', defecto: true, cambio: 'nada' },
  { clave: 'empresas.sorpresa', nombre: 'Tamaño de esas sorpresas', ayuda: 'Lo que cambia en un trimestre normal, por la sorpresa al publicar, el beneficio que se espera de una empresa', defecto: 0.02, min: 0, max: 0.2, cambio: 'nada', avanzado: true },
  { clave: 'empresas.recompras', nombre: 'Recompras de acciones', ayuda: 'La empresa a la que le sobra caja compra sus propias acciones y las amortiza. Apagado: reparte lo que le sobra como dividendo', defecto: true, cambio: 'nada' },
  { clave: 'empresas.ruido', nombre: 'Suerte en el negocio', ayuda: 'Cuánto cambia por azar la rentabilidad de una empresa en un trimestre', defecto: 0.006, min: 0, max: 0.05, unidad: 'puntos', cambio: 'nada', avanzado: true },
  { clave: 'empresas.giros', nombre: 'Giros de fortuna', ayuda: 'Probabilidad al año de que una empresa se quede anticuada o dé con un gran producto (mitad y mitad)', defecto: 0.05, min: 0, max: 0.3, cambio: 'nada', avanzado: true },
  { clave: 'empresas.competencia', nombre: 'Competencia', ayuda: 'Cuánto baja la rentabilidad de un sector cuando crece más que la economía', defecto: 0.5, min: 0, max: 1, cambio: 'nada', avanzado: true },
  { clave: 'empresas.impuesto', nombre: 'Impuesto de sociedades', ayuda: 'Parte del beneficio', defecto: 0.25, min: 0, max: 0.6, cambio: 'nada', avanzado: true },
  { clave: 'empresas.margenDeuda', nombre: 'Margen de la deuda', ayuda: 'Lo que pagan las empresas por encima del tipo largo', defecto: 0.015, min: 0, max: 0.06, unidad: 'puntos', cambio: 'nada', avanzado: true },
];
const PER_INICIAL = 16, PESO_BANCO = 0.04, PARTE_VOLUMEN = 0.25;
const VENTAS = 7.5;               // ventas entre capital, en veces la rentabilidad del sector: un margen neto de alrededor del 10 %

/** Crea las empresas: precio, emitidas y fund completos; m.banco = la primera de Finanzas. No reparte las acciones. */
export function crearEmpresas(m) {
  const { econ, fund } = m, S = SECTORES.length, v = () => new Float64Array(m.M);
  Object.assign(econ, {
    trimestres: new Float64Array(4 * m.M),      // beneficio de los cuatro últimos trimestres, total, del más viejo al más nuevo
    kSector: new Float64Array(S), kSector0: new Float64Array(S),
    qMedio: v(), diaAmpliacion: new Int32Array(m.M).fill(-1e6), diaOpv: new Int32Array(m.M).fill(-1e6),
    usados: new Uint8Array(S * NOMBRES[0].length),
    quiebras: 0, salidas: 0, perMedio: PER_INICIAL, // cuántas van; PER esperado medio de los últimos 5 años
  });
  const n = m.p['mundo.empresas'], r = azar(m, FLUJO.EMPRESAS);
  // el creador y los fondos se quedan un 3 %: el resto da a cada inversor su porción inicial
  const total = m.p['mundo.patrimonioInicial'] * 100 * m.p['mundo.pesoBolsa'] * m.p['mundo.inversores'] / 0.97;
  const lista = [], bruto = [], precio = [];
  let suma = 0;
  for (let k = 0; k < n; k++) {
    const s = k % S, j = bautizar(m, s, k < S ? 0 : Math.floor(k / S)), f = j * FUND_N, sec = SECTORES[s], tam = exp(0.8 * r.normal()), z = r.normal();
    precio.push(Math.round(100 * exp(ln(10) + r.uniforme() * ln(6))));
    if (m.banco < 0 && s === SECTOR.FINANZAS) m.banco = j;
    m.beta[j] = sec.beta;
    fund[f + FUND.R0] = sec.r0; fund[f + FUND.REPARTO] = sec.reparto; fund[f + FUND.ROIC] = sec.r0 + 0.012 * z;
    fund[f + FUND.FASE] = Math.floor(k * DIAS_TRIM / n);
    lista.push(j); bruto.push(tam);
    if (j !== m.banco) suma += tam * rinde(m, j);
  }
  const conBanco = m.banco >= 0 ? PESO_BANCO : 0, escala = (1 - conBanco) * total / PER_INICIAL / suma;
  for (let k = 0; k < n; k++) if (lista[k] !== m.banco) dotarEmpresa(m, lista[k], Math.round(bruto[k] * escala));
  sumarCapital(m); econ.kSector0.set(econ.kSector);
  // precio de salida: el valor de referencia de cada una, a escala para que la bolsa entera cotice a PER 16
  const c = preparar(m), valor = lista.map((j) => (j === m.banco ? 0 : (valorar(m, j, c), c.vn)));
  const todo = valor.reduce((a, x) => a + x, 0);
  lista.forEach((j, k) => {
    const cap = j === m.banco ? PESO_BANCO * total : (1 - conBanco) * total * valor[k] / todo;
    m.precio[j] = precio[k]; m.emitidas[j] = Math.round(cap / precio[k]);
    if (j === m.banco) crearBancoCotizado(m, j, cap, c);
    econ.qMedio[j] = cap / Math.max(1, fund[j * FUND_N + FUND.K]);
  });
}
/** Beneficio neto anual por unidad de capital, sin ciclo. */
function rinde(m, j) {
  const f = j * FUND_N;
  return (1 - m.p['empresas.impuesto']) * (m.fund[f + FUND.ROIC] - PALANCA[m.sector[j]] * tipoEmpresas(m));
}
/** Capital del banco con el que su precio es su valor de referencia; su caja la pone banca/banco.js. */
function crearBancoCotizado(m, j, cap, c) {
  const f = j * FUND_N, { fund } = m;
  fund[f + FUND.VC] = 1e9; valorar(m, j, c);
  const vc = Math.round(cap * 1e9 / c.vn);
  fund[f + FUND.VC] = vc; fund[f + FUND.K] = vc; fund[f + FUND.ROIC] = ROE_BANCO; fund[f + FUND.R0] = ROE_BANCO;
  estrenarCuentas(m, j, vc * ROE_BANCO);
}
/** Da a la empresa su capital, su deuda y su caja, con el balance normal de su sector. */
export function dotarEmpresa(m, j, K) {
  const f = j * FUND_N, { fund } = m, caja = Math.round(CAJA_NORMAL * K);
  fund[f + FUND.K] = K; fund[f + FUND.DEUDA] = Math.round(PALANCA[m.sector[j]] * K);
  dotar(m, cuentaEmpresa(m, j), caja);
  fund[f + FUND.VC] = K + caja - fund[f + FUND.DEUDA];
  estrenarCuentas(m, j, K * rinde(m, j));
}
function estrenarCuentas(m, j, E) {
  const f = j * FUND_N, { fund } = m, s = m.sector[j];
  m.econ.trimestres.fill(E / 4, 4 * j, 4 * j + 4);
  fund[f + FUND.BENEF_TRIM] = Math.round(E / 4);
  fund[f + FUND.VENTAS_TRIM] = Math.round(fund[f + FUND.K] * SECTORES[s].r0 * VENTAS / 4);
  fund[f + FUND.DIVID_TRIM] = Math.round(Math.max(0, E) * fund[f + FUND.REPARTO] / 4);
  fund[f + FUND.EN] = E; fund[f + FUND.BENEF_ESP] = E;
}
/** Alta con nombre: el que se pide o, si no, uno del sector sin estrenar; agotados, se repite el de una que ya no existe. */
export function bautizar(m, s, cual = -1) {
  const T = NOMBRES[s].length, { usados } = m.econ;
  let k = cual;
  if (k < 0) k = usados.subarray(s * T, (s + 1) * T).indexOf(0);
  if (k >= 0 && k < T) { usados[s * T + k] = 1; return altaEmpresa(m, s, NOMBRES[s][k].nombre, NOMBRES[s][k].simbolo); }
  const vive = (x) => m.simbolo.some((y, j) => j < m.M && m.viva[j] && y === x);
  for (let v = 2; ; v++) for (const x of NOMBRES[s]) {
    const simbolo = x.simbolo.slice(0, 3) + v;
    if (!vive(simbolo)) return altaEmpresa(m, s, `${x.nombre} ${v}`, simbolo);
  }
}

export function pasoEmpresas(m) {
  const { fund, econ, p } = m;
  econ.divHoy.fill(0);
  sumarCapital(m);
  const noticias = p['empresas.noticias'], comun = noticias ? p['empresas.noticiaComun'] * m.macro.racha * azarEmpresa(m, -1, PARA.NOTICIAS).student(4) : 0;
  const deSector = m.tmp.deSector || (m.tmp.deSector = new Float64Array(SECTORES.length));
  for (let s = 0; s < SECTORES.length; s++) deSector[s] = noticias ? (esEnergia(s) ? 0.008 : 0.004) * azarEmpresa(m, -2 - s, PARA.SECTOR).student(4) : 0;
  for (let j = 0; j < m.M; j++) {
    if (!m.viva[j]) continue;
    const f = j * FUND_N;
    let x = 0.996 * fund[f + FUND.X];
    if (noticias) x += p['empresas.noticiaPropia'] * azarEmpresa(m, m.idEmp[j], PARA.NOTICIAS).student(4) + m.beta[j] * comun + deSector[m.sector[j]];
    fund[f + FUND.X] = acotar(x, -1, 1);
    if (m.dia % DIAS_TRIM === fund[f + FUND.FASE]) { if (j === m.banco) publicarBanco(m, j); else publicar(m, j); }
    ponerEsperado(m, j);
    if (j !== m.banco && p['empresas.recompras']) recomprar(m, j);
  }
}

/** Paso de una cantidad con signo de la economía real a la empresa. */
function cobrar(m, c, x, concepto) {
  if (x >= 0) mover(m, CTA.REAL, c, x, concepto); else mover(m, c, CTA.REAL, -x, concepto);
}
/** Cambia la rentabilidad del negocio: vuelve hacia la suya, con la competencia, las noticias que se cumplen y la suerte. */
function evolucionar(m, j) {
  const f = j * FUND_N, { fund, p } = m, s = m.sector[j], r0 = SECTORES[s].r0, comp = competencia(m, s);
  const r = azarEmpresa(m, m.idEmp[j], PARA.RESULTADOS), u = r.student(4), giro = r.uniforme(), cuanto = r.uniforme(), prob = p['empresas.giros'] / 8;
  let fondo = fund[f + FUND.R0] + VUELTA_R0 * (r0 - fund[f + FUND.R0]), x = fund[f + FUND.X];
  const roic = fund[f + FUND.ROIC] + VUELTA * (fondo * comp - fund[f + FUND.ROIC]) + CUMPLE * r0 * comp * x + p['empresas.ruido'] * (0.6 + 0.4 * SECTORES[s].beta) * u;
  if (giro < prob) { fondo = r0 * (0.4 - 1.6 * cuanto); x -= 0.25; } else if (giro > 1 - prob) { fondo = r0 * (1.2 + 0.6 * cuanto); x += 0.15; }
  if (p['empresas.sorpresas']) x += p['empresas.sorpresa'] * u;
  fund[f + FUND.R0] = fondo; fund[f + FUND.ROIC] = acotar(roic, -0.3, 0.6); fund[f + FUND.X] = acotar(x, -1, 1);
}

/** Cierra el trimestre de la empresa j: resultado, intereses, impuestos, dividendo, deuda, inversión y publicación. */
function publicar(m, j) {
  const { fund, p, saldo, macro, econ } = m, f = j * FUND_N, c = cuentaEmpresa(m, j), s = m.sector[j], K = fund[f + FUND.K];
  evolucionar(m, j);
  const negocio = Math.round(K * (fund[f + FUND.ROIC] + CICLO * m.beta[j] * macro.y) / 4);
  const interes = Math.round(fund[f + FUND.DEUDA] * tipoEmpresas(m) / 4), impuesto = Math.round(Math.max(0, negocio - interes) * p['empresas.impuesto']);
  const E = negocio - interes - impuesto;
  cobrar(m, c, negocio, CONCEPTO.BENEFICIO);
  mover(m, c, CTA.BANCO, interes, CONCEPTO.INTERES_EMPRESA);
  mover(m, c, CTA.REAL, impuesto, CONCEPTO.IMPUESTO);
  apuntarTrimestre(m, j, E);

  // ¿puede pagar los intereses sin pedir prestado? (lo mira sucesos.js: a los 4 trimestres seguidos, quiebra)
  const apuros = negocio < interes && saldo[c] < CAJA_MINIMA * K;
  if (apuros) fund[f + FUND.TRIM_MALOS]++; else if (negocio >= interes) fund[f + FUND.TRIM_MALOS] = 0;
  const D = pagarDividendo(m, j, c, apuros ? 0 : saldo[c] - CAJA_MINIMA * K);

  // deuda: hacia la normal de su sector; si está ampliando capital por necesidad, todo lo que le sobre
  const g = inversion(m, s, fund[f + FUND.ROIC]), meta = PALANCA[s] * K * (1 + g / 4), falta = meta - fund[f + FUND.DEUDA];
  if (falta > 0) { if (!apuros) endeudar(m, j, c, Math.round(0.25 * falta)); } else {
    const parte = fund[f + FUND.DEUDA] > 1.5 * meta ? 1 : 0.25;
    endeudar(m, j, c, -Math.round(Math.min(-falta * parte, Math.max(0, saldo[c] - CAJA_NORMAL * K))));
  }
  // inversión: la que pide su rentabilidad, si hay con qué; el dinero de una ampliación hecha con la acción por las nubes, entero
  let gasto = cuesta(g) * K / 4;
  if (gasto > 0) gasto = Math.min(gasto, Math.max(0, saldo[c] - CAJA_NORMAL / 2 * K));
  if (caliente(m, j) && m.dia - econ.diaAmpliacion[j] < 504) gasto = Math.max(gasto, saldo[c] - CAJA_NORMAL * K);
  gasto = Math.round(gasto);
  cobrar(m, c, -gasto, CONCEPTO.INVERSION);
  const nuevo = K + (gasto >= 0 ? gasto : Math.round(g * K / 4));
  if (saldo[c] < CAJA_MINIMA * K) endeudar(m, j, c, Math.ceil(1.5 * CAJA_MINIMA * K - saldo[c]));
  fund[f + FUND.K] = nuevo;
  fund[f + FUND.VC] = nuevo + saldo[c] - fund[f + FUND.DEUDA];
  econ.qMedio[j] += (m.precio[j] * m.emitidas[j] / nuevo - econ.qMedio[j]) / 20;
  const ventas = Math.round(K * SECTORES[s].r0 * VENTAS * (1 + 0.5 * m.beta[j] * macro.y + 0.5 * (fund[f + FUND.ROIC] / SECTORES[s].r0 - 1)) / 4);
  anotarResultados(m, j, E, Math.max(1, ventas), D);
  anotarSuceso(m, SUCESO.RESULTADOS, { empresa: m.idEmp[j], casilla: j, valor: E });
}

/** El banco publica el beneficio que ya tiene en la caja (banca/banco.js), neto de impuestos. */
function publicarBanco(m, j) {
  const E = Math.round(m.banca.beneficio), c = cuentaEmpresa(m, j), f = j * FUND_N, antes = m.fund[f + FUND.EN] / 4;
  m.banca.beneficio = 0;
  apuntarTrimestre(m, j, E);
  if (m.p['empresas.sorpresas']) m.fund[f + FUND.X] += acotar(0.1 * (E / antes - 1), -0.1, 0.1);
  const D = pagarDividendo(m, j, c, m.banca.vetoDividendo ? 0 : 0.1 * m.saldo[c]);
  m.fund[f + FUND.K] = Math.max(1, m.saldo[c]); m.fund[f + FUND.VC] = m.saldo[c];
  anotarResultados(m, j, E, Math.max(1, Math.round(m.banca.prestamos * (m.macro.i + m.p['banco.margenPrestamo']) / 4)), D);
  anotarSuceso(m, SUCESO.RESULTADOS, { empresa: m.idEmp[j], casilla: j, valor: E });
}
function apuntarTrimestre(m, j, E) { const v = m.econ.trimestres; v.copyWithin(4 * j, 4 * j + 1, 4 * j + 4); v[4 * j + 3] = E; }

/** Lintner: el dividendo va despacio hacia la parte del beneficio que quiere repartir. Se recorta si la caja no llega. */
function pagarDividendo(m, j, c, puede) {
  const f = j * FUND_N, { fund } = m, anual = beneficioAnual(m, j), antes = fund[f + FUND.DIVID_TRIM];
  let meta = Math.max(0, anual) * fund[f + FUND.REPARTO] / 4;
  if (!m.p['empresas.recompras'] && j !== m.banco) meta += Math.max(0, m.saldo[c] - CAJA_ALTA * fund[f + FUND.K]) / 2;
  const D = Math.floor(Math.max(0, Math.min(puede, antes + (anual > 0 ? 0.12 : 0.5) * (meta - antes))));
  m.econ.divHoy[j] = repartirPorAcciones(m, c, j, D, CONCEPTO.DIVIDENDO);
  return m.econ.divHoy[j];
}
/** Pide (x > 0) o devuelve deuda. El dinero es del sistema financiero (CTA.REAL): el banco solo cobra los intereses. */
function endeudar(m, j, c, x) {
  cobrar(m, c, x, CONCEPTO.DEUDA);
  m.fund[j * FUND_N + FUND.DEUDA] += x;
}

/** La acción está muy por encima de lo que suele valer frente al capital de la empresa. */
export function caliente(m, j) { return m.precio[j] * m.emitidas[j] > 1.5 * m.econ.qMedio[j] * m.fund[j * FUND_N + FUND.K]; }

/** Compra sus acciones con lo que pasa de la caja alta, como mucho el 25 % de lo que se negocia (el tope de la regla 10b-18 de EE. UU.). No recompra si amplía o está cara. */
function recomprar(m, j) {
  const f = j * FUND_N, sobra = m.saldo[cuentaEmpresa(m, j)] - CAJA_ALTA * m.fund[f + FUND.K];
  const si = sobra > 0 && m.econ.ampliacionQ[j] === 0 && m.fund[f + FUND.DEUDA] < 1.5 * PALANCA[m.sector[j]] * m.fund[f + FUND.K] + 1 && !caliente(m, j);
  m.econ.recompraQ[j] = si ? Math.min(alDia(m, j, PARTE_VOLUMEN), Math.floor(sobra / m.precio[j])) : 0;
}
