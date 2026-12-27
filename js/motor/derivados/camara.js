// La cámara: está entre los clientes y la mesa. Admite pedidos según la garantía, liquida cada noche y cierra a quien no llega. El dinero de quien no puede
// pagar lo pone, por este orden, él mismo (vendiendo acciones), el fondo de la cámara y la mesa. El banco no pone nada nunca.
import { CONCEPTO, DER, K, SUCESO } from '../contratos.js';
import { mover, anotarSuceso } from '../libro.js';
import { P, Q, RECHAZO, nInversores, mesa, camara, posicionDe, cambiarPosicion, garantiaDe, medirCliente, mediaHorquilla, tasa, cobraCliente, pagaCliente,
  cobrarDeuda, deshacerCliente, patrimonio, estrategiaDe } from '../mundo.js';
import { apuntarPedido } from './mesa.js';

/** Con sus acciones por encima de esto (en veces lo que debe) es un adelanto; si no, un impago. Parte de sus acciones con que cuenta la llamada. */
const RESPONDE = 1.5, CUENTA = 0.5;
/** m.deriv.cierra[i]: hoy se le cierra todo, o solo hasta que le llegue la garantía. */
export const CIERRA = Object.freeze({ TODO: 1, GARANTIA: 2 });

/** Lo que podría vender en la bolsa. */
export function vendible(m, i) {
  const { A, pos, precio } = m, b = (K + i) * A;
  let v = 0;
  for (let a = 0; a < A; a++) if (pos[b + a] !== 0) v += pos[b + a] * precio[a];
  return v;
}

// ---------------------------------------------------------------- pedidos de hoy
/** ¿Se pueden abrir posiciones hoy en c? */
function seAbre(m, c) {
  const { p } = m, d = m.deriv, futuro = d.tipo[c] === DER.FUTURO;
  return d.u[c] === 0 ? p[futuro ? 'derivados.futuros' : 'derivados.opciones'] : p[futuro ? 'derivados.futurosEmpresas' : 'derivados.opcionesEmpresas'];
}
/** Llena la lista l, por orden de casilla: primero los cierres forzosos de cada uno y después lo que haya pedido, hasta donde le dejen su garantía y su dinero. */
export function admitir(m, l) {
  const d = m.deriv;
  l.n = 0;
  for (let i = 0, n = nInversores(m); i < n; i++) {
    if (d.cuantos[i] === 0 && d.pedidos[i] === 0) continue;
    const cierra = !estrategiaDe(m, m.estr[i]).derivados ? CIERRA.TODO : d.cierra[i];
    d.cierra[i] = 0;
    if (cierra === 0) { if (d.pedidos[i] > 0 && !m.embargado[i]) pedidosDe(m, l, i); continue; }
    d.oc.fill(-1, i * Q, (i + 1) * Q); d.pedidos[i] = 0; d.aparta[i] = 0;
    if (cierra === CIERRA.TODO) { for (let k = i * P; k < (i + 1) * P; k++) if (d.pc[k] >= 0 && d.vence[d.pc[k]] !== m.dia) apuntarPedido(l, i, d.pc[k], -d.pn[k], NaN, true); } else reducir(m, l, i);
  }
}
/** Cartera de contratos supuesta: la de i. */
function copiar(m, i) {
  const d = m.deriv, t = m.tmp.supuesta || (m.tmp.supuesta = { n: 0, c: new Int16Array(P + 2 * Q), q: new Int32Array(P + 2 * Q) });
  t.n = 0;
  for (let k = i * P; k < (i + 1) * P; k++) if (d.pc[k] >= 0) { t.c[t.n] = d.pc[k]; t.q[t.n++] = d.pn[k]; }
  return t;
}
/** Llamada de garantía: cierra primero lo que más garantía libera, y solo lo que haga falta. */
function reducir(m, l, i) {
  const d = m.deriv, t = copiar(m, i), saldo = Math.max(0, m.saldo[K + i]);
  for (let v = 0; v < P; v++) {
    const G = garantiaDe(m, i, t.n, t.c, t.q);
    if (G <= saldo) return;
    let mejor = -1, libera = 0;
    for (let k = 0; k < t.n; k++) {
      const q = t.q[k];
      if (q === 0 || d.vence[t.c[k]] === m.dia) continue;
      t.q[k] = 0;
      const x = G - garantiaDe(m, i, t.n, t.c, t.q);
      t.q[k] = q;
      if (x > libera) { libera = x; mejor = k; }
    }
    if (mejor < 0) return;
    const q = t.q[mejor], n = Math.min(Math.abs(q), Math.ceil(Math.abs(q) * (G - saldo) / libera));   // la garantía es convexa: con esa parte basta
    apuntarPedido(l, i, t.c[mejor], q > 0 ? -n : n, NaN, true);
    t.q[mejor] += q > 0 ? -n : n;
  }
}
function pedidosDe(m, l, i) {
  const d = m.deriv, t = copiar(m, i), mes = m.p['banco.gasto'] * m.macro.L / 12;
  let gastado = 0;
  for (let o = i * Q; o < (i + 1) * Q; o++) {
    const c = d.oc[o];
    if (c < 0 || d.vence[c] === m.dia) continue;             // el último día se deja vencer: vale lo mismo y no cuesta la horquilla
    const hay = posicionDe(d, i, c), quiere = d.oq[o], cruza = hay * quiere < 0;
    const cierre = cruza ? -hay : Math.abs(quiere) < Math.abs(hay) ? quiere - hay : 0, abre = quiere - hay - cierre;
    if (cierre !== 0) gastado += probar(m, l, i, t, c, cierre, d.ol[o], mes, gastado, false);
    if (abre !== 0) { if (seAbre(m, c)) gastado += probar(m, l, i, t, c, abre, d.ol[o], mes, gastado, true); else d.rechazos[RECHAZO.CONTRATO] += Math.abs(abre); }
  }
}
/** Mete en la lista los contratos que quepan de q. Devuelve lo que se gastará en primas. */
function probar(m, l, i, t, c, q, lim, mes, gastado, abre) {
  const d = m.deriv, saldo = m.saldo[K + i], signo = q > 0 ? 1 : -1;
  let k = 0, n = Math.abs(q);
  while (k < t.n && t.c[k] !== c) k++;
  if (k === t.n) {
    let distintos = 0;
    for (let j = 0; j < t.n; j++) if (t.q[j] !== 0) distintos++;
    if (distintos >= P) { d.rechazos[RECHAZO.HUECO] += n; return 0; }
    t.c[t.n] = c; t.q[t.n++] = 0;
  }
  const quita = (cabe, motivo) => { const x = Math.max(0, Math.min(n, Math.floor(cabe))); d.rechazos[motivo] += n - x; n = x; };
  const antes = garantiaDe(m, i, t.n, t.c, t.q), previa = t.q[k];
  if (abre) {                                               // lo que mueven todos sus contratos
    let mueve = 0;
    for (let j = 0; j < t.n; j++) mueve += Math.abs(t.q[j] * d.dn[t.c[j]]);
    const cabe = m.p['derivados.maxVeces'] * patrimonio(m, i) - mueve, uno = Math.abs(d.dn[c]);
    if (uno * n > cabe) quita(cabe / uno, RECHAZO.VECES);
  }
  if (n > 0) {
    t.q[k] = previa + signo * n;
    const G = garantiaDe(m, i, t.n, t.c, t.q), libre = saldo - gastado - mes;
    if (G > antes && G > libre) quita(libre > antes ? n * (libre - antes) / (G - antes) : 0, RECHAZO.GARANTIA);
  }
  let coste = 0;
  if (signo > 0 && d.tipo[c] !== DER.FUTURO && n > 0) {
    const uno = d.cot[c] + mediaHorquilla(m, c, d.cot[c], 1) + tasa(m, c);
    const libre = saldo - gastado - (abre ? antes : 0);
    if (uno * n > libre) quita(libre / uno, RECHAZO.PRIMA);
    coste = uno * n;
  }
  t.q[k] = previa + signo * n;
  if (n > 0) apuntarPedido(l, i, c, signo * n, lim, false);
  return coste;
}

// ---------------------------------------------------------------- cierre
/**
 * Liquida el día: cada futuro paga lo que se ha movido desde anoche (viejo[c] → d.w[c]); lo pedido hoy se hace al precio de este cierre (así que no cobra el
 * movimiento de hoy), y lo que vence se paga. De cada inversor se hace una sola cuenta. Marca en `tocado` a quien hay que rehacerle el patrimonio.
 */
export function liquidarClientes(m, l, viejo, tocado) {
  const d = m.deriv;
  let k = 0, pagos = 0, vencidos = 0;
  for (let i = 0, n = nInversores(m); i < n; i++) {
    const desde = k;
    while (k < l.n && l.i[k] === i) k++;
    if (d.cuantos[i] === 0 && desde === k) { if (d.debe[i] > 0) tocado[i] = 1; continue; }
    tocado[i] = 1;
    const e = m.estr[i];
    let r = 0, gana = 0, costes = 0, tasas = 0;
    for (let j = i * P; j < (i + 1) * P; j++) {
      const c = d.pc[j];
      if (c < 0) continue;
      const x = d.pn[j] * (d.w[c] - viejo[c]);
      gana += x;
      if (d.tipo[c] === DER.FUTURO) r += x;
    }
    const compra = (o) => l.q[o] > 0 && !l.forz[o] && d.tipo[l.c[o]] !== DER.FUTURO;
    for (let o = desde; o < k; o++) {                        // primero lo que da dinero o no se puede evitar
      const c = l.c[o], q = l.hecho[o];
      if (q === 0 || compra(o)) continue;
      if (!cambiarPosicion(d, i, c, q)) { d.rechazos[RECHAZO.HUECO] += Math.abs(q); l.hecho[o] = 0; continue; }
      if (d.tipo[c] !== DER.FUTURO) { r -= q * d.w[c]; d.primas[e] += q * d.w[c]; }
      costes += Math.abs(q) * mediaHorquilla(m, c, d.w[c], q > 0 ? 1 : -1); tasas += Math.abs(q) * tasa(m, c);
    }
    for (let j = i * P; j < (i + 1) * P; j++) {              // vencimientos
      const c = d.pc[j], q = d.pn[j];
      if (c < 0 || d.vence[c] !== m.dia) continue;
      if (d.tipo[c] !== DER.FUTURO) { r += q * d.w[c]; pagos += Math.max(0, q) * d.w[c]; }
      vencidos += Math.abs(q);
      cambiarPosicion(d, i, c, -q);
    }
    if (r >= 0) cobraCliente(m, i, r); else pagaCliente(m, i, -r);
    for (let o = desde; o < k; o++) {                        // y las opciones que compra, las que pueda pagar
      const c = l.c[o], pide = l.hecho[o];
      if (pide === 0 || !compra(o)) continue;
      const h = mediaHorquilla(m, c, d.w[c], 1), t = tasa(m, c), q = Math.min(pide, Math.max(0, Math.floor((m.saldo[K + i] - costes - tasas) / (d.w[c] + h + t))));
      d.rechazos[RECHAZO.PRIMA] += pide - q;
      l.hecho[o] = q;
      if (q === 0) continue;
      if (!cambiarPosicion(d, i, c, q)) { d.rechazos[RECHAZO.HUECO] += q; l.hecho[o] = 0; continue; }
      pagaCliente(m, i, q * d.w[c]); d.primas[e] += q * d.w[c];
      costes += q * h; tasas += q * t;
    }
    // la horquilla y la tasa se cobran del dinero que haya: nunca dejan una deuda
    const h = Math.min(costes, Math.max(0, m.saldo[K + i]));
    mover(m, K + i, camara(m), h, CONCEPTO.HORQUILLA); mover(m, camara(m), mesa(m), h, CONCEPTO.HORQUILLA);
    const t = Math.min(tasas, Math.max(0, m.saldo[K + i]));
    mover(m, K + i, camara(m), t, CONCEPTO.COMISION); d.fondo += t;
    d.gana[i] += gana; d.resultado[e] += gana - h - t;
    limpiarHechos(d, i);
  }
  if (vencidos > 0) anotarSuceso(m, SUCESO.VENCIMIENTO, { contratos: vencidos, valor: pagos });
}
/** Quita los pedidos ya cumplidos. */
function limpiarHechos(d, i) {
  if (d.pedidos[i] === 0) return;
  for (let o = i * Q; o < (i + 1) * Q; o++) if (d.oc[o] >= 0 && posicionDe(d, i, d.oc[o]) === d.oq[o]) { d.oc[o] = -1; d.pedidos[i]--; }
  if (d.pedidos[i] === 0) d.aparta[i] = 0;
}

/** Quien debe: si sus acciones responden, es un adelanto (mañana se venden); si no, es un impago y se le cierra todo esta misma noche. Y la garantía de mañana. */
export function vigilar(m, debia) {
  const d = m.deriv;
  for (let i = 0, n = nInversores(m); i < n; i++) {
    if (d.cuantos[i] === 0 && !(d.debe[i] > 0)) { if (d.bloqueo[i] !== 0 || d.valor[i] !== 0) medirCliente(m, i); continue; }
    if (!m.vivo[i]) continue;
    const falta = d.debe[i] - debia[i], tiene = vendible(m, i);
    if (d.debe[i] > 0 && tiene < RESPONDE * d.debe[i] && (falta > 0 || d.cuantos[i] > 0)) {
      d.impagos += d.debe[i]; d.cuantosImpagos++;
      anotarSuceso(m, SUCESO.IMPAGO, { inversor: m.idInv[i], casilla: i, valor: d.debe[i] });
      deshacerCliente(m, i); cobrarDeuda(m, i);
    } else if (falta > 0) d.adelantos += falta;
    medirCliente(m, i);
    if (m.saldo[K + i] + CUENTA * tiene < d.bloqueo[i]) d.cierra[i] = CIERRA.GARANTIA;
  }
}
