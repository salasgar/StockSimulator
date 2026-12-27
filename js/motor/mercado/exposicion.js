// Cuánto tener en bolsa. Las estrategias dicen QUÉ comprar; esta capa, común a todas las que llevan matizable: true, cambia el
// tamaño del conjunto según el nervio, la comparación con el tipo de interés y el entusiasmo de cada uno (doc. 1, 3.4 y 4).
import { IND, IND_N } from '../contratos.js';
import { acotar, exp } from '../mates.js';
import { estrategiaDe } from '../mundo.js';

export const PARAMETROS = [
  { clave: 'exposicion.v', nombre: 'Aversión a la volatilidad', ayuda: 'Cuánto se retiran los nerviosos cuando la bolsa se agita', defecto: 0.4, min: 0, max: 1, cambio: 'nada' },
  { clave: 'exposicion.a', nombre: 'Sensibilidad a la prima', ayuda: 'Cuánto cambia la parte en bolsa por cada punto de prima frente al tipo de interés', defecto: 3, min: 0, max: 10, cambio: 'nada' },
  { clave: 'exposicion.base', nombre: 'Parte en bolsa en calma', ayuda: 'Parte del dinero invertible que se destina a la estrategia cuando nada empuja ni a más ni a menos', defecto: 0.85, min: 0.3, max: 1, cambio: 'nada', avanzado: true },
  { clave: 'exposicion.moda', nombre: 'Efecto de la moda en la parte en bolsa', ayuda: 'Cuánto sube la parte en bolsa de quien está entusiasmado del todo', defecto: 0.35, min: 0, max: 1, cambio: 'nada', avanzado: true },
  { clave: 'exposicion.calor', nombre: 'Efecto de la moda en la elección', ayuda: 'Cuánto carga el entusiasmado las empresas de moda, de entre las que ya quería', defecto: 0.5, min: 0, max: 3, cambio: 'nada', avanzado: true },
];
const PRIMA_NORMAL = 0.035, CRECIMIENTO = 0.02, TIPO_NORMAL = 0.045, SIGMA_REF = 0.01;

/** Lo común a todos hoy: beneficio esperado de la bolsa entre su precio, y cuánto más agitada está de lo normal. */
export function prepararExposicion(m) {
  const { ind } = m, t = m.tmp.exposicion || (m.tmp.exposicion = { renta: 0, agitacion: 0 });
  let e = 0, cap = 0;
  for (let j = 0; j < m.M; j++) {
    const b = m.viva[j] ? ind[j * IND_N + IND.BPAE] : NaN;
    if (b !== b) continue;
    e += b * m.emitidas[j]; cap += m.precio[j] * m.emitidas[j];
  }
  // si se pide más prima, la misma rentabilidad sabe a menos: lo que la bolsa ya haya bajado por eso no la hace barata
  t.renta = cap > 0 ? e / cap * exp(m.macro.valorPrima) : 0;
  t.agitacion = acotar(m.creador.sigmaInd / SIGMA_REF - 1, -0.5, 1.2);
}

/** Modifica salida.peso (los que no son NaN). Deja en salida.moda el sentido (±1) en que empuja la moda, si es lo que más pesa. */
export function ajustarExposicion(m, i, yo, salida) {
  const { p } = m, { gc } = yo, { peso } = salida, t = m.tmp.exposicion;
  let suma = 0;
  for (let a = 0; a < m.A; a++) if (peso[a] > 0) suma += peso[a];
  if (!(suma > 0)) return;
  // prima percibida: lo que renta la bolsa menos lo que renta el dinero; quien no mira los tipos usa el de costumbre
  const prima = acotar(t.renta + CRECIMIENTO - (gc.sensTipo * m.macro.iL + (1 - gc.sensTipo) * TIPO_NORMAL), -0.05, 0.12);
  const nervio = 1 - p['exposicion.v'] * gc.nervio * t.agitacion, tipo = p['exposicion.a'] * (prima - PRIMA_NORMAL);
  const e = p['moda.F'] > 0 ? m.entus[i] : 0, moda = p['moda.F'] * p['exposicion.moda'] * e;
  // quien lleva fijaExposicion ya dice en su regla qué parte de su dinero quiere en bolsa: aquí no se le recorta otra vez
  const base = estrategiaDe(m, m.estr[i]).fijaExposicion ? 1 : p['exposicion.base'];
  const f = Math.max(0, (base + tipo + moda) * nervio);
  if (e !== 0 && p['exposicion.calor'] > 0) cargarModa(m, p['moda.F'] * p['exposicion.calor'] * e, peso, suma);
  // nadie pasa de lo que tiene, salvo quien ya pedía crédito, y ese no pide más por esto
  const g = Math.min(f, Math.max(1, suma) / suma);
  for (let a = 0; a < m.A; a++) if (peso[a] > 0) peso[a] *= g;
  if (Math.abs(moda) > 0.02 && Math.abs(moda) > Math.abs(base + tipo) * Math.abs(nervio - 1) + Math.abs(tipo)) salida.moda = moda > 0 ? 1 : -1;
}

/** Reparte la misma suma cargando lo que está de moda (o al revés, si está desengañado). */
function cargarModa(m, fuerza, peso, suma) {
  const { calor } = m.moda;
  let s = 0;
  for (let j = 0; j < m.A; j++) if (peso[j] > 0) { peso[j] *= exp(acotar(fuerza * calor[j], -1, 1)); s += peso[j]; }
  for (let j = 0; j < m.A; j++) if (peso[j] > 0) peso[j] *= suma / s;
}
