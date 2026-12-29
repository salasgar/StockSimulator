// La economía de fondo: brecha de producción, inflación, precios y PIB (forma de Rudebusch y Svensson, 1999).
// Escribe m.macro.{y, pi, ipc, pib}. y y pi cambian una vez al trimestre; ipc y pib, cada día.
import { FLUJO, DIAS_ANIO, DIAS_TRIM, IND, IND_N } from '../contratos.js';
import { azar } from '../azar.js';
import { acotar, ln } from '../mates.js';
import { crearPrima, pasoPrima } from './prima.js';

export const PARAMETROS = [
  { clave: 'economia.crecimiento', nombre: 'Crecimiento real', ayuda: 'Lo que crece la economía al año, sin contar la inflación', defecto: 0.02, min: -0.01, max: 0.05, cambio: 'nada' },
  { clave: 'economia.choques', nombre: 'Agitación de la economía', ayuda: 'Tamaño de los imprevistos trimestrales de producción e inflación (1 = normal, 0 = ninguno)', defecto: 1, min: 0, max: 3, cambio: 'nada' },
  { clave: 'economia.recesiones', nombre: 'Golpes', ayuda: 'Probabilidad de que un trimestre traiga un golpe de hasta 3 puntos a la producción', defecto: 0.02, min: 0, max: 0.2, cambio: 'nada' },
  { clave: 'economia.efectoTipo', nombre: 'Efecto del tipo de interés', ayuda: 'Cuánto frena la economía cada punto que el tipo largo real pasa del neutral (0 = nada)', defecto: 0.1, min: 0, max: 0.5, cambio: 'nada', avanzado: true },
  { clave: 'economia.riqueza', nombre: 'Efecto riqueza', ayuda: 'Cuánto anima la economía que la bolsa suba: 0,03 = tres céntimos por euro ganado en el año (0 = apagado)', defecto: 0, min: 0, max: 0.1, cambio: 'nada' },
];
const Y_MIN = -0.12, Y_MAX = 0.08;

export function crearEconomia(m) {
  crearPrima(m);
  const v = () => new Float64Array(m.M);
  Object.assign(m.econ, {
    // órdenes de las empresas: las pone la economía, las envía mercado/institucional.js y liquidacion.js descuenta lo ejecutado
    recompraQ: v(),                       // acciones que la empresa quiere recomprar HOY (se rehace cada día)
    ampliacionQ: v(), ampliacionLim: v(), // acciones por emitir y precio mínimo en céntimos (0 = a mercado)
    opvQ: v(), opvLim: v(), opvSuelo: v(), // acciones de CTA.REAL por colocar, precio mínimo y hasta dónde puede bajar
    divHoy: v(),                          // dividendo total pagado hoy, céntimos
    // valor total en céntimos, SOLO PARA MEDIR: ninguna estrategia lo ve
    Vr: v(), Vn: v(),
    yAntes: 0,                            // brecha del trimestre anterior
  });
}

export function pasoEconomia(m) {
  const { macro: c, p } = m;
  pasoPrima(m);
  c.ipc *= 1 + c.pi / DIAS_ANIO;
  c.pib *= 1 + (p['economia.crecimiento'] + c.pi) / DIAS_ANIO;
  if (!actualizaHoy(m)) return;
  const r = azar(m, FLUJO.ECONOMIA), z = p['economia.choques'];
  const e1 = r.normal(), hay = r.uniforme(), cuanto = r.uniforme(), e2 = r.normal();     // siempre cuatro sorteos
  let y = yBase(p, c.y, m.econ.yAntes, c.iL, c.pi) + 0.007 * z * e1;
  if (hay < p['economia.recesiones']) y -= 0.03 * cuanto;
  if (p['economia.riqueza'] > 0) y += riqueza(m);
  y = acotar(y, Y_MIN, Y_MAX);
  c.pi = piEsperada(p, c.pi, c.y) + 0.0035 * z * e2;
  c.pib *= (1 + y) / (1 + c.y);
  m.econ.yAntes = c.y;
  c.y = y;
}

/** ¿Cambian hoy la brecha y la inflación? (El último día de cada trimestre.) */
export const actualizaHoy = (m) => m.dia % DIAS_TRIM === DIAS_TRIM - 1;
/** Lo que se espera de la inflación del trimestre que viene: la fórmula de pasoEconomia sin su sorteo. Es pública. */
export function piEsperada(p, pi, y) { return 0.25 * p['central.objetivo'] + 0.75 * pi + 0.10 * y; }
/** Lo que se espera de la brecha del trimestre que viene: la fórmula de pasoEconomia sin sus sorteos (ni golpe ni imprevisto). r252: lo que ha hecho el fondo índice en el año. */
export function yEsperada(p, y, yAntes, iL, pi, r252) { return acotar(yBase(p, y, yAntes, iL, pi) + riquezaDe(p, r252), Y_MIN, Y_MAX); }
function yBase(p, y, yAntes, iL, pi) {
  const real = iL - p['central.prima'] - pi - p['central.neutralReal'];
  return 1.16 * y - 0.25 * yAntes - p['economia.efectoTipo'] * real;
}
const riquezaDe = (p, r252) => (p['economia.riqueza'] > 0 ? p['economia.riqueza'] / 4 * ln(1 + (r252 || 0)) : 0);
const riqueza = (m) => riquezaDe(m.p, m.ind[m.M * IND_N + IND.R252]);
