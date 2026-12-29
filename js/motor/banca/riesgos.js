// Riesgos de los inversores endeudados: línea de margen, llamadas de margen, recorte del crédito, descubierto y embargo.
// m.embargado[i]: 0 libre, 1 embargo por descubierto, 2 llamada de margen. Con 1 o 2 el inversor no decide: vende el banco.
import { CTA, CONCEPTO, IND, IND_N, K, MOTIVO, SUCESO } from '../contratos.js';
import { mover, anadirOrden, anotarSuceso } from '../libro.js';
import { estrategiaDe, riesgoTotal, apalancamientoDe, sembrarDeuda, todosSeEndeudan, esMetal } from '../mundo.js';
import { apuntar, fotografiar } from './cuentas.js';

const conCredito = (p) => p['banco.margen'] !== false;

export const PARAMETROS = [
  // true y false son los valores de cuando era un interruptor: los enlaces y los experimentos de antes siguen diciendo lo mismo
  { clave: 'banco.margen', nombre: 'Quién puede endeudarse para invertir', ayuda: 'Con «Todos», cada uno sigue su estrategia y además lleva un rasgo que dice cuánto quiere endeudarse. Una parte empieza sin querer nada (de fábrica, la mitad); se hereda con pequeños cambios',
    defecto: true, opciones: [{ valor: false, nombre: 'Nadie' }, { valor: true, nombre: 'Solo la estrategia Apalancado' }, { valor: 'todos', nombre: 'Todos' }], cambio: 'nada', grupo: 'apalancamiento', aLaVista: true },
  { clave: 'banco.apalancamiento', nombre: 'Apalancamiento máximo', ayuda: 'Cartera, en veces el patrimonio, que deja tener el banco al comprar a crédito: con 2, por cada euro tuyo te presta otro', defecto: 2, min: 1, max: 10, unidad: 'veces', cambio: 'nada', grupo: 'apalancamiento', visible: conCredito },
  { clave: 'banco.parteDeuda', nombre: 'Parte que quiere endeudarse', ayuda: 'Con «Todos»: parte de los inversores que empieza queriendo deuda. Los demás empiezan sin querer nada, y el rasgo se hereda con pequeños cambios', defecto: 0.5, min: 0, max: 1, cambio: 'nada', avanzado: true, grupo: 'apalancamiento', visible: (p) => p['banco.margen'] === 'todos' },
  { clave: 'banco.interesMargen', nombre: 'Interés del crédito para comprar', ayuda: 'Lo que se suma al tipo oficial', defecto: 0.025, min: 0, max: 0.2, unidad: 'puntos', cambio: 'nada', avanzado: true, grupo: 'apalancamiento', visible: conCredito },
  { clave: 'banco.mantenimiento', nombre: 'Garantía mínima', ayuda: 'Si el patrimonio baja de esta parte de la cartera, el banco vende (llamada de margen). 0 = nunca. Vale para un máximo de 2 veces; con uno mayor se rebaja en proporción (con 10, a la quinta parte)', defecto: 0.30, min: 0, max: 0.6, cambio: 'nada', grupo: 'apalancamiento', visible: conCredito },
  { clave: 'banco.restitucion', nombre: 'Garantía tras la llamada', ayuda: 'El banco vende hasta que el patrimonio vuelve a ser esta parte de la cartera. Se rebaja igual que la garantía mínima', defecto: 0.45, min: 0.05, max: 0.9, cambio: 'nada', avanzado: true, grupo: 'apalancamiento', visible: conCredito },
  { clave: 'banco.topeCreditoBolsa', nombre: 'Tope del crédito (bolsa)', ayuda: 'Todo lo que presta el banco para comprar, en partes de lo que vale la bolsa. Si todos pueden endeudarse, este tope y el siguiente son los que mandan: para ver una bolsa muy endeudada hay que subir los dos', defecto: 0.03, min: 0, max: 0.5, cambio: 'nada', grupo: 'apalancamiento', visible: conCredito },
  { clave: 'banco.topeCreditoCapital', nombre: 'Tope del crédito (banco)', ayuda: 'Todo lo que presta el banco para comprar, en veces su capital: si pierde dinero, recorta el crédito y obliga a vender', defecto: 1, min: 0, max: 10, cambio: 'nada', grupo: 'apalancamiento', visible: conCredito },
  { clave: 'banco.plazoEmbargo', nombre: 'Plazo del embargo', ayuda: 'Sesiones seguidas en descubierto que aguanta el banco antes de embargar', defecto: 63, min: 1, max: 504, entero: true, unidad: 'sesiones', cambio: 'nada' },
  { clave: 'banco.costasEmbargo', nombre: 'Costas del embargo', ayuda: 'Parte de la deuda que se añade al embargar', defecto: 0.03, min: 0, max: 0.2, cambio: 'nada', avanzado: true },
];

const EMBARGO = 1, LLAMADA = 2;
/** Una orden forzosa acepta hasta un 15 % por debajo del cierre de ayer. Parte del volumen medio que vende al día. */
const SUELO = 0.85, DELTA = 0.05, RITMO_EMBARGO = 0.1, RITMO_MARGEN = 0.5;
/** El embargo vende hasta 1,1 veces la deuda; el crédito se recorta cuando se pasa un 10 % del tope. */
const SOBRANTE = 0.1, HOLGURA = 1.1;
/** La llamada apunta un poco más arriba: si no, el interés de cada día la dejaría siempre a falta de un pelo. */
const PIZCA = 0.005;

export function crearRiesgos(m) {
  m.banca.topeCredito = 0;                         // crédito total para comprar que el banco está dispuesto a dar hoy
  m.banca.deudaEmbargo = new Float64Array(m.N);    // deuda al empezar el embargo (solo vale si embargado = 1)
}

export function pasoRiesgos(m) {
  concederMargen(m);
  descubiertos(m);
  if (m.deriv) camaraDeDerivados(m);
  fotografiar(m);
}

/**
 * Línea de margen: la deuda que ya tiene, más lo que aún podría pedir (patrimonio × (apalancamiento − 1)) mientras quede tope.
 * La deuda con garantía suficiente no pasa nunca a descubierto; la que no la tiene dispara la llamada de margen. A quien se endeuda por su rasgo se le
 * reserva lo que él quiere, no el máximo: así el tope se reparte entre lo que de verdad se pide.
 */
function concederMargen(m) {
  const { saldo, lineaMargen, embargado, p, banca: b, tmp } = m, abierto = p['banco.margen'], congelado = p['contrafactual.congelarCredito'];
  const maximo = p['banco.apalancamiento'], todos = todosSeEndeudan(m);
  // las garantías están puestas para 2×; con un máximo mayor quien pidiera el máximo nacería ya con la llamada: se rebajan en proporción
  const rebaja = Math.min(1, 2 / maximo), minima = p['banco.mantenimiento'] * rebaja, vuelta = Math.max(minima, p['banco.restitucion'] * rebaja);
  b.topeCredito = Math.floor(Math.min(p['banco.topeCreditoBolsa'] * m.mercado.capitalizacion, p['banco.topeCreditoCapital'] * Math.max(0, saldo[CTA.BANCO])));
  const quien = tmp.margen || (tmp.margen = new Int32Array(m.N)), nuevo = tmp.margenNuevo || (tmp.margenNuevo = new Float64Array(m.N));
  let n = 0, debido = 0, pedido = 0;
  for (let i = 0; i < m.N; i++) {
    if (!m.vivo[i]) continue;
    if (todos) sembrarDeuda(m, i);
    const porRegla = abierto && estrategiaDe(m, m.estr[i]).apalanca === true, veces = porRegla ? maximo : apalancamientoDe(m, i), usa = porRegla || veces > 1;
    if ((!usa && lineaMargen[i] === 0) || embargado[i] === EMBARGO) { lineaMargen[i] = 0; if (embargado[i] === LLAMADA) embargado[i] = 0; continue; }
    const { deuda, expuesto, neto, vendible, prestable } = riesgoTotal(m, i);
    const cabe = usa && prestable > 0 ? Math.floor(prestable * (veces - 1)) : 0;
    let linea = !usa ? Math.min(lineaMargen[i], deuda) : lineaMargen[i] > 0 || deuda <= cabe ? deuda : 0;
    if (vendible === 0) linea = 0;                  // sin garantía no hay crédito
    if (congelado || linea === 0) { if (embargado[i] === LLAMADA) embargado[i] = 0; }
    else if (embargado[i] === LLAMADA) { if (neto >= vuelta * expuesto) embargado[i] = 0; }
    else if (neto < minima * expuesto) {
      embargado[i] = LLAMADA;
      anotarSuceso(m, SUCESO.MARGEN, { inversor: m.idInv[i], valor: deuda });
    }
    if (embargado[i] === LLAMADA) {                  // sus contratos se cierran hoy en la cámara; en la bolsa, solo el resto
      const falta = (neto > 0 ? expuesto - neto / (vuelta + PIZCA) : expuesto) - (expuesto - vendible);
      if (falta > 0) vender(m, i, falta, RITMO_MARGEN, MOTIVO.MARGEN);
    }
    lineaMargen[i] = linea;
    nuevo[i] = congelado || embargado[i] || vendible === 0 && deuda > 0 ? 0 : Math.max(0, cabe - deuda);
    quien[n++] = i; debido += linea; pedido += nuevo[i];
  }
  const parte = pedido > 0 ? Math.min(1, Math.max(0, b.topeCredito - debido) / pedido) : 0;
  const recorte = !congelado && debido > HOLGURA * b.topeCredito ? 1 - b.topeCredito / debido : 0;
  for (let k = 0; k < n; k++) {
    const i = quien[k];
    if (recorte > 0 && !embargado[i] && lineaMargen[i] > 0) vender(m, i, lineaMargen[i] * recorte, RITMO_MARGEN, MOTIVO.MARGEN);
    lineaMargen[i] += Math.floor(nuevo[i] * parte);
  }
}

/**
 * Con derivados: al embargado o llamado por el banco se le cierran hoy todos los contratos; y a quien no le llega el efectivo para lo que debe a la cámara o
 * para su garantía se le venden acciones, que las liquidaciones se pagan en dinero.
 */
function camaraDeDerivados(m) {
  const { debe, bloqueo, cuantos, cierra } = m.deriv;
  for (let i = 0; i < m.N; i++) {
    if (!m.vivo[i] || (cuantos[i] === 0 && debe[i] === 0)) continue;
    if (m.embargado[i]) { cierra[i] = 1; continue; }
    const falta = debe[i] + (bloqueo[i] > 0 ? Math.max(0, bloqueo[i] - m.saldo[K + i]) : 0);
    if (falta > 0) vender(m, i, falta, RITMO_MARGEN, MOTIVO.MARGEN);
  }
}

/** Cuenta los días en números rojos sin crédito que los cubra y, pasado el plazo, embarga. */
function descubiertos(m) {
  const { saldo, embargado, diasRojo, lineaMargen, p, banca: b } = m, plazo = p['banco.plazoEmbargo'];
  for (let i = 0; i < m.N; i++) {
    if (!m.vivo[i]) continue;
    const s = saldo[K + i];
    diasRojo[i] = s < -lineaMargen[i] ? diasRojo[i] + 1 : 0;
    if (embargado[i] === EMBARGO) {
      if (s >= SOBRANTE * b.deudaEmbargo[i]) { embargado[i] = 0; continue; }
    } else if (diasRojo[i] > plazo && !embargado[i]) {
      embargado[i] = EMBARGO;
      b.deudaEmbargo[i] = -s;
      const costas = Math.round(-s * p['banco.costasEmbargo']);
      mover(m, K + i, CTA.BANCO, costas, CONCEPTO.EMBARGO);
      apuntar(m, costas);
      anotarSuceso(m, SUCESO.EMBARGO, { inversor: m.idInv[i], valor: -s });
    } else continue;
    const vendido = vender(m, i, SOBRANTE * b.deudaEmbargo[i] - saldo[K + i], RITMO_EMBARGO, MOTIVO.EMBARGO);
    if (vendido === 0 && s >= 0) embargado[i] = 0;                // no queda nada que vender, pero la deuda está pagada
  }
}

/**
 * Órdenes forzosas por valor de `falta` céntimos, de lo más líquido a lo menos (los fondos y el metal, primero; con metales.ventaForzosa 'ultimo', el metal
 * después de todo), sin pasar de `ritmo` veces el volumen medio de cada empresa. Devuelve el valor de las órdenes a los precios de ayer.
 */
function vender(m, i, falta, ritmo, motivo) {
  const { A, M, pos, precio, ind, tmp } = m, b = (K + i) * A, metalAlFinal = m.metal !== undefined && m.p['metales.ventaForzosa'] === 'ultimo';
  const lista = tmp.liquidez || (tmp.liquidez = new Int32Array(A)), dinero = tmp.liquidezV || (tmp.liquidezV = new Float64Array(A));
  let n = 0, puesto = 0;
  for (let a = 0; a < A; a++) {
    if (!(pos[b + a] > 0)) continue;
    const v = a >= M ? (metalAlFinal && esMetal(m, a) ? -1 : Infinity) : (ind[a * IND_N + IND.VOLUMEN63] || 0) * precio[a];
    let k = n++;
    while (k > 0 && dinero[k - 1] < v) { dinero[k] = dinero[k - 1]; lista[k] = lista[k - 1]; k--; }
    dinero[k] = v; lista[k] = a;
  }
  for (let k = 0; k < n && puesto < falta; k++) {
    const a = lista[k], alDia = a >= M ? Infinity : Math.max(1, Math.floor(ritmo * (ind[a * IND_N + IND.VOLUMEN63] || 0)), Math.floor(0.0002 * m.emitidas[a]));
    const q = Math.min(pos[b + a], alDia, Math.ceil((falta - puesto) / precio[a]));
    if (anadirOrden(m, K + i, a, -q, precio[a] * SUELO, DELTA, motivo) >= 0) puesto += q * precio[a];
  }
  return puesto;
}
