// Lo que comparten las pruebas de los metales: un mundo pequeño con los dos metales y un tercio de inversores de «p-mano», que no hace nada por su cuenta.
import { composicion } from './estrategias.js';
import { crearMundo, avanzarDia, serializar, restaurar, cuadre } from '../../js/motor/motor.js';
import { K, CTA, CONCEPTO } from '../../js/motor/contratos.js';
import { mover } from '../../js/motor/libro.js';
import { patrimonio } from '../../js/motor/mundo.js';
import assert from 'node:assert/strict';

export const PEQUENO = { 'metales.activo': true, 'mundo.inversores': 200, 'mundo.casillas': 400 };
let guardado = null;
/** Día 300, con los dos metales y sin nadie de aquí en ellos salvo las estrategias de prueba. */
export function mundoMetal() {
  if (!guardado) {
    const m = crearMundo({ ...PEQUENO, 'mundo.composicion': { ...composicion(0), 'p-mano': 25 } }, 11);
    while (m.dia < 300) avanzarDia(m);
    guardado = serializar(m);
  }
  return restaurar(guardado.slice(0));
}
/** Casillas de los inversores de «p-mano». */
export const manos = (m) => { const e = m.plantel.indexOf('p-mano'), r = []; for (let i = 0; i < m.N; i++) if (m.vivo[i] && m.estr[i] === e) r.push(i); return r; };
/** Deja la cuenta t con ese saldo, contra la economía real. */
export const ponerSaldo = (m, t, x) => { const dif = x - m.saldo[t]; if (dif > 0) mover(m, CTA.REAL, t, dif, CONCEPTO.OTROS); else mover(m, t, CTA.REAL, -dif, CONCEPTO.OTROS); };
/** Le da q onzas del activo a, sacadas de lo que tiene fuera, sin que pague nada. */
export const darMetal = (m, i, a, q) => { m.pos[CTA.REAL * m.A + a] -= q; m.pos[(K + i) * m.A + a] += q; m.coste[i * m.A + a] = m.precio[a]; m.patr[i] = patrimonio(m, i); };
/** Le quita todas las acciones y participaciones (no el metal): se las queda la economía real, sin pagarlas. */
export const quitarAcciones = (m, i) => { for (let a = 0; a < m.M + 2; a++) { const q = (K + i) * m.A + a; m.pos[CTA.REAL * m.A + a] += m.pos[q]; m.pos[q] = 0; } m.patr[i] = patrimonio(m, i); };
export const cuadra = (m, t = '') => { const c = cuadre(m); assert.ok(c.ok, `${t} ${c.errores.slice(0, 4).join('; ')}`); };
