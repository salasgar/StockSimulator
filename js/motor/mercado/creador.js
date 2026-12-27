// TOCÓN (tarea 04): el creador de mercado absorbe el desequilibrio con lo que tiene (acciones y caja finitas).
import { CTA } from '../contratos.js';
import { dotar } from '../mundo.js';

export const PARAMETROS = [
  { clave: 'creador.inventario', nombre: 'Inventario del creador', ayuda: 'Parte de las acciones de cada empresa que tiene al empezar', defecto: 0.02, min: 0, max: 0.1, cambio: 'reiniciar', avanzado: true },
  { clave: 'creador.capital', nombre: 'Capital del creador', ayuda: 'Caja inicial, en partes de la capitalización', defecto: 0.04, min: 0, max: 0.2, cambio: 'reiniciar', avanzado: true },
];

export function crearCreador(m) {
  let cap = 0;
  for (let j = 0; j < m.M; j++) {
    if (!m.viva[j]) continue;
    m.pos[CTA.CREADOR * m.A + j] = Math.round(m.p['creador.inventario'] * m.emitidas[j]);
    cap += m.precio[j] * m.emitidas[j];
  }
  dotar(m, CTA.CREADOR, m.p['creador.capital'] * cap);
  m.creador.rescates = 0;       // céntimos que le ha tenido que poner el banco
}

/** Acciones que el creador da (exceso > 0) o toma (exceso < 0) del activo a al precio p, con el signo del exceso. */
export function absorber(m, a, exceso, p) {
  const tiene = m.pos[CTA.CREADOR * m.A + a];
  if (exceso > 0) return Math.min(exceso, tiene);
  const tope = Math.max(0, Math.floor(2 * m.p['creador.inventario'] * m.emitidas[a]) - tiene);
  const paga = Math.max(0, Math.floor(m.saldo[CTA.CREADOR] / 4 / p));
  return -Math.min(-exceso, tope, paga);
}
