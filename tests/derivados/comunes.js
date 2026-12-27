// Lo que comparten las pruebas de derivados: un mundo pequeño con el mercado ya abierto y todos los contratos a la venta.
import { composicion } from './estrategias.js';
import { crearMundo, avanzarDia, serializar, restaurar, cuadre } from '../../js/motor/motor.js';
import { K, CONCEPTO } from '../../js/motor/contratos.js';
import { mover } from '../../js/motor/libro.js';
import { cambiarPosicion, medirCliente, recogerPedidos, patrimonio } from '../../js/motor/mundo.js';
import { crearSalida, limpiarSalida } from '../../js/motor/contexto.js';
import assert from 'node:assert/strict';

export const PEQUENO = { 'derivados.activo': true, 'derivados.desde': 1, 'evolucion.rodaje': 1, 'mundo.inversores': 200, 'mundo.casillas': 400 };
let guardado = null;
/** Día 340: hay contratos del índice y de empresas. Un tercio de los inversores es de «p-mano», que no hace nada por su cuenta. */
export function mundoAbierto() {
  if (!guardado) {
    const m = crearMundo({ ...PEQUENO, 'mundo.composicion': { ...composicion(0), 'p-mano': 25 } }, 11);
    while (m.dia < 340) avanzarDia(m);
    guardado = serializar(m);
  }
  return restaurar(guardado.slice(0));
}
/** Casillas de los inversores de «p-mano». */
export const manos = (m) => { const e = m.plantel.indexOf('p-mano'), r = []; for (let i = 0; i < m.N; i++) if (m.vivo[i] && m.estr[i] === e) r.push(i); return r; };
/** Primer contrato que cumple. */
export const contrato = (m, cumple) => { const d = m.deriv, c = Array.from(d.u, (_, k) => k).find((k) => d.u[k] >= 0 && cumple(k, d)); assert.ok(c !== undefined, 'no hay un contrato así'); return c; };
/** Le da q contratos sin que pague nada (como si los tuviera de antes). */
export const dar = (m, i, c, q) => { assert.ok(cambiarPosicion(m.deriv, i, c, q)); medirCliente(m, i); m.patr[i] = patrimonio(m, i); };
/** Pide, como si lo hubiera decidido su estrategia. */
export const pedir = (m, i, c, objetivo, lim) => { const s = limpiarSalida(crearSalida(m.A)); s.contrato(c, objetivo, lim); recogerPedidos(m, i, s); };
/** Deja la cuenta t con ese saldo, contra la economía real. */
export const ponerSaldo = (m, t, x) => { const dif = x - m.saldo[t]; if (dif > 0) mover(m, 0, t, dif, CONCEPTO.OTROS); else mover(m, t, 0, -dif, CONCEPTO.OTROS); };
/** Le quita todas las acciones a i (se las queda la economía real, sin pagarlas). */
export const quitarAcciones = (m, i) => { for (let a = 0; a < m.A; a++) { const q = (K + i) * m.A + a; m.pos[a] += m.pos[q]; m.pos[q] = 0; } };
export const cuadra = (m, t = '') => { const c = cuadre(m); assert.ok(c.ok, `${t} ${c.errores.slice(0, 4).join('; ')}`); for (let i = 0; i < m.N; i++) if (m.vivo[i]) assert.equal(m.patr[i], patrimonio(m, i), `${t}: patrimonio de ${i}`); };
