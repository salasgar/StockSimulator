// Lo que ve una estrategia del mercado de derivados: ctx.deriv. Solo lectura, y un único objeto que mira siempre el estado de hoy.
import { DER, DIAS_ANIO, IND, IND_N } from '../contratos.js';
import { P, mercadoAbierto, mediaHorquilla } from '../mundo.js';

/** Lo que puede apartarse el contrato que da buscar() del plazo (sesiones) y del precio pactado (K/S) que se le piden. */
const PLAZO = 15, LEJOS = 0.06;

/** null si no hay mercado, aún no ha abierto o está cerrado por la quiebra de la mesa. */
export function vistaDerivados(m) {
  if (!mercadoAbierto(m)) return null;
  return m.tmp.vistaDeriv || (m.tmp.vistaDeriv = crearVista(m));
}

function crearVista(m) {
  const d = m.deriv, quedan = (c) => d.vence[c] - m.dia + 1;
  return {
    /** Casillas de contrato: c va de 0 a n − 1; subyacente(c) = −1 si está vacía. */
    n: d.u.length,
    subyacente: (c) => d.u[c],
    /** DER.FUTURO, DER.COMPRA o DER.VENTA. */
    tipo: (c) => d.tipo[c],
    /** Subyacente del activo a, o −1 si no tiene contratos (el fondo índice es el 0). activo(u), al revés. */
    de: (a) => { for (let u = 0; u < d.activo.length; u++) if (d.activo[u] === a && d.u.indexOf(u) >= 0) return u; return -1; },
    activo: (u) => d.activo[u],
    /** El contrato más parecido a lo que se pide: plazo en sesiones, k = precio pactado / precio de hoy (en un futuro da igual). −1 si no hay. Nunca uno que venza hoy. */
    buscar(u, tipo, plazo, k = 1) {
      let mejor = -1, menos = Infinity;
      for (let c = 0; c < d.u.length; c++) {
        if (d.u[c] !== u || d.tipo[c] !== tipo || quedan(c) <= 1) continue;
        const dt = Math.abs(quedan(c) - plazo), dk = tipo === DER.FUTURO ? 0 : Math.abs(d.K[c] / d.S[u] - k), x = dt / PLAZO + dk / LEJOS;
        if ((tipo === DER.FUTURO || dt <= PLAZO) && dk <= LEJOS && x < menos) { menos = x; mejor = c; }
      }
      return mejor;
    },
    /** Céntimos por contrato, con la horquilla, a lo que vale esta mañana: signo 1, comprar; −1, vender. En un futuro, su precio por el tamaño (no se paga). */
    prima: (c, signo = 1) => d.cot[c] + signo * mediaHorquilla(m, c, d.cot[c], signo),
    precioPactado: (c) => d.K[c],
    /** Céntimos de subyacente que mueve un contrato; y ponderados por su delta, con signo. */
    nocional: (c) => d.mult[c] * d.S[d.u[c]],
    delta: (c) => d.dn[c],
    /** Volatilidad anual que lleva dentro el precio de la opción. */
    sigma: (c) => d.iv[c],
    /** Sesiones que le quedan, contando la de hoy. */
    quedan,
    /** Efectivo que la cámara bloquearía por un contrato suelto comprado (1) o vendido (−1). */
    garantia: (c, signo) => Math.ceil(Math.max(0, -Math.min(signo * d.wIg[c], signo * d.wAb[c], signo * d.wAr[c]))),
    /** Lo que el futuro se aparta de su precio justo, al año: > 0, caro. */
    coste: (u) => d.c[u],
    /** Lo que gana al año, sin riesgo de bolsa, quien tiene el contado y vende el futuro en vez de tener efectivo. */
    ventaja: (u) => d.c[u] + m.macro.i - m.macro.iDeposito,
    /** Volatilidad anual de las 21 últimas sesiones. */
    real: (u) => m.ind[d.activo[u] * IND_N + IND.VOL21] * Math.sqrt(DIAS_ANIO),
    /** Índice del miedo de anoche: 0,18 = se espera que la bolsa se mueva un 18 % al año. */
    get miedo() { return d.miedo; },
  };
}

/** yo.contratos, yo.tiene(c) y yo.valorContratos. */
export function cargarContratos(m, i, yo) {
  const d = m.deriv, t = yo.contratos;
  t.n = 0; yo.valorContratos = 0;
  t.c.fill(-1); t.pos.fill(0);
  if (!d) return;
  if (d.cuantos[i] > 0) for (let k = i * P; k < (i + 1) * P; k++) if (d.pc[k] >= 0) { t.c[t.n] = d.pc[k]; t.pos[t.n++] = d.pn[k]; }
  yo.valorContratos = d.valor[i];
}
export const crearContratos = () => ({ n: 0, c: new Int16Array(P).fill(-1), pos: new Int32Array(P) });
