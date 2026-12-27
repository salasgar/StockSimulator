// Mundos de prueba para la evolución y la moda, y un «mercado de mentira» con rentabilidades al azar (como el juguete del doc. 3),
// para probar la población y el entusiasmo sin depender de lo que hagan la economía y el mercado.
import { crearMundo } from '../../js/motor/motor.js';
import { K, CTA, CONCEPTO, IND, IND_N, DIAS_MES } from '../../js/motor/contratos.js';
import { Azar } from '../../js/motor/azar.js';
import { mover } from '../../js/motor/libro.js';
import { patrimonio } from '../../js/motor/mundo.js';
import { pasoEvolucion } from '../../js/motor/evolucion/poblacion.js';
import { pasoModa } from '../../js/motor/moda/moda.js';
import { exp } from '../../js/motor/mates.js';

export const P = { 'mundo.inversores': 240, 'mundo.casillas': 720, 'mundo.empresas': 8, 'mundo.casillasEmpresas': 8,
  'mundo.composicion': { mono: 1, momentum: 1, indexado: 1 }, 'evolucion.rodaje': 0 };
export const mundo = (semilla = 1, mas = {}) => crearMundo({ ...P, ...mas }, semilla);

/**
 * Un mes de rentabilidades al azar sobre el efectivo (los precios no se mueven) y la fuga neta de 4 % de L al año; después, el último
 * día del mes, pasoEvolucion. Rentabilidad mensual: mercado 5 % ± 17 % al año, cada estrategia ± 7 %, cada inversor ± 12 % (juguete).
 */
export function mesAlAzar(m, r) {
  const dt = 1 / 12, mercado = 0.05 * dt + 0.17 * Math.sqrt(dt) * r.normal(), estr = m.plantel.map(() => 0.07 * Math.sqrt(dt) * r.normal());
  const fuga = Math.round(0.04 * m.macro.L / 12);
  m.sucesos.length = 0;
  for (let i = 0; i < m.N; i++) {
    if (!m.vivo[i]) continue;
    const w = m.patr[i], x = Math.round(Math.max(0, w) * (exp(mercado + estr[m.estr[i]] + 0.12 * Math.sqrt(dt) * r.normal()) - 1));
    if (x > 0) mover(m, CTA.REAL, K + i, x, CONCEPTO.OTROS); else mover(m, K + i, CTA.REAL, -x, CONCEPTO.OTROS);
    mover(m, K + i, CTA.REAL, fuga, CONCEPTO.GASTO);
    m.patr[i] = patrimonio(m, i);
  }
  m.dia += DIAS_MES - 1 - (m.dia % DIAS_MES);
  pasoEvolucion(m);
  m.dia++;
}

/**
 * Un día de moda con rentabilidades diarias al azar: mercado ± 1,1 % y cada empresa ± 1,5 %, sin memoria. Pone R1 y R5 en m.ind, y
 * la rentabilidad de cada cartera (m.evol.rTrim y rAnio, que mide evolucion/cartera.js), la del mercado más ± 1 % propio.
 */
export function diaDeModa(m, r, ultimos) {
  const comun = 0.0003 + 0.011 * r.normal(), v = m.evol;
  for (let i = 0; i < m.N; i++) {
    if (!m.vivo[i]) continue;
    const x = comun + 0.01 * r.normal();
    v.rTrim[i] = v.rTrim[i] * (1 - 1 / 63) + x; v.rAnio[i] = v.rAnio[i] * (1 - 1 / 252) + x;
  }
  for (let j = 0; j < m.M; j++) {
    if (!m.viva[j]) continue;
    const x = comun + 0.015 * r.normal();
    ultimos[j * 5 + (m.dia % 5)] = x;
    let s = 0;
    for (let q = 0; q < 5; q++) s += ultimos[j * 5 + q];
    m.ind[j * IND_N + IND.R1] = x; m.ind[j * IND_N + IND.R5] = s;
  }
  pasoModa(m);
  m.dia++;
}

export const azarDePrueba = (s) => new Azar().sembrar(s, 77);
export const mediaEntus = (m) => { let e = 0; for (let i = 0; i < m.N; i++) if (m.vivo[i]) e += m.entus[i]; return e / m.vivos; };
export const patrimonioTotal = (m) => { let w = 0; for (let i = 0; i < m.N; i++) if (m.vivo[i]) w += patrimonio(m, i); return w; };
