// TOCÓN (tarea 06): solo cuenta los días en descubierto. Aquí irán margen y embargo (órdenes con MOTIVO.MARGEN y EMBARGO).
import { K } from '../contratos.js';

export const PARAMETROS = [];
export function pasoRiesgos(m) {
  for (let i = 0; i < m.N; i++) {
    if (!m.vivo[i]) continue;
    m.diasRojo[i] = m.saldo[K + i] < -m.lineaMargen[i] ? m.diasRojo[i] + 1 : 0;
  }
}
