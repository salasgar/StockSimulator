// Lo que el resto del motor necesita saber del mercado de derivados: sus dos cuentas, su estado, y las posiciones de cada inversor con lo que pasa con
// ellas cuando paga, se arruina o se parte. El mercado en sí está en derivados/. Aquí no se importa mundo.js (sería circular): mundo.js reexporta esto.
// Con los derivados apagados no existe m.deriv y nada de este fichero hace nada.
import { K, CONCEPTO, DER } from './contratos.js';
import { mover } from './libro.js';

/** Contratos distintos y pedidos en curso que caben por inversor; sesiones que dura un pedido; subyacente índice. */
export const P = 8, Q = 4, VIDA_PEDIDO = 5, INDICE = 0;
/** Por qué no se ha hecho (del todo) lo pedido: m.deriv.rechazos[RECHAZO.X], en contratos. */
export const RECHAZO = Object.freeze({ HUECO: 0, CONTRATO: 1, GARANTIA: 2, VECES: 3, TOPE: 4, PRIMA: 5 });
/** m.deriv.fase. */
export const FASE = Object.freeze({ SIN_ABRIR: 0, ABIERTO: 1, CERRADO: 2 });
const MIN_FIJO = 0.0002, TASA = 0.00005, PEDIDO_MAX = 1e6;

/** Casillas que son de inversores: las dos últimas, con derivados, son la mesa (el creador de derivados) y la cámara. Llevan vivo = 0. */
export const nInversores = (m) => (m.deriv ? m.N - 2 : m.N);
export const mesa = (m) => K + m.N - 2;
export const camara = (m) => K + m.N - 1;
/** ¿Se puede contratar hoy? */
export const mercadoAbierto = (m) => m.deriv !== undefined && m.deriv.fase === FASE.ABIERTO;

/** m.deriv, si el mundo nace con derivados. Dinero en céntimos; volatilidades, anuales en tanto por uno. */
export function crearDerivados(m) {
  const { p, N, M } = m;
  if (p['derivados.activo'] !== true) return;
  const E = p['derivados.empresas'], C = 3 * 6 * 2 + 1 + E * (2 * 3 * 2 + 1), U = 1 + 3 * E, f = (n) => new Float64Array(n), i32 = (n) => new Int32Array(n);
  m.deriv = {
    fase: FASE.SIN_ABRIR, abreDia: Math.round(252 * Math.max(p['derivados.desde'], p['evolucion.rodaje'])),
    // subyacentes [U]: el 0 es el índice (participaciones del fondo M). S: último cierre. s2, larga, s21: varianzas diarias; b: volatilidad que se espera
    activo: new Int16Array(U).fill(-1), idEmp: i32(U).fill(-1), S: f(U), s2: f(U), larga: f(U), s21: f(U), b: f(U), x: f(U), xA: f(U), xB: f(U), c: f(U),
    // contratos [C]. w: lo que valía al cierre (entero; en el futuro, su precio). wIg, wAb, wAr: lo mismo en los tres sustos de la garantía (en el futuro, la
    // diferencia con w). cot: lo que vale esta mañana. dn: céntimos que mueve, por su delta; vega: por unidad de ln(volatilidad); gam: céntimos de delta por cada 1 %
    tipo: new Uint8Array(C), u: new Int8Array(C).fill(-1), K: f(C), mult: f(C), vence: i32(C), sale: i32(C), neto: i32(C), largos: i32(C),
    w: f(C), wIg: f(C), wAb: f(C), wAr: f(C), cot: f(C), iv: f(C), dn: f(C), vega: f(C), gam: f(C), vol: i32(C),
    // inversores [N]: contratos y posiciones; pedidos (posición que quiere, volatilidad límite y día); lo que valen sus opciones, lo que mueven, su garantía…
    pc: new Int16Array(N * P).fill(-1), pn: i32(N * P), cuantos: new Uint8Array(N),
    oc: new Int16Array(N * Q).fill(-1), oq: i32(N * Q), ol: new Float32Array(N * Q), od: i32(N * Q), pedidos: new Uint8Array(N),
    valor: f(N), exp: f(N), bloqueo: f(N), aparta: f(N), debe: f(N), debeMesa: f(N), gana: f(N), cierra: new Uint8Array(N),
    // cobertura fuera de la subasta (acciones teóricas y el precio al que están apuntadas), cámara y mesa
    fuera: i32(M), fueraP: f(M), fondo: 0, capital: 0, quiebras: 0, ultimaQuiebra: -1, puesto: 0, devuelto: 0,
    // para medir: acumulados por estrategia, dinero de la cascada de impagos y lo de hoy
    resultado: f(m.plantel.length), primas: f(m.plantel.length), rechazos: f(6), impagos: 0, cuantosImpagos: 0, adelantos: 0, delFondo: 0, deMesa: 0, perdido: 0, recortado: 0,
    cobertura: 0, miedo: NaN, miedoMes: NaN, miedos: f(21).fill(NaN),
  };
}

// ---------------------------------------------------------------- lo que cuesta operar (céntimos enteros por contrato)
const nocional = (d, c) => d.mult[c] * d.S[d.u[c]];
/** Media horquilla, para la mesa. signo < 0: el cliente vende (y no puede cobrar menos de nada). */
export function mediaHorquilla(m, c, w, signo) {
  const d = m.deriv, fijo = Math.ceil(MIN_FIJO * nocional(d, c));
  if (d.tipo[c] === DER.FUTURO) return fijo;
  const h = Math.max(fijo, Math.ceil(m.p['derivados.horquilla'] * w));
  return signo < 0 ? Math.min(h, w) : h;
}
/** Tasa de la cámara. */
export const tasa = (m, c) => Math.ceil(TASA * nocional(m.deriv, c));

// ---------------------------------------------------------------- posiciones
export function posicionDe(d, i, c) {
  for (let k = i * P, fin = k + P; k < fin; k++) if (d.pc[k] === c) return d.pn[k];
  return 0;
}
/** Suma q contratos c al inversor i. Devuelve false (y no hace nada) si no le caben más contratos distintos. */
export function cambiarPosicion(d, i, c, q) {
  let k = -1, libre = -1;
  for (let j = i * P, fin = j + P; j < fin; j++) { if (d.pc[j] === c) k = j; else if (d.pc[j] < 0 && libre < 0) libre = j; }
  if (k < 0) { if (libre < 0) return false; k = libre; d.pc[k] = c; d.pn[k] = 0; d.cuantos[i]++; }
  const antes = d.pn[k], n = antes + q;
  d.pn[k] = n; d.neto[c] += q; d.largos[c] += Math.max(0, n) - Math.max(0, antes);
  if (n === 0) { d.pc[k] = -1; d.cuantos[i]--; }
  return true;
}
/** Quita todos los contratos de i, sin mover dinero. Devuelve lo que valían. */
function soltarTodo(d, i) {
  let v = 0;
  for (let k = i * P, fin = k + P; k < fin; k++) {
    const c = d.pc[k], n = d.pn[k];
    if (c < 0) continue;
    if (d.tipo[c] !== DER.FUTURO) v += n * d.w[c];
    cambiarPosicion(d, i, c, -n);
  }
  return v;
}
function olvidarPedidos(d, i) { d.oc.fill(-1, i * Q, (i + 1) * Q); d.pedidos[i] = 0; d.aparta[i] = 0; }

// ---------------------------------------------------------------- garantía
/** Lo que ganarían sus acciones si el subyacente u se llevara el susto hacia arriba: responden, en parte, por lo que haya vendido. */
function ganaria(m, i, u) {
  const { A, M, pos, precio } = m, b = (K + i) * A;
  if (u !== INDICE) { const j = m.deriv.activo[u]; return 0.75 * m.p['derivados.garantiaEmpresa'] * pos[b + j] * precio[j]; }
  let resto = 0;
  for (let a = 0; a < A; a++) if (a !== M && pos[b + a] !== 0) resto += pos[b + a] * precio[a];
  return m.p['derivados.garantiaIndice'] * (0.9 * pos[b + M] * precio[M] + 0.5 * resto);
}
/**
 * Dinero que la cámara bloquea al inversor i si tuviera qs[k] contratos cs[k] (k < n): por cada subyacente, lo que perdería en el peor de tres sustos. Sus
 * acciones cuentan en el de subida, pero nunca bajan la garantía de la cuarta parte: las liquidaciones se pagan en dinero.
 */
export function garantiaDe(m, i, n, cs, qs) {
  const d = m.deriv;
  let G = 0;
  for (let k = 0; k < n; k++) {
    const u = d.u[cs[k]];
    let visto = qs[k] === 0, ig = 0, ab = 0, ar = 0;
    for (let j = 0; j < k && !visto; j++) visto = qs[j] !== 0 && d.u[cs[j]] === u;
    if (visto) continue;
    for (let j = k; j < n; j++) {
      const c = cs[j], q = qs[j];
      if (q === 0 || d.u[c] !== u) continue;
      ig += q * d.wIg[c]; ab += q * d.wAb[c]; ar += q * d.wAr[c];
    }
    const sin = -Math.min(ig, ab, ar);
    if (sin > 0) G += Math.max(-Math.min(ig, ab, ar + ganaria(m, i, u)), sin / 4);
  }
  return Math.ceil(G);
}
/** Rehace valor, exp y bloqueo de i con sus contratos y lo que valían al último cierre. */
export function medirCliente(m, i) {
  const d = m.deriv, b = i * P;
  let v = 0, x = 0;
  if (d.cuantos[i] === 0) { d.valor[i] = 0; d.exp[i] = 0; d.bloqueo[i] = 0; return; }
  const cs = d.pc.subarray(b, b + P), qs = d.pn.subarray(b, b + P), t = borrador(m);
  let n = 0;
  for (let k = 0; k < P; k++) {
    const c = cs[k], q = qs[k];
    if (c < 0) continue;
    if (d.tipo[c] !== DER.FUTURO) v += q * d.w[c];
    if (d.tipo[c] === DER.FUTURO || q < 0) x += Math.abs(q * d.dn[c]);        // la comprada ya no puede perder más que lo que vale
    t.c[n] = c; t.q[n++] = q;
  }
  d.valor[i] = v; d.exp[i] = x; d.bloqueo[i] = garantiaDe(m, i, n, t.c, t.q);
}
/** Sitio para armar una cartera de contratos supuesta. */
export function borrador(m) { return m.tmp.cartaDeriv || (m.tmp.cartaDeriv = { c: new Int16Array(P + Q), q: new Int32Array(P + Q) }); }

// ---------------------------------------------------------------- dinero entre clientes y mesa: siempre por la cámara, y saldo[camara] === fondo después de cada paso
export function cobraCliente(m, i, x) {
  mover(m, mesa(m), camara(m), x, CONCEPTO.COMPRAVENTA);
  mover(m, camara(m), K + i, x, CONCEPTO.COMPRAVENTA);
}
/**
 * El cliente i debe x: paga con el dinero que tenga (la cámara nunca le abre un descubierto en el banco). Lo que falta queda en debe[i] y lo adelanta el
 * fondo de la cámara; si se agota, la mesa cobra de menos (debeMesa[i]). Devuelve lo que ha faltado.
 */
export function pagaCliente(m, i, x) {
  const d = m.deriv, pone = Math.min(x, Math.max(0, m.saldo[K + i])), falta = x - pone, fondo = Math.min(d.fondo, falta), resto = falta - fondo;
  mover(m, K + i, camara(m), pone, CONCEPTO.COMPRAVENTA);
  if (falta > 0) { d.fondo -= fondo; d.delFondo += fondo; d.deMesa += resto; d.debe[i] += falta; d.debeMesa[i] += resto; }
  mover(m, camara(m), mesa(m), x - resto, CONCEPTO.COMPRAVENTA);
  return falta;
}
/** Cobra lo que deba con el efectivo que tenga: primero recupera la mesa lo que puso, y después el fondo. */
export function cobrarDeuda(m, i) {
  const d = m.deriv, x = Math.min(d.debe[i], Math.max(0, m.saldo[K + i]));
  if (!(x > 0)) return;
  const a = Math.min(x, d.debeMesa[i]);
  mover(m, K + i, camara(m), x, CONCEPTO.COMPRAVENTA);
  mover(m, camara(m), mesa(m), a, CONCEPTO.COMPRAVENTA);
  d.fondo += x - a; d.debe[i] -= x; d.debeMesa[i] -= a;
}
/** Cierra todos los contratos de i contra la mesa, al último precio de cierre y sin horquilla. Devuelve lo que ha faltado por pagar. */
export function deshacerCliente(m, i) {
  const d = m.deriv, v = soltarTodo(d, i);
  d.valor[i] = 0; d.exp[i] = 0; d.bloqueo[i] = 0;
  if (v >= 0) { cobraCliente(m, i, v); return 0; }
  return pagaCliente(m, i, -v);
}

/**
 * El inversor i se va (ruina). Hay que llamarla con sus acciones ya vendidas y antes de repartir su dinero: así responde también con ellas. Lo que aun así
 * deba se borra: ya lo pagaron el fondo y la mesa. Deja la casilla a cero, que esta misma noche puede ser de otro. Devuelve la deuda borrada.
 */
export function cerrarCliente(m, i) {
  const d = m.deriv;
  deshacerCliente(m, i);
  cobrarDeuda(m, i);
  const deja = d.debe[i];
  d.perdido += deja;
  olvidarPedidos(d, i);
  for (const v of [d.debe, d.debeMesa, d.gana, d.cierra]) v[i] = 0;
  return deja;
}

/** Bipartición: cada posición por la mitad (el contrato impar, para la madre), y las deudas y los pedidos también; los pedidos se los queda la madre. */
export function partirContratos(m, i, h) {
  const d = m.deriv;
  for (let k = i * P, fin = k + P; k < fin; k++) {
    const c = d.pc[k], mitad = Math.trunc(d.pn[k] / 2);
    if (c < 0 || mitad === 0) continue;
    cambiarPosicion(d, i, c, -mitad); cambiarPosicion(d, h, c, mitad);
  }
  for (let k = i * Q; k < (i + 1) * Q; k++) d.oq[k] = Math.trunc(d.oq[k] / 2);
  for (const v of [d.debe, d.debeMesa]) { const x = Math.floor(v[i] / 2); v[h] = x; v[i] -= x; }
  d.cierra[h] = d.cierra[i];
  medirCliente(m, i); medirCliente(m, h);
  if (d.pedidos[i]) apartar(m, i);
}

// ---------------------------------------------------------------- pedidos
/** Guarda lo que ha pedido una estrategia con salida.contrato(c, objetivo, volLimite). Un pedido nuevo del mismo contrato sustituye al anterior. */
export function recogerPedidos(m, i, salida) {
  const d = m.deriv;
  if (d.fase !== FASE.ABIERTO) return;
  for (let k = 0; k < salida.nc; k++) {
    const c = salida.cc[k], quiere = Math.trunc(salida.cq[k]);
    if (!(c >= 0 && c < d.u.length) || d.u[c] < 0 || !(Math.abs(quiere) <= PEDIDO_MAX)) { d.rechazos[RECHAZO.CONTRATO]++; continue; }
    const tiene = posicionDe(d, i, c);
    let sitio = -1;
    for (let q = i * Q; q < (i + 1) * Q; q++) if (d.oc[q] === c) { d.oc[q] = -1; d.pedidos[i]--; }
    if (quiere === tiene) continue;
    for (let q = i * Q; q < (i + 1) * Q && sitio < 0; q++) if (d.oc[q] < 0) sitio = q;
    if (sitio < 0) { d.rechazos[RECHAZO.HUECO] += Math.abs(quiere - tiene); continue; }
    d.oc[sitio] = c; d.oq[sitio] = quiere; d.ol[sitio] = salida.cl[k]; d.od[sitio] = m.dia; d.pedidos[i]++;
  }
  apartar(m, i);
}
/** Dinero que hay que dejar quieto por lo pedido y aún no hecho: primas, y lo que crecería la garantía. La subasta de acciones no lo toca. */
export function apartar(m, i) {
  const d = m.deriv, t = borrador(m);
  let n = 0, primas = 0;
  if (d.pedidos[i] === 0) { d.aparta[i] = 0; return; }
  for (let k = i * P; k < (i + 1) * P; k++) if (d.pc[k] >= 0) { t.c[n] = d.pc[k]; t.q[n++] = d.pn[k]; }
  for (let o = i * Q; o < (i + 1) * Q; o++) {
    const c = d.oc[o];
    if (c < 0) continue;
    let k = 0;
    while (k < n && t.c[k] !== c) k++;
    if (k === n) { t.c[n] = c; t.q[n++] = 0; }
    const q = d.oq[o] - t.q[k];
    if (q > 0 && d.tipo[c] !== DER.FUTURO) primas += q * (d.cot[c] + mediaHorquilla(m, c, d.cot[c], 1) + tasa(m, c));
    t.q[k] = d.oq[o];
  }
  d.aparta[i] = primas + Math.max(0, garantiaDe(m, i, n, t.c, t.q) - d.bloqueo[i]);
}
/** Quita los pedidos caducados, y los del contrato c si se dice (acaba de vencer). */
export function limpiarPedidos(m, i, c = -1) {
  const d = m.deriv;
  for (let k = i * Q; k < (i + 1) * Q; k++) if (d.oc[k] >= 0 && (d.oc[k] === c || m.dia - d.od[k] >= VIDA_PEDIDO)) { d.oc[k] = -1; d.pedidos[i]--; }
}
