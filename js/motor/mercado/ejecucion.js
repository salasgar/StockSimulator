// De pesos deseados a órdenes. Es igual para todas las estrategias. Lo que una estrategia decide se apunta en una lista de
// encargos en curso (m.mercado.curso), y cada día cada encargo manda al mercado el trozo que cabe: ninguna orden pasa del 10 %
// del volumen medio, y las compras llegan hasta donde alcanza la caja (lo vendido hoy se gasta mañana).
import { K, GEN, GEN_N, MOTIVO, IND, IND_N, USO } from '../contratos.js';
import { exp, ln } from '../mates.js';
import { azarInversor } from '../azar.js';
import { anadirOrden } from '../libro.js';
import { estrategiaDe, apalancamientoDe, esFondo } from '../mundo.js';
import { horquilla } from './liquidacion.js';
import { segunNoticia, precioDeHoy } from './opinion.js';

export const PARAMETROS = [
  { clave: 'ejecucion.vigencia', nombre: 'Vida de un encargo', ayuda: 'Sesiones que un inversor insiste en lo que decidió, si no lo ha conseguido (1 = solo ese día)', defecto: 21, min: 1, max: 252, entero: true, cambio: 'nada', avanzado: true },
  { clave: 'ejecucion.parteVolumen', nombre: 'Tope de una orden', ayuda: 'Parte del volumen medio diario que puede pedir un inversor en un día', defecto: 0.5, min: 0.01, max: 1, cambio: 'nada', avanzado: true },
  { clave: 'ejecucion.maxAccionista', nombre: 'Tope de accionista', ayuda: 'Parte máxima de una empresa que puede tener un inversor', defecto: 0.05, min: 0.005, max: 1, cambio: 'nada', avanzado: true },
  { clave: 'ejecucion.limitadas', nombre: 'Órdenes limitadas de reajuste', ayuda: 'Quien revisa su cartera y la deja como está, deja puestas órdenes para vender un poco si sube y comprar un poco si baja', defecto: false, cambio: 'nada' },
  { clave: 'ejecucion.colaPrisa', nombre: 'Cola de la prisa', ayuda: 'Exponente del sorteo de Pareto de la prisa de cada orden: cuanto más bajo, más órdenes muy impacientes', defecto: 1.5, min: 1, max: 20, cambio: 'nada', avanzado: true },
];
const REAJUSTE_MIN = 0.02, REAJUSTE_MAX = 0.2, PRISA_MAX = 0.22, SUELO_VOLUMEN = 0.0002, TODO = -Infinity;

/**
 * Encargo e: inversor i (con su id), activo a (con el id de su empresa), resto en céntimos (> 0 comprar; −Infinity, vender todo),
 * límite de precio y prisa δ. El límite se pone al decidir y NO persigue al precio: quien quiso comprar a 10 no paga 12 una
 * semana después sin volver a pensarlo. Las ventas obligadas (stop, gastos) sí lo persiguen.
 */
export function crearEjecucion(m) {
  m.mercado.curso = nuevoCurso(512);
  m.mercado.cierre = m.precio.slice();      // último cierre, para notar los splits (que cambian m.precio entre un día y otro)
}
function nuevoCurso(cap) {
  return { n: 0, cap, i: new Int32Array(cap), id: new Int32Array(cap), a: new Int32Array(cap), idEmp: new Int32Array(cap), dia: new Int32Array(cap),
    resto: new Float64Array(cap), limite: new Float64Array(cap), delta: new Float64Array(cap), motivo: new Uint8Array(cap), orden: new Int32Array(cap) };
}
const CAMPOS = ['i', 'id', 'a', 'idEmp', 'dia', 'resto', 'limite', 'delta', 'motivo', 'orden'];

/**
 * Borradores de hoy: gastado[i], céntimos ya pedidos; tocado[i], 0 = no ha decidido, 1 = de nuevo todo, 2 + a = solo el activo a. Y, por inversor y
 * activo, con el día en que se apuntó (+ 1): lo que le queda por comprar (falta) y si su estrategia ha dicho hoy que no lo toca (sigue).
 */
export function abrirEjecucion(m) {
  const t = m.tmp.ejecucion || (m.tmp.ejecucion = { gastado: new Float64Array(m.N), tocado: new Int32Array(m.N), listo: new Uint8Array(m.A), forzado: new Uint8Array(m.N),
    falta: new Float64Array(m.N * m.A), diaFalta: new Int32Array(m.N * m.A), sigue: new Int32Array(m.N * m.A) });
  t.gastado.fill(0); t.tocado.fill(0); t.forzado.fill(0);
  const c = m.mercado.curso;
  for (let e = 0; e < c.n; e++) if (c.resto[e] > 0 && m.idInv[c.i[e]] === c.id[e]) { const x = c.i[e] * m.A + c.a[e]; t.falta[x] = c.resto[e]; t.diaFalta[x] = m.dia + 1; }
  const l = m.libro;                                // a estas horas solo hay órdenes forzosas del banco
  for (let o = 0; o < l.n; o++) if (l.t[o] >= K && l.t[o] < K + m.N) t.forzado[l.t[o] - K] = 1;
  return t;
}

/** Céntimos de a que el inversor i tenía aún por comprar al empezar el día. */
export function porComprar(m, i, a) { const t = m.tmp.ejecucion, x = i * m.A + a; return t && t.diaFalta[x] === m.dia + 1 ? t.falta[x] : 0; }

function encargar(m, i, a, resto, motivo, limite, delta = 0) {
  let c = m.mercado.curso;
  if (c.n === c.cap) {
    const g = nuevoCurso(2 * c.cap);
    for (const k of CAMPOS) g[k].set(c[k]);
    g.n = c.n;
    c = m.mercado.curso = g;
  }
  const e = c.n++;
  c.i[e] = i; c.id[e] = m.idInv[i]; c.a[e] = a; c.idEmp[e] = a < m.M ? m.idEmp[a] : -1; c.dia[e] = m.dia;
  c.resto[e] = resto; c.motivo[e] = motivo; c.orden[e] = -1; c.delta[e] = delta;
  c.limite[e] = limite > 0 ? limite : 0;             // el del día y la prisa los pone enviar()
}

/** Céntimos que el inversor quiere tener siempre en efectivo; con derivados, también su garantía y lo que haya pedido. */
function reservaDe(m, i) { return m.genes[i * GEN_N + GEN.colchon] * m.p['banco.gasto'] * m.macro.L / 12 + (m.deriv ? m.deriv.bloqueo[i] + m.deriv.aparta[i] : 0); }

/**
 * Convierte salida.peso en encargos, que sustituyen a los que tuviera. solo ≥ 0: solo mira ese activo (le ha llamado la atención)
 * y lo demás sigue como estaba. «No lo toco» (NaN) no es «ya no lo quiero»: lo que estuviera a medio comprar, sigue.
 * Lo que no llega a la tolerancia no se opera: la común (gen `banda`, en partes de una posición) o, si la estrategia tiene regla propia de
 * reajuste, la suya: `tolerancia(yo)`, en partes del dinero invertible (0 = hace siempre lo que dice).
 */
export function pesosAEncargos(m, i, yo, salida, solo = -1) {
  const { A, M } = m, { gc } = yo, { peso, motivo } = salida, est = estrategiaDe(m, m.estr[i]), t = m.tmp.ejecucion, sinStops = m.p['contrafactual.anularStops'] === true, limitadas = m.p['ejecucion.limitadas'];
  const reserva = reservaDe(m, i), enOpciones = m.deriv ? Math.max(0, m.deriv.valor[i]) : 0, invertible = Math.max(0, yo.patrimonio - reserva - enOpciones), minimo = (est.tolerancia ? est.tolerancia(yo) : gc.banda * tipica(m, yo, peso)) * invertible;
  t.tocado[i] = solo < 0 ? 1 : 2 + solo;
  let vende = 0;
  for (let a = solo < 0 ? 0 : solo, fin = solo < 0 ? A : solo + 1; a < fin; a++) {
    const w = peso[a];
    if (w !== w && est.matizable) t.sigue[i * A + a] = m.dia + 1;   // las demás no revisan con prisas: rehacen su encargo entero en cada revisión
    if (w !== w || (a < M && !m.viva[a])) continue;
    const tiene = yo.acciones[a] * m.precio[a], dif = w * invertible - tiene;
    if (!(w > 0)) { if (tiene > 0 && !(sinStops && motivo[a] === MOTIVO.STOP)) { encargar(m, i, a, TODO, porQue(salida, a, -1, false), 0); vende += tiene; } continue; }
    if (dif > minimo) encargar(m, i, a, dif, porQue(salida, a, 1, tiene > 0), salida.limite[a]);
    else if (dif < -minimo && !(sinStops && motivo[a] === MOTIVO.STOP)) { encargar(m, i, a, dif, porQue(salida, a, -1, true), 0); vende -= dif; }
    else if (limitadas && tiene > 0 && a < M) dejarLimitadas(m, i, a, tiene, minimo / tiene);
  }
  if (solo >= 0) return;
  const mes = m.p['banco.gasto'] * m.macro.L / 12, saldo = m.saldo[K + i], caja = saldo + m.lineaMargen[i];
  // quien invierte a crédito porque quiere no vende para rehacer el colchón entero (lo volvería a pedir mañana): solo para el gasto del mes
  const meta = saldo < 0 && apalancamientoDe(m, i) > 1 ? Math.min(mes, reserva) : reserva;
  if (caja < mes && meta - caja > vende) venderParaGastos(m, i, yo, salida, meta - caja - vende, invertible);
}
/** Lo que pesa de media una posición de la cartera deseada: la banda se mide sobre eso, tenga una (un fondo), n o las que salgan. */
function tipica(m, yo, peso) {
  let n = 0, suma = 0;
  for (let a = 0; a < m.A; a++) {
    if (a < m.M && !m.viva[a]) continue;
    const w = peso[a] === peso[a] ? peso[a] : yo.peso[a];
    if (w > 0) { suma += w; n++; }
  }
  return n > 0 ? suma / n : 0;
}
/**
 * La posición está bien al precio de hoy, pero dejaría de estarlo si el precio se moviera más de su tolerancia b. Lo deja dicho:
 * vende si sube más de b (lo que sobraría) y compra si baja más de b (lo que faltaría). Es lo mismo que haría en la próxima revisión.
 */
function dejarLimitadas(m, i, a, tiene, tolerancia) {
  if (tolerancia > REAJUSTE_MAX) return;
  const b = Math.max(REAJUSTE_MIN, tolerancia), p = m.precio[a];
  encargar(m, i, a, -2 * b * tiene, MOTIVO.REBALANCEO, p * (1 + b), b);
  encargar(m, i, a, 2 * b * tiene, MOTIVO.REBALANCEO, p * (1 - b), b);
}
/** El motivo que da la estrategia; si no da ninguno: la moda, si es la que manda en ese sentido, o ajustar algo que ya tenía. */
function porQue(salida, a, signo, sigue) {
  if (salida.motivo[a] !== MOTIVO.SENAL) return salida.motivo[a];
  return salida.moda === signo ? MOTIVO.MODA : sigue ? MOTIVO.REBALANCEO : MOTIVO.SENAL;
}

/** No llega al gasto del mes: vende lo que su estrategia menos quiere (menor peso deseado − peso actual) hasta reponer el colchón. */
function venderParaGastos(m, i, yo, salida, falta, invertible) {
  const { peso } = salida, listo = m.tmp.ejecucion.listo.fill(0);
  while (falta > 0) {
    let peor = -1, menos = Infinity, valor = 0;
    for (let a = 0; a < m.A; a++) {
      const v = yo.acciones[a] * m.precio[a], w = peso[a];
      if (!(v > 0) || listo[a] || w <= 0) continue;            // lo de peso 0 ya se vende entero
      const x = w === w ? Math.min(0, w * invertible - v) : 0;   // «no lo toco» = lo quiere como está
      const queda = v + x, orden = x / yo.patrimonio;
      if (orden < menos || (orden === menos && queda > valor)) { peor = a; menos = orden; valor = queda; }
    }
    if (peor < 0) return;
    listo[peor] = 1;
    if (!(valor > 0)) continue;
    encargar(m, i, peor, valor <= falta ? TODO : -falta, MOTIVO.GASTO, 0);
    falta -= valor;
  }
}

/** Manda al mercado el trozo de hoy de todos los encargos vigentes y olvida los demás. */
export function enviarEncargos(m) {
  const c = m.mercado.curso, t = m.tmp.ejecucion, vida = m.p['ejecucion.vigencia'], limitadas = m.p['ejecucion.limitadas'], sinFomo = m.p['contrafactual.pararFomo'] === true;
  let n = 0;
  for (let e = 0; e < c.n; e++) {
    const i = c.i[e], a = c.a[e], toca = t.tocado[i];
    if (!m.vivo[i] || m.idInv[i] !== c.id[e] || m.embargado[i]) continue;
    if (m.dia - c.dia[e] >= vida) {
      // quien no se deja llevar por nada sigue queriendo lo mismo hasta su próxima revisión: renueva el encargo al precio de hoy
      // (las limitadas de reajuste, no: solo tenían sentido a su precio)
      if (vida === 1 || estrategiaDe(m, m.estr[i]).matizable || toca !== 0 || (limitadas && c.motivo[e] === MOTIVO.REBALANCEO)) continue;
      c.dia[e] = m.dia; c.limite[e] = 0; c.delta[e] = 0;
    }
    const hoy = c.dia[e] === m.dia;
    if (sinFomo && estrategiaDe(m, m.estr[i]).id === 'fomo') continue;
    if (a < m.M && (!m.viva[a] || m.idEmp[a] !== c.idEmp[e])) continue;
    if (!hoy && (toca === 1 || toca === 2 + a) && !(c.resto[e] > 0 && t.sigue[i * m.A + a] === m.dia + 1)) continue;
    if (n !== e) for (const k of CAMPOS) c[k][n] = c[k][e];
    if (!hoy && m.precio[a] !== m.mercado.cierre[a]) c.limite[n] *= m.precio[a] / m.mercado.cierre[a];
    if (!hoy) c.limite[n] *= segunNoticia(m, i, a);
    c.orden[n] = -1;
    n++;
  }
  c.n = n;
  // cada tramo seguido del mismo inversor se manda de una vez; los de hoy van al final de la lista
  for (let e = 0; e < n;) {
    let fin = e + 1;
    while (fin < n && c.i[fin] === c.i[e]) fin++;
    if (!t.forzado[c.i[e]]) enviar(m, c, t, c.i[e], e, fin);
    e = fin;
  }
}

function enviar(m, c, t, i, ini, fin) {
  const { A, M, precio, pos } = m, cuenta = K + i, b = cuenta * A, r = azarInversor(m, m.idInv[i], USO.EJECUTAR);
  const prisa = m.genes[i * GEN_N + GEN.prisa], cola = -1 / m.p['ejecucion.colaPrisa'], maxAccionista = m.p['ejecucion.maxAccionista'];
  let pide = 0, espera = 0;
  for (let e = ini; e < fin; e++) {
    const a = c.a[e], p = precio[a], u = r.uniforme(), vende = c.resto[e] < 0;
    if (c.delta[e] === 0 || c.motivo[e] === MOTIVO.STOP || c.motivo[e] === MOTIVO.GASTO) {
      const d = c.delta[e] = Math.min(PRISA_MAX, prisa * exp(cola * ln(u)));
      const hoy = precioDeHoy(m, i, a, t.tocado[i] === 2 + a);
      c.limite[e] = vende ? hoy * (1 - d) : c.limite[e] > 0 ? Math.min(c.limite[e], hoy * (1 + d)) : hoy * (1 + d);
    }
    if (vende) {
      const q = Math.min(pos[b + a], c.resto[e] === TODO ? Infinity : Math.ceil(-c.resto[e] / p), tope(m, a));
      if (q > 0) c.orden[e] = anadirOrden(m, cuenta, a, -q, c.limite[e], c.delta[e], c.motivo[e]);
    } else if (c.limite[e] >= p) pide += comprable(m, a, b, c.resto[e], maxAccionista) * coste(m, a, c.limite[e]);
    else espera += comprable(m, a, b, c.resto[e], maxAccionista) * coste(m, a, c.limite[e]);
  }
  // primero, lo que se puede comprar ya; las que esperan a que baje, con lo que quede
  const caja = m.saldo[cuenta] + m.lineaMargen[i] - reservaDe(m, i) - t.gastado[i];
  if (!(caja > 0) || !(pide + espera > 0)) return;
  const f = pide > 0 ? Math.min(1, caja / pide) : 0, g = espera > 0 ? Math.min(1, (caja - f * pide) / espera) : 0;
  for (let e = ini; e < fin; e++) {
    if (!(c.resto[e] > 0)) continue;
    const a = c.a[e], p = precio[a], parte = c.limite[e] >= p ? f : g, q = Math.floor(parte * comprable(m, a, b, c.resto[e], maxAccionista) / p);
    if (!(q > 0)) continue;
    c.orden[e] = anadirOrden(m, cuenta, a, q, c.limite[e], c.delta[e], c.motivo[e]);
    t.gastado[i] += q * p * coste(m, a, c.limite[e]);
  }
}
/** Lo que puede costar, por céntimo de hoy: hasta el límite, más comisión y horquilla (la del metal es la suya: la del creador lee creador.sigma, que es de las empresas). */
function coste(m, a, limite) { return esFondo(m, a) ? 1 : limite / m.precio[a] * (1.0005 + m.p['mercado.comision'] + (a < m.M ? horquilla(m, a) : m.p['metales.horquilla'])); }
/** Céntimos que puede pedir hoy: el resto, sin pasar del tope del volumen ni del tope de accionista (el metal, sin tope de volumen pero con el de accionista). */
function comprable(m, a, b, resto, maxAccionista) {
  if (esFondo(m, a)) return resto;
  return Math.max(0, Math.min(resto, m.precio[a] * Math.min(tope(m, a), Math.floor(maxAccionista * m.emitidas[a]) - m.pos[b + a])));
}
/** Acciones que caben en una orden. Los fondos y los metales no tienen tope: siempre hay participaciones, y fuera siempre tiene metal. */
export function tope(m, a, parte = m.p['ejecucion.parteVolumen']) {
  return a >= m.M ? Infinity : Math.max(1, Math.floor(parte * m.ind[a * IND_N + IND.VOLUMEN63]) || 0, Math.floor(SUELO_VOLUMEN * m.emitidas[a]));
}

/** Después de las subastas y de los fondos: descuenta lo ejecutado y olvida los encargos cumplidos. */
export function anotarEjecuciones(m) {
  const c = m.mercado.curso, l = m.libro;
  let n = 0;
  for (let e = 0; e < c.n; e++) {
    const a = c.a[e], p = m.precio[a], hecho = c.orden[e] >= 0 ? l.ejec[c.orden[e]] * p : 0;
    let resto = c.resto[e];
    if (resto !== TODO) resto -= hecho;
    if (resto === TODO ? m.pos[(K + c.i[e]) * m.A + a] === 0 : c.resto[e] > 0 ? resto < p : resto > -p) continue;
    if (n !== e) for (const k of CAMPOS) c[k][n] = c[k][e];
    c.resto[n] = resto; c.orden[n] = -1;
    n++;
  }
  c.n = n;
  m.mercado.cierre.set(m.precio);
}
