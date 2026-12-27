// Lo que comparten los ficheros de esta carpeta: el azar de cada empresa y las reglas con las que crece (doc. 1, 2.2 y 2.3).
import { SECTORES, SECTOR, FUND, FUND_N, IND, IND_N } from '../contratos.js';
import { Azar } from '../azar.js';
import { acotar, exp, ln, pot } from '../mates.js';

/** Usos del azar de una empresa: cada uno, su secuencia. */
export const PARA = Object.freeze({ NOTICIAS: 0, RESULTADOS: 1, SECTOR: 2, OPV: 3, PRIMA: 4, RACHAS: 5 });
const EMPRESAS = 0x0e000000;      // separa estas semillas de las de los inversores

/**
 * El azar de una empresa hoy: depende solo de la semilla, de la empresa, del día y del uso. Así una quiebra, una OPV o un
 * interruptor no cambian la suerte de las demás. Es un objeto único que se vuelve a sembrar: no se guarda.
 */
export function azarEmpresa(m, id, uso) {
  const t = m.tmp;
  return (t.azarEmp || (t.azarEmp = new Azar())).sembrar(m.semilla, m.sorteo, EMPRESAS + id, m.dia, uso);
}

/** Lo que cobra el banco a una empresa, al año. */
export const tipoEmpresas = (m) => m.macro.iL + m.p['empresas.margenDeuda'];
/** Crecimiento nominal de fondo: el real más el objetivo de inflación. */
export const crecimientoNominal = (m) => m.p['economia.crecimiento'] + m.p['central.objetivo'];

/** Deuda que quiere tener, en partes de su capital productivo (la tabla de sectores da deuda / recursos propios). */
export const PALANCA = Object.freeze(SECTORES.map((s) => s.deuda / (1 + s.deuda)));
const MEDIA_R0 = 0.11;
/** Rentabilidad con la que una empresa del sector crece al paso de la economía: con más, invierte más. */
export const NORMAL = Object.freeze(SECTORES.map((s) => 0.5 * s.r0 + 0.5 * MEDIA_R0));
/** Rentabilidad de los recursos propios del banco cotizado a largo plazo, ya sin impuestos. */
export const ROE_BANCO = 0.11;
/** Parte de la distancia a su rentabilidad de fondo que recorre cada trimestre; y la de fondo, hacia la del sector. */
export const VUELTA = 0.10, VUELTA_R0 = 0.02;
/** Parte de las noticias pendientes que cada trimestre se convierte en rentabilidad: lo que se anunciaba, llega. */
export const CUMPLE = 0.25;
export const CICLO = 0.35;

/** Inversión neta al año, en partes del capital: la empresa rentable crece y la que no lo es, mengua. */
export function inversion(m, s, roic) {
  return acotar(crecimientoNominal(m) + 0.5 * (roic - NORMAL[s]), -0.1, 0.2);
}

/** Lo que cuesta esa inversión: al encoger, vender lo que sobra solo recupera el 40 %. */
export const cuesta = (g) => (g > 0 ? g : 0.4 * g);
/** Caja con la que una empresa trabaja, en partes de su capital; por encima de CAJA_ALTA le sobra. */
export const CAJA_NORMAL = 0.06, CAJA_ALTA = 0.10, CAJA_MINIMA = 0.02;

/** Competencia: el capital del sector que crece más que la economía rinde menos. 1 al empezar. */
export function competencia(m, s) {
  const e = m.econ, k = e.kSector[s];
  if (!(k > 0) || !(e.kSector0[s] > 0)) return 1.6;
  return acotar(pot(m.macro.pib * e.kSector0[s] / k, m.p['empresas.competencia']), 0.4, 1.6);
}
/** Capital productivo de cada sector (sin el banco cotizado, que no tiene un proceso de beneficios). */
export function sumarCapital(m) {
  const v = m.econ.kSector;
  v.fill(0);
  for (let j = 0; j < m.M; j++) if (m.viva[j] && j !== m.banco) v[m.sector[j]] += m.fund[j * FUND_N + FUND.K];
}

/** Beneficio neto de un año normal de la empresa j: sin ciclo, con la rentabilidad de fondo y su deuda de hoy. */
export function beneficioNormal(m, j) {
  const f = j * FUND_N, { fund } = m, s = m.sector[j];
  if (j === m.banco) return Math.max(0, fund[f + FUND.VC]) * ROE_BANCO;
  const K = fund[f + FUND.K];
  return (1 - m.p['empresas.impuesto']) * (K * fund[f + FUND.R0] * competencia(m, s) - fund[f + FUND.DEUDA] * tipoEmpresas(m));
}
/** Beneficio de los cuatro últimos trimestres publicados, total. */
export function beneficioAnual(m, j) { const e = m.econ.trimestres, b = 4 * j; return e[b] + e[b + 1] + e[b + 2] + e[b + 3]; }

/** Pone EN (beneficio normalizado) y BENEF_ESP (el que se espera, con las noticias). Nunca bajan de un mínimo: la empresa vale algo. */
export function ponerEsperado(m, j) {
  const f = j * FUND_N, { fund } = m, minimo = 0.05 * SECTORES[m.sector[j]].r0 * Math.max(0, fund[f + FUND.K]);
  fund[f + FUND.EN] = Math.max(1, minimo, 0.6 * beneficioAnual(m, j) + 0.4 * beneficioNormal(m, j));
  fund[f + FUND.BENEF_ESP] = fund[f + FUND.EN] * exp(fund[f + FUND.X]);
}

/** Acciones al día que se pueden comprar sin mover mucho el precio. */
export function alDia(m, j, parte) { return Math.floor(parte * (m.ind[j * IND_N + IND.VOLUMEN63] || 0)); }
export const esEnergia = (s) => s === SECTOR.ENERGIA;
export { exp, ln, acotar };
