// De quién es cada empresa, a fin de mes: parte de sus acciones en manos de cada grupo. Se pide como 'parte:momentum:17' (grupo y empresa).
import { CTA, K } from '../../contratos.js';
import { mesa } from '../../mundo.js';

/** Las acciones con que se cubre la mesa de derivados se cuentan con las del creador de mercado (y pueden ser negativas: acciones que debe). */
export const DUENOS = ['real', 'banco', 'central', 'creador', 'fondo-indice', 'fondo-equi'];   // en el orden de CTA

export default {
  id: 'accionariado', cada: 'mes', vacio: 0, porEmpresa: true,
  canales: (m) => DUENOS.concat(m.plantel).flatMap((g) => Array.from({ length: m.A }, (_, a) => ({ clave: `parte:${g}`, casilla: a, nombre: 'Parte de las acciones', unidad: '%1', agrega: 'ultimo' }))),
  medir(m, fila) {
    const { A, N, pos, emitidas } = m;
    fila.fill(0);
    const deriv = m.deriv ? mesa(m) : -1;
    for (let t = 0; t < K + N; t++) {
      if (t >= K && !m.vivo[t - K] && t !== deriv) continue;
      const g = (t === deriv ? CTA.CREADOR : t < K ? t : K + m.estr[t - K]) * A, b = t * A;
      for (let a = 0; a < A; a++) if (pos[b + a] !== 0) fila[g + a] += pos[b + a];
    }
    for (let g = 0; g < K + m.plantel.length; g++) for (let a = 0; a < A; a++) if (fila[g * A + a]) fila[g * A + a] /= emitidas[a];
  },
};
if (DUENOS.length !== K || CTA.CREADOR !== 3) throw new Error('accionariado: las cuentas institucionales han cambiado');
