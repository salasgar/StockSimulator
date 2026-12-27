// TOCÓN (tarea 06): el banco cobra y paga una vez al mes, repartido por el id del inversor.
import { CTA, CONCEPTO, DIAS_MES, FUND, FUND_N, K } from '../contratos.js';
import { mover } from '../libro.js';
import { dotar } from '../mundo.js';

export { pasoRiesgos } from './riesgos.js';
export const PARAMETROS = [
  { clave: 'banco.interesDescubierto', nombre: 'Interés del descubierto', ayuda: 'Lo que se suma al tipo oficial cuando un inversor está en números rojos', defecto: 0.20, min: 0, max: 0.5, unidad: 'puntos', cambio: 'nada' },
  { clave: 'banco.sueldo', nombre: 'Sueldo', ayuda: 'Ingreso anual de cada inversor, en partes del nivel de vida L', defecto: 0.04, min: 0, max: 0.2, cambio: 'nada' },
  { clave: 'banco.gasto', nombre: 'Gasto', ayuda: 'Gasto fijo anual de cada inversor, en partes del nivel de vida L', defecto: 0.08, min: 0, max: 0.3, cambio: 'nada' },
];

/** Completa m.banca y dota la caja del banco cotizado (CTA.BANCO). */
export function crearBanco(m) {
  Object.assign(m.banca, {
    beneficio: 0,           // resultado acumulado desde su última publicación, céntimos: lo lee y lo pone a 0 empresas.js al publicar
    perdidas: 0,            // quebrantos acumulados (ruinas y quiebras); quien deja una deuda sin pagar suma aquí
    creditoInversores: 0,   // suma de saldos negativos de inversores
  });
  if (m.banco >= 0) dotar(m, CTA.BANCO, m.fund[m.banco * FUND_N + FUND.VC]);
}

export function pasoPagos(m) {
  const { saldo, macro, p } = m, turno = m.dia % DIAS_MES;
  const sueldo = Math.round(p['banco.sueldo'] * macro.L / 12), gasto = Math.round(p['banco.gasto'] * macro.L / 12);
  const rojo = macro.i + p['banco.interesDescubierto'];
  let credito = 0;
  for (let i = 0; i < m.N; i++) {
    if (!m.vivo[i]) continue;
    const c = K + i;
    if (m.idInv[i] % DIAS_MES === turno) {
      mover(m, CTA.REAL, c, sueldo, CONCEPTO.SUELDO);
      mover(m, c, CTA.REAL, gasto, CONCEPTO.GASTO);
      if (saldo[c] > 0) {
        const x = Math.floor(saldo[c] * macro.iDeposito / 12);
        mover(m, CTA.REAL, CTA.BANCO, x, CONCEPTO.PRESTAMO);     // el banco presta esos depósitos a la economía real
        mover(m, CTA.BANCO, c, x, CONCEPTO.INTERES_DEPOSITO);
      } else mover(m, c, CTA.BANCO, Math.floor(-saldo[c] * rojo / 12), CONCEPTO.INTERES_DESCUBIERTO);
    }
    if (saldo[c] < 0) credito -= saldo[c];
  }
  m.banca.creditoInversores = credito;
}
