// Qué contratos hay: sobre qué, cuándo salen, cuándo se van y qué les pasa cuando la empresa parte sus acciones o quiebra.
import { DER, CONCEPTO, CTA, SUCESO } from '../contratos.js';
import { mover, anotarSuceso } from '../libro.js';
import { INDICE, P, nInversores, mesa, cambiarPosicion, cobraCliente, pagaCliente, limpiarPedidos, medirCliente } from '../mundo.js';
import { estrenarVolatilidad, valorar, asustar, medirContrato } from './cotizacion.js';

/** Salidas: el día 15 de cada mes (opciones) y de cada trimestre (futuros); vencen la víspera de otra salida. */
const SALIDA = 15, MES = 21, TRIM = 63, VIDA_LARGA = 62, VIDA_CORTA = 41, ANTIGUEDAD = 252;
const PACTADOS = [0.80, 0.90, 0.95, 1, 1.05, 1.10], PACTADOS_EMPRESA = [0.90, 1, 1.10];
/** Lo que mueve un contrato, en partes del patrimonio de referencia L. */
const TAMANO = 0.01;

// ---------------------------------------------------------------- salidas
/** Por la mañana, si hoy toca. */
export function sacarContratos(m) {
  const { p, dia } = m;
  if (dia % MES !== SALIDA) return;
  const trimestre = dia % TRIM === SALIDA;
  if (trimestre && p['derivados.futuros']) sacar(m, INDICE, DER.FUTURO, 0, VIDA_LARGA);
  if (p['derivados.opciones']) sacarOpciones(m, INDICE, PACTADOS, VIDA_LARGA);
  const conFuturos = trimestre && p['derivados.futurosEmpresas'], conOpciones = p['derivados.opcionesEmpresas'];
  if (conFuturos || conOpciones) for (const j of elegibles(m)) {
    const u = subyacente(m, j);
    if (u < 0) continue;
    if (conFuturos) sacar(m, u, DER.FUTURO, 0, VIDA_LARGA);
    if (conOpciones) sacarOpciones(m, u, PACTADOS_EMPRESA, VIDA_CORTA);
  }
}
function sacarOpciones(m, u, pactados, vida) { for (const k of pactados) { sacar(m, u, DER.COMPRA, k, vida); sacar(m, u, DER.VENTA, k, vida); } }
function sacar(m, u, tipo, k, vida) {
  const d = m.deriv, c = d.u.indexOf(-1), S = d.S[u];
  if (c < 0) return;
  d.u[c] = u; d.tipo[c] = tipo; d.K[c] = tipo === DER.FUTURO ? 0 : Math.max(1, Math.round(k * S));
  d.mult[c] = Math.max(1, Math.round(TAMANO * m.macro.L / S));
  d.sale[c] = m.dia; d.vence[c] = m.dia + vida; d.neto[c] = 0; d.largos[c] = 0; d.vol[c] = 0;
  d.w[c] = d.cot[c] = valorar(m, c, S, vida + 1);
  asustar(m, c, vida + 1); medirContrato(m, c, vida + 1);
}
/** Las mayores empresas con al menos un año en bolsa. */
function elegibles(m) {
  const lista = [], n = m.p['derivados.empresas'];
  for (let j = 0; j < m.M; j++) if (m.viva[j] && m.hist.dias[j] >= ANTIGUEDAD) lista.push(j);
  return lista.sort((i, j) => m.precio[j] * m.emitidas[j] - m.precio[i] * m.emitidas[i] || i - j).slice(0, n);
}
/** Fila de la empresa j: la que ya tenía, o una libre a estrenar. */
function subyacente(m, j) {
  const d = m.deriv;
  let libre = -1;
  for (let u = 1; u < d.activo.length; u++) {
    if (d.activo[u] === j && d.idEmp[u] === m.idEmp[j]) return u;
    if (d.activo[u] < 0 && libre < 0) libre = u;
  }
  if (libre > 0) estrenar(m, libre, j, m.idEmp[j]);
  return libre;
}
export function estrenar(m, u, a, id) {
  const d = m.deriv;
  d.activo[u] = a; d.idEmp[u] = id; d.S[u] = m.precio[a]; d.x[u] = 0; d.xA[u] = 0; d.xB[u] = 0; d.c[u] = 0;
  estrenarVolatilidad(m, u);
}

/** Borra el contrato c (sin posiciones) y, si era el último de una empresa, su fila de subyacente. */
export function retirar(m, c) {
  const d = m.deriv, u = d.u[c];
  if (d.neto[c] !== 0 || d.largos[c] !== 0) throw new Error(`se retira el contrato ${c} con posiciones`);
  d.u[c] = -1;
  for (const v of [d.w, d.cot, d.wIg, d.wAb, d.wAr, d.iv, d.dn, d.vega, d.gam, d.vol, d.mult, d.K]) v[c] = 0;
  for (let i = 0, n = nInversores(m); i < n; i++) if (d.pedidos[i]) limpiarPedidos(m, i, c);
  if (u !== INDICE && d.u.indexOf(u) < 0) { d.activo[u] = -1; d.idEmp[u] = -1; d.S[u] = 0; }
}

// ---------------------------------------------------------------- splits y quiebras de esta mañana
export function sucesosDeEmpresas(m) {
  const d = m.deriv;
  for (let k = 0, n = m.sucesos.length; k < n; k++) {
    const s = m.sucesos[k];
    if (s.tipo === SUCESO.SPLIT) {
      const f = s.valor, u = filaDe(d, s.empresa);
      d.fuera[s.casilla] = Math.trunc(d.fuera[s.casilla] * f); d.fueraP[s.casilla] /= f;
      if (u < 0) continue;
      d.S[u] /= f;
      for (let c = 0; c < d.u.length; c++) if (d.u[c] === u) { d.K[c] /= f; d.mult[c] *= f; }
    } else if (s.tipo === SUCESO.QUIEBRA) {
      liquidarFuera(m, s.casilla, 0);
      d.fuera[s.casilla] = 0; d.fueraP[s.casilla] = 0;
      const u = filaDe(d, s.empresa);
      if (u >= 0) quebrada(m, u);
    }
  }
}
function filaDe(d, idEmp) { for (let u = 1; u < d.activo.length; u++) if (d.activo[u] >= 0 && d.idEmp[u] === idEmp) return u; return -1; }

/** La cobertura fuera de la subasta gana o pierde lo que se mueva el precio, contra la economía real. */
export function liquidarFuera(m, j, precio) {
  const d = m.deriv, x = Math.round(d.fuera[j] * (precio - d.fueraP[j]));
  if (x > 0) mover(m, CTA.REAL, mesa(m), x, CONCEPTO.OTROS); else if (x < 0) mover(m, mesa(m), CTA.REAL, -x, CONCEPTO.OTROS);
  d.fueraP[j] = precio;
}

/** La acción ya no vale nada: la opción de venta paga lo pactado entero, la de compra nada y el futuro baja a cero. */
function quebrada(m, u) {
  const d = m.deriv, vivos = [];
  d.S[u] = 0;
  for (let c = 0; c < d.u.length; c++) if (d.u[c] === u) vivos.push(c);
  for (let i = 0, n = nInversores(m); i < n; i++) {
    if (d.cuantos[i] === 0) continue;
    let r = 0, gana = 0, tenia = false;
    for (let k = i * P; k < (i + 1) * P; k++) {
      const c = d.pc[k], q = d.pn[k];
      if (c < 0 || d.u[c] !== u) continue;
      const vale = d.tipo[c] === DER.VENTA ? Math.round(d.mult[c] * d.K[c]) : 0;
      gana += q * (vale - d.w[c]);
      r += d.tipo[c] === DER.FUTURO ? -q * d.w[c] : q * vale;
      cambiarPosicion(d, i, c, -q); tenia = true;
    }
    if (!tenia) continue;
    if (r >= 0) cobraCliente(m, i, r); else pagaCliente(m, i, -r);
    d.gana[i] += gana; d.resultado[m.estr[i]] += gana;
    medirCliente(m, i);
  }
  for (const c of vivos) retirar(m, c);
}

// ---------------------------------------------------------------- apertura
/** Dinero para que la mesa (o la cámara) llegue a `hasta`. Lo pone la economía real, que es quien está detrás de las dos. */
export function dotarCuenta(m, cuenta, centimos) {
  const x = Math.max(0, Math.round(centimos));
  mover(m, CTA.REAL, cuenta, x, CONCEPTO.OTROS);
  m.deriv.puesto += x;
  return x;
}
export function anunciar(m, quien, valor) { anotarSuceso(m, SUCESO.MESA, { quien, valor }); }
