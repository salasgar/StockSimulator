// Cuánto quiere endeudarse cada inversor para seguir su propia estrategia, y el riesgo total que lleva encima.
// Solo cuenta con banco.margen = 'todos'. La estrategia sigue diciendo QUÉ comprar; el rasgo, con cuántas veces su dinero lo hace.
import { K, USO, DIAS_ANIO, GEN_N, GEN_DEUDA, RASGO_DEUDA } from './contratos.js';
import { exp, ln } from './mates.js';
import { azarInversor } from './azar.js';
import { estrategiaDe } from './plantel.js';

/**
 * ¿Puede endeudarse hoy cualquiera? (Las otras dos posiciones de la regla: false, nadie; true, solo las estrategias con apalanca: true.) En el rodaje, aún
 * no: como entonces nadie desaparece, los arruinados por su deuda se quedarían años debiendo cada vez más. Así, además, los años de rodaje son los
 * mismos con la regla puesta o sin ella, y lo que cambie después se debe a ella.
 */
export const todosSeEndeudan = (m) => m.p['banco.margen'] === 'todos' && m.dia >= Math.round(m.p['evolucion.rodaje'] * DIAS_ANIO);

/**
 * Siembra el rasgo de quien aún no lo tiene (0 = sin sembrar). Una parte (banco.parteDeuda; de fábrica, la mitad) empieza queriendo deuda, con el
 * rasgo repartido por igual entre 0 y 1; los demás, por igual entre −1 y 0, sin querer nada. Con la mitad es lo mismo, bit a bit, que repartirlo por
 * igual entre −1 y 1, como se hacía antes. Se hace el primer día que la regla está en «todos», no al nacer: así la siembra de los demás genes es la
 * misma con la regla puesta o sin ella.
 */
export function sembrarDeuda(m, i) {
  const k = i * GEN_N + GEN_DEUDA;
  if (m.genes[k] !== 0) return;
  const u = azarInversor(m, m.idInv[i], USO.DEUDA).uniforme(), sin = 1 - m.p['banco.parteDeuda'], { min, max } = RASGO_DEUDA;     // min −1, max 1: el 0 separa
  m.genes[k] = u < sin ? min + (0 - min) * (u / sin) : (max - 0) * ((u - sin) / (1 - sin));
}

/**
 * Con cuántas veces su patrimonio quiere jugar: 1 = solo lo suyo. Con el rasgo g > 0, máximo^g (el máximo es el del banco: con 2×, g = 1 pide 2;
 * con 10×, 10). Las estrategias que ya se endeudan por su propia regla, o con derivados, no usan el rasgo: sería endeudarse dos veces.
 */
export function apalancamientoDe(m, i) {
  if (!todosSeEndeudan(m)) return 1;
  const g = m.genes[i * GEN_N + GEN_DEUDA];
  if (!(g > 0) || estrategiaDe(m, m.estr[i]).apalanca === true || estrategiaDe(m, m.estr[i]).derivados === true) return 1;
  return Math.max(1, exp(g * ln(m.p['banco.apalancamiento'])));
}

/** El rasgo como lo ve la gente: en veces, no en la escala interna del gen. Con el azar solo, la mitad está en 1. */
export function describirRasgo(m) {
  return { clave: RASGO_DEUDA.clave, nombre: 'Apalancamiento que quiere', ayuda: `Con cuántas veces su dinero quiere invertir (1 = sin pedir prestado; ${m.p['banco.parteDeuda'] === 0.5 ? 'la mitad empieza ahí' : `empieza ahí el ${Math.round((1 - m.p['banco.parteDeuda']) * 100)} %`})`, min: 1, max: m.p['banco.apalancamiento'], escala: 'lineal', entero: false };
}

/**
 * Riesgo total del inversor i a los precios de m.precio, en céntimos: { expuesto, neto, deuda, veces, vendible, prestable }. Es LA cuenta con la que el
 * banco mira las garantías. vendible: su cartera. expuesto: la cartera más lo que mueven, en valor absoluto, sus futuros y las opciones que ha vendido (una
 * comprada no puede perder más que lo que vale, que ya está en neto). neto: patrimonio, con sus opciones y sin lo que deba a la cámara. prestable: neto sin las
 * opciones compradas, que no sirven de garantía. Sin derivados, vendible = expuesto y prestable = neto. Devuelve siempre el mismo objeto: no se guarda.
 */
export function riesgoTotal(m, i) {
  const { A, pos, precio } = m, t = K + i, b = t * A, r = m.tmp.riesgo || (m.tmp.riesgo = { expuesto: 0, neto: 0, deuda: 0, veces: 0, vendible: 0, prestable: 0 });
  let v = 0;
  for (let a = 0; a < A; a++) if (pos[b + a] !== 0) v += pos[b + a] * precio[a];
  const d = m.deriv, opciones = d ? d.valor[i] : 0;
  r.vendible = v; r.expuesto = d ? v + d.exp[i] : v; r.neto = d ? v + m.saldo[t] + opciones - d.debe[i] : v + m.saldo[t]; r.deuda = Math.max(0, -m.saldo[t]);
  r.prestable = r.neto - Math.max(0, opciones);
  r.veces = r.neto > 0 ? r.expuesto / r.neto : r.expuesto > 0 ? Infinity : 0;
  return r;
}
