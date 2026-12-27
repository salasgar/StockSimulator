// El banco cotizado: paga y cobra a los inversores (sueldo, gasto, intereses), presta a la economía real y cuida su capital.
// Su caja (CTA.BANCO) es su capital. Los préstamos (m.banca.prestamos) son un número: el dinero que los financia es el de los
// depósitos y, lo que falte o sobre, del resto del sistema financiero (CTA.REAL), al tipo de los depósitos.
import { CTA, CONCEPTO, DIAS_ANIO, DIAS_MES, DIAS_TRIM, FUND, FUND_N, IND, IND_N, K, SUCESO } from '../contratos.js';
import { mover, anotarSuceso } from '../libro.js';
import { dotar } from '../mundo.js';
import { apuntar, fotografiar } from './cuentas.js';
import { crearRiesgos } from './riesgos.js';

export { pasoRiesgos } from './riesgos.js';
export const PARAMETROS = [
  { clave: 'banco.interesDescubierto', nombre: 'Interés del descubierto', ayuda: 'Lo que se suma al tipo oficial cuando un inversor está en números rojos', defecto: 0.20, min: 0, max: 0.5, unidad: 'puntos', cambio: 'nada' },
  { clave: 'banco.sueldo', nombre: 'Sueldo', ayuda: 'Ingreso anual de cada inversor, en partes del nivel de vida L', defecto: 0.04, min: 0, max: 0.2, cambio: 'nada' },
  { clave: 'banco.gasto', nombre: 'Gasto', ayuda: 'Gasto fijo anual de cada inversor, en partes del nivel de vida L', defecto: 0.08, min: 0, max: 0.3, cambio: 'nada' },
  { clave: 'banco.fuga', nombre: 'Cómo se gasta', ayuda: 'Fija: todos el mismo sueldo y el mismo gasto. Proporcional: sin sueldo, y cada uno gasta esa misma diferencia, pero de SU patrimonio (control sin trampa de la pobreza)',
    defecto: 'fija', opciones: [{ valor: 'fija', nombre: 'Igual para todos' }, { valor: 'proporcional', nombre: 'Proporcional al patrimonio' }], cambio: 'nada', avanzado: true },
  { clave: 'banco.sueldoCiclico', nombre: 'Sueldo cíclico', ayuda: 'Cuánto cambia el sueldo con la economía: 1 = un 1 % por cada 1 % de brecha de producción', defecto: 0, min: 0, max: 10, cambio: 'nada', avanzado: true },
  { clave: 'banco.palanca', nombre: 'Préstamos del banco', ayuda: 'Préstamos en veces su capital al empezar; después crecen con el PIB', defecto: 8, min: 0, max: 20, cambio: 'reiniciar', avanzado: true },
  { clave: 'banco.margenPrestamo', nombre: 'Margen de los préstamos', ayuda: 'Lo que cobra a la economía real sobre el tipo oficial', defecto: 0.018, min: 0, max: 0.06, unidad: 'puntos', cambio: 'nada', avanzado: true },
  { clave: 'banco.costes', nombre: 'Costes del banco', ayuda: 'Al año, en partes de sus préstamos', defecto: 0.01, min: 0, max: 0.03, cambio: 'nada', avanzado: true },
  { clave: 'banco.costeOperar', nombre: 'Coste de cada operación', ayuda: 'Lo que le cuesta al banco tramitar la compraventa, en partes del importe negociado', defecto: 0.0003, min: 0, max: 0.02, cambio: 'nada', avanzado: true },
  { clave: 'banco.mora', nombre: 'Morosidad normal', ayuda: 'Parte de los préstamos que se pierde al año en tiempos normales', defecto: 0.004, min: 0, max: 0.05, cambio: 'nada', avanzado: true },
  { clave: 'banco.moraCiclo', nombre: 'Morosidad en recesión', ayuda: 'Lo que se añade por cada punto que la economía está por debajo de su nivel normal', defecto: 0.6, min: 0, max: 2, cambio: 'nada', avanzado: true },
  { clave: 'banco.impuesto', nombre: 'Impuesto del banco', ayuda: 'Parte del beneficio; las pérdidas se compensan con las ganancias siguientes', defecto: 0.25, min: 0, max: 0.6, cambio: 'nada', avanzado: true },
  { clave: 'banco.capitalMinimo', nombre: 'Capital mínimo', ayuda: 'Por debajo de esta parte del activo, el banco tiene que ampliar capital', defecto: 0.04, min: 0, max: 0.08, cambio: 'nada', avanzado: true },
];

/** Capital sobre activo con el que el banco está cómodo, y parte de su cartera que son préstamos a empresas cotizadas. */
const SOLVENCIA = 0.08, PARTE_EMPRESAS = 0.5;
const ANIOS_ESTADO = 2;

/** Completa m.banca y dota la caja del banco cotizado (CTA.BANCO). */
export function crearBanco(m) {
  const tiene = m.banco >= 0, capital = tiene ? Math.round(m.fund[m.banco * FUND_N + FUND.VC]) : 0;
  Object.assign(m.banca, {
    beneficio: 0,           // resultado neto desde su última publicación: lo lee y lo pone a 0 empresas.js al publicar
    perdidas: 0,            // quebrantos acumulados (ruinas y quiebras); quien deja una deuda sin pagar suma aquí
    creditoInversores: 0,   // suma de saldos negativos de inversores: creditoMargen + descubiertos
    creditoMargen: 0, descubiertos: 0, depositos: 0,
    prestamos0: capital * m.p['banco.palanca'], pib0: m.macro.pib,
    prestamos: capital * m.p['banco.palanca'],   // cartera propia: economía real y su parte de la deuda de las empresas
    parteEmpresas: 1,       // parte de la deuda de las empresas que es suya; el resto está repartida por el sistema financiero
    mes: 0, base: 0,        // resultado de este mes antes de impuestos; pérdidas por compensar (≤ 0)
    meses: new Float64Array(12),                 // resultado neto de los 12 últimos meses, del más viejo al más nuevo
    vetoDividendo: 0,       // 1 = le falta capital y no puede repartir (lo lee empresas.js)
    diasCorto: 0,           // sesiones seguidas por debajo del capital mínimo
    estadoVende: 0, rescates: 0,                 // acciones que vende el Estado al día; céntimos que ha puesto en total
    perdidasAntes: 0, cajaAntes: 0, emitidasAntes: 0,
  });
  crearRiesgos(m);
  if (tiene) { dotar(m, CTA.BANCO, capital); repartoEmpresas(m); }
  fotografiar(m);
}

export function pasoPagos(m) {
  cobrarEmpresas(m);
  pagosInversores(m);
  balance(m);
  if (m.dia % DIAS_MES === DIAS_MES - 1) cerrarMes(m);
  if (m.banco >= 0) capital(m);
}

/** Paso de una cantidad con signo entre el banco y la economía real; cuenta como resultado. */
function resultado(m, centimos, concepto) {
  const x = Math.round(centimos);
  if (x > 0) mover(m, CTA.REAL, CTA.BANCO, x, concepto); else mover(m, CTA.BANCO, CTA.REAL, -x, concepto);
  apuntar(m, x);
}

/** Intereses y quiebras de las empresas, que ya han pasado por la caja: aquí se reparte con los demás bancos lo que es suyo. */
function cobrarEmpresas(m) {
  const b = m.banca, ajeno = 1 - b.parteEmpresas, interes = m.flujo[CONCEPTO.INTERES_EMPRESA], perdido = b.perdidas - b.perdidasAntes;
  apuntar(m, interes - perdido);
  if (ajeno > 0) resultado(m, (perdido - interes) * ajeno, CONCEPTO.PRESTAMO);
}

/** Sueldo, gasto e intereses de los depósitos, una vez al mes (cada inversor en su día); los números rojos pagan cada día. */
function pagosInversores(m) {
  const { saldo, macro, p, lineaMargen, banca: b } = m, turno = m.dia % DIAS_MES, proporcional = p['banco.fuga'] === 'proporcional';
  const sueldo = Math.round(p['banco.sueldo'] * macro.L / 12 * Math.max(0, 1 + p['banco.sueldoCiclico'] * macro.y));
  const gasto = Math.round(p['banco.gasto'] * macro.L / 12), fuga = Math.max(0, p['banco.gasto'] - p['banco.sueldo']) / 12;
  const rojo = (macro.i + p['banco.interesDescubierto']) / DIAS_ANIO, margen = (macro.i + p['banco.interesMargen']) / DIAS_ANIO;
  let depositos = 0, deMargen = 0, descubiertos = 0;
  for (let i = 0; i < m.N; i++) {
    if (!m.vivo[i]) continue;
    const c = K + i;
    if (saldo[c] < 0) {
      const conMargen = Math.min(-saldo[c], lineaMargen[i]), sin = -saldo[c] - conMargen;
      const xm = Math.round(conMargen * margen), xd = Math.round(sin * rojo);
      mover(m, c, CTA.BANCO, xm, CONCEPTO.INTERES_MARGEN);
      mover(m, c, CTA.BANCO, xd, CONCEPTO.INTERES_DESCUBIERTO);
      apuntar(m, xm + xd);
    }
    if (m.idInv[i] % DIAS_MES === turno) {
      if (saldo[c] > 0) {
        const x = Math.floor(saldo[c] * macro.iDeposito / 12);
        mover(m, CTA.BANCO, c, x, CONCEPTO.INTERES_DEPOSITO);
        apuntar(m, -x);
      }
      if (proporcional) mover(m, c, CTA.REAL, Math.max(0, Math.round(fuga * m.patr[i])), CONCEPTO.GASTO);
      else {
        mover(m, CTA.REAL, c, sueldo, CONCEPTO.SUELDO);
        mover(m, c, CTA.REAL, gasto, CONCEPTO.GASTO);
      }
    }
    if (saldo[c] >= 0) depositos += saldo[c]; else {
      const conMargen = Math.min(-saldo[c], lineaMargen[i]);
      deMargen += conMargen; descubiertos -= saldo[c] + conMargen;
    }
  }
  b.depositos = depositos; b.creditoMargen = deMargen; b.descubiertos = descubiertos; b.creditoInversores = deMargen + descubiertos;
}

/** Un día de intereses, costes y morosidad de su cartera. */
function balance(m) {
  const { macro, p, banca: b, precio, mercado } = m, caja = m.saldo[CTA.BANCO];
  const deReal = b.prestamos - repartoEmpresas(m);
  resultado(m, deReal * (macro.i + p['banco.margenPrestamo']) / DIAS_ANIO, CONCEPTO.PRESTAMO);
  // lo que le sobra de depósitos lo coloca, y lo que le falta lo pide, al mismo tipo que paga por ellos
  resultado(m, (b.depositos + caja - b.prestamos - b.creditoInversores) * macro.iDeposito / DIAS_ANIO, CONCEPTO.PRESTAMO);
  resultado(m, -deReal * (p['banco.mora'] + p['banco.moraCiclo'] * Math.max(0, -macro.y)) / DIAS_ANIO, CONCEPTO.MOROSIDAD);
  let negociado = 0;
  for (let j = 0; j < m.M; j++) if (m.viva[j]) negociado += mercado.volumen[j] * precio[j];     // lo de ayer
  resultado(m, -b.prestamos * p['banco.costes'] / DIAS_ANIO - negociado * p['banco.costeOperar'], CONCEPTO.OTROS);
  const quiere = Math.min(b.prestamos0 * macro.pib / b.pib0, Math.max(0, m.saldo[CTA.BANCO]) / SOLVENCIA);
  b.prestamos += (quiere - b.prestamos) / DIAS_ANIO;            // los préstamos no se dan ni se cancelan de un día para otro
}

/** Deuda de las empresas que está en la cartera del banco, como mucho la mitad de ella. Actualiza parteEmpresas. */
function repartoEmpresas(m) {
  const { fund, banca: b } = m;
  let deuda = 0;
  for (let j = 0; j < m.M; j++) if (m.viva[j] && j !== m.banco) deuda += fund[j * FUND_N + FUND.DEUDA];
  b.parteEmpresas = deuda > 0 ? Math.min(1, PARTE_EMPRESAS * b.prestamos / deuda) : 1;
  return deuda * b.parteEmpresas;
}

/** Fin de mes: el impuesto, con las pérdidas de meses anteriores compensadas. */
function cerrarMes(m) {
  const b = m.banca, bruto = b.mes;
  b.base += bruto;
  if (b.base > 0) {
    const x = Math.round(b.base * m.p['banco.impuesto']);
    mover(m, CTA.BANCO, CTA.REAL, x, CONCEPTO.IMPUESTO);
    apuntar(m, -x);
    b.base = 0;
  }
  b.meses.copyWithin(0, 1);
  b.meses[11] = b.mes;
  b.mes = 0;
}

/** Capital del banco: recompra acciones si le sobra, amplía si le falta y, si el mercado no se lo da, lo pone el Estado. */
function capital(m) {
  const { banca: b, econ, precio, emitidas, pos, A } = m, j = m.banco, caja = m.saldo[CTA.BANCO], p = precio[j];
  const activo = b.prestamos + b.creditoInversores, ratio = activo > 0 ? caja / activo : 1, minimo = m.p['banco.capitalMinimo'];
  const alDia = Math.floor(0.1 * (m.ind[j * IND_N + IND.VOLUMEN63] || 0));
  const comodo = Math.max(b.prestamos0 * m.macro.pib / b.pib0 / Math.max(1, m.p['banco.palanca']), SOLVENCIA * activo);
  m.fund[j * FUND_N + FUND.VC] = caja;
  b.vetoDividendo = ratio < (minimo + SOLVENCIA) / 2 ? 1 : 0;
  econ.ampliacionQ[j] = 0; econ.ampliacionLim[j] = 0;
  econ.recompraQ[j] = caja > 1.25 * comodo ? Math.min(alDia, Math.floor((caja - 1.25 * comodo) / p)) : 0;
  b.diasCorto = caja < 0 || ratio < minimo ? b.diasCorto + 1 : 0;
  const tiene = pos[CTA.REAL * A + j];
  econ.opvQ[j] = b.diasCorto ? 0 : Math.min(tiene, b.estadoVende);
  if (!b.diasCorto) return;
  const falta = Math.max(1, Math.ceil(SOLVENCIA * activo - caja));
  if (caja >= 0 && b.diasCorto <= DIAS_TRIM) {
    econ.ampliacionQ[j] = Math.min(Math.ceil(falta / p), Math.max(1, alDia, Math.floor(0.002 * emitidas[j])));
    return;
  }
  const n = Math.min(Math.ceil(falta / p), Math.max(0, 1e9 - emitidas[j]));     // las posiciones son enteros de 32 bits
  mover(m, CTA.REAL, CTA.BANCO, n * p, CONCEPTO.AMPLIACION);
  if (n * p < falta) mover(m, CTA.REAL, CTA.BANCO, falta - n * p, CONCEPTO.RESCATE);
  emitidas[j] += n; pos[CTA.REAL * A + j] += n;
  b.estadoVende = Math.ceil((tiene + n) / (ANIOS_ESTADO * DIAS_ANIO));
  b.rescates += Math.max(falta, n * p); b.diasCorto = 0;
  anotarSuceso(m, SUCESO.RESCATE, { empresa: m.idEmp[j], casilla: j, valor: Math.max(falta, n * p), quien: 'estado' });
}
