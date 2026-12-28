// El creador de derivados, «la mesa»: la contrapartida de todos los contratos. Decide cuánto acepta y a qué volatilidad, se cubre comprando y vendiendo
// acciones como uno más, y quiebra si se queda sin capital. No toca ningún precio de la bolsa: solo pone órdenes.
import { CTA, CONCEPTO, DER, DIAS_ANIO, IND, IND_N, K, MOTIVO } from '../contratos.js';
import { acotar, ln } from '../mates.js';
import { mover, anadirOrden } from '../libro.js';
import { INDICE, P, RECHAZO, FASE, nInversores, mesa, camara, cobraCliente, pagaCliente, cambiarPosicion } from '../mundo.js';
import { X_MIN, X_MAX } from './cotizacion.js';
import { liquidarFuera, dotarCuenta, anunciar, retirar } from './contratos.js';

/** Parte de su capital que dedica al índice si también hay contratos de empresas. Mínimo con que se divide: un capital a cero daría primas infinitas. */
const PARTE_INDICE = 0.6, CAPITAL_MIN = 0.1;
/** Desde aquí (en logaritmo) una opción es de las alas; ancho de la rampa de los pedidos con límite; lo más que se aparta el futuro, al año. */
const ALA = 0.03, RAMPA = 0.05, COSTE_MAX = 0.04;
const BANDA = 0.1, ORDEN_MIN = 0.004, ORDEN_MAS = 0.026, ORDEN_DELTA = 0.02, SUELO_VOLUMEN = 0.0002;
/** Capital: desde cuántas veces su objetivo devuelve lo que sobra y en cuántas sesiones; lo que paga de más por lo prestado. */
const SOBRA = 1.3, DEVOLVER = 21, RECARGO = 0.0025, FONDO_MAX = 0.003, CIERRE = 63, CAPITAL_NUEVO = 0.5;
export const FONDO_INICIAL = 0.001;

export const objetivoCapital = (m) => m.p['derivados.capital'] * m.mercado.capitalizacion;
/** Capital para las cuentas de riesgo. */
const base = (m) => Math.max(m.deriv.capital, CAPITAL_MIN * objetivoCapital(m), 1);
/** Lo que vale entero el subyacente u: la bolsa o la empresa. */
const tamano = (m, u) => (u === INDICE ? m.mercado.capitalizacion : m.precio[m.deriv.activo[u]] * m.emitidas[m.deriv.activo[u]]);
const volumenMedio = (m, j) => m.ind[j * IND_N + IND.VOLUMEN63] || 0;
/** Céntimos que se negocian en un día normal, en la bolsa o en la empresa. */
function volumenDe(m, u) {
  if (u !== INDICE) { const j = m.deriv.activo[u]; return volumenMedio(m, j) * m.precio[j]; }
  let v = 0;
  for (let j = 0; j < m.M; j++) if (m.viva[j]) v += volumenMedio(m, j) * m.precio[j];
  return v;
}
/** Acciones de la mesa, de verdad y teóricas (cobertura fuera de la bolsa). */
const tiene = (m, j) => m.pos[mesa(m) * m.A + j] + m.deriv.fuera[j];

/** Capital al último cierre: dinero y acciones, menos lo que valen las opciones de los clientes. */
export function medirCapital(m) {
  const d = m.deriv, b = mesa(m) * m.A;
  let v = m.saldo[mesa(m)];
  for (let j = 0; j < m.M; j++) if (m.pos[b + j] !== 0) v += m.pos[b + j] * m.precio[j];
  for (let c = 0; c < d.u.length; c++) if (d.u[c] >= 0 && d.tipo[c] !== DER.FUTURO) v -= d.neto[c] * d.w[c];
  d.capital = v;
}

// ---------------------------------------------------------------- qué acepta y a qué volatilidad
/** Lista de pedidos admitidos por la cámara: inversor, contrato, cantidad con signo, volatilidad límite, si es a la fuerza y lo que se acepta. */
export function crearLista(cap = 256) {
  return { n: 0, cap, i: new Int32Array(cap), c: new Int16Array(cap), q: new Int32Array(cap), lim: new Float64Array(cap), forz: new Uint8Array(cap), va: new Float64Array(cap), hecho: new Int32Array(cap) };
}
export function apuntarPedido(l, i, c, q, lim, forz) {
  if (l.n === l.cap) {
    const g = crearLista(2 * l.cap);
    for (const k of ['i', 'c', 'q', 'lim', 'forz', 'va', 'hecho']) { g[k].set(l[k]); l[k] = g[k]; }
    l.cap = g.cap;
  }
  const k = l.n++;
  l.i[k] = i; l.c[k] = c; l.q[k] = q; l.lim[k] = lim; l.forz[k] = forz ? 1 : 0; l.va[k] = q; l.hecho[k] = 0;
}

/** Casa los pedidos con la mesa, subyacente a subyacente: topes, subasta de volatilidad y coste de tener. Deja en l.hecho lo que se hará al cierre. */
export function casar(m, l) {
  const d = m.deriv, B = base(m);
  let conOpciones = 0;
  for (let u = 1; u < d.activo.length; u++) if (d.activo[u] >= 0 && tieneOpciones(d, u)) conOpciones++;
  for (let u = 0; u < d.activo.length; u++) {
    if (d.activo[u] < 0) continue;
    const parte = conOpciones === 0 || !tieneOpciones(d, u) ? 1 : u === INDICE ? PARTE_INDICE : (1 - PARTE_INDICE) / conOpciones;
    const den = m.p['derivados.aguante'] * B * parte;
    alas(m, u, den);
    topar(m, l, u);
    subastar(m, l, u, den);
    let D = 0;
    for (let c = 0; c < d.u.length; c++) if (d.u[c] === u) D += d.neto[c] * d.dn[c];
    for (let k = 0; k < l.n; k++) if (d.u[l.c[k]] === u) D += l.hecho[k] * d.dn[l.c[k]];
    const tope = m.p['derivados.topeDelta'] * tamano(m, u);
    d.c[u] = tope > 0 ? COSTE_MAX * acotar(D / tope, -1, 1) : 0;
  }
}
function tieneOpciones(d, u) { for (let c = 0; c < d.u.length; c++) if (d.u[c] === u && d.tipo[c] !== DER.FUTURO) return true; return false; }
/** La sonrisa la hacen los clientes: si muchos han comprado seguros, la parte de abajo se encarece. */
function alas(m, u, den) {
  const d = m.deriv;
  let abajo = 0, arriba = 0;
  for (let c = 0; c < d.u.length; c++) {
    if (d.u[c] !== u || d.neto[c] === 0 || d.tipo[c] === DER.FUTURO) continue;
    const k = ln(d.K[c] / d.S[u]);
    if (k < -ALA) abajo += d.neto[c] * d.vega[c]; else if (k > ALA) arriba += d.neto[c] * d.vega[c];
  }
  d.xA[u] = 0.5 * abajo / den; d.xB[u] = 0.5 * arriba / den;
}

/**
 * Topes de lo que admite. Cada uno mira una suma (lo que ya tienen los clientes más lo que piden); si se pasa, se recortan a prorrata los pedidos que
 * empujan hacia ese lado. Los que empujan al contrario y los forzosos pasan siempre; los que llevan límite no cuentan como compensación, que igual no se hacen.
 */
function topar(m, l, u) {
  const d = m.deriv, { p } = m, delta = p['derivados.topeDelta'] * tamano(m, u), vol = volumenDe(m, u), pend = p['derivados.cobertura'] === 'no' ? Infinity : p['derivados.topePendiente'] * vol;
  let futuros = 0, opciones = 0, gamma = 0;
  for (let c = 0; c < d.u.length; c++) {
    if (d.u[c] !== u || d.neto[c] === 0) continue;
    if (d.tipo[c] === DER.FUTURO) futuros += d.neto[c] * d.dn[c]; else { opciones += d.neto[c] * d.dn[c]; gamma += d.neto[c] * d.gam[c]; }
  }
  const falta = sinCubrir(m, u), esFuturo = (c) => (d.tipo[c] === DER.FUTURO ? d.dn[c] : 0), esOpcion = (c) => (d.tipo[c] === DER.FUTURO ? 0 : d.dn[c]);
  for (let vuelta = 0; vuelta < 2; vuelta++) {              // dos veces: un recorte puede deshacer la compensación con que contaba otro
    recortar(d, l, u, esFuturo, futuros, delta);
    recortar(d, l, u, esOpcion, opciones, delta);
    recortar(d, l, u, esFuturo, falta, pend);
    recortar(d, l, u, esOpcion, falta, 2 * pend);
    recortar(d, l, u, (c) => d.gam[c], gamma, p['derivados.topeGamma'] * vol);
  }
}
function recortar(d, l, u, peso, tiene0, tope) {
  let mas = 0, menos = 0, fijoMas = 0, fijoMenos = 0;       // lo que empuja a cada lado, y la parte segura (sin límite de volatilidad)
  let libreMas = 0, libreMenos = 0;                         // lo que se puede recortar
  for (let k = 0; k < l.n; k++) {
    if (d.u[l.c[k]] !== u) continue;
    const x = l.va[k] * peso(l.c[k]), seguro = l.forz[k] || l.lim[k] !== l.lim[k];
    if (x > 0) { mas += x; if (seguro) fijoMas += x; if (!l.forz[k]) libreMas += x; } else if (x < 0) { menos -= x; if (seguro) fijoMenos -= x; if (!l.forz[k]) libreMenos -= x; }
  }
  const sobraMas = tiene0 + mas - fijoMenos - tope, sobraMenos = -tiene0 + menos - fijoMas - tope;
  const f = sobraMas > 0 && libreMas > 0 ? Math.max(0, 1 - sobraMas / libreMas) : 1, g = sobraMenos > 0 && libreMenos > 0 ? Math.max(0, 1 - sobraMenos / libreMenos) : 1;
  if (f === 1 && g === 1) return;
  for (let k = 0; k < l.n; k++) {
    if (d.u[l.c[k]] !== u || l.forz[k]) continue;
    const x = l.va[k] * peso(l.c[k]);
    if (x > 0) l.va[k] *= f; else if (x < 0) l.va[k] *= g;
  }
}

/** Busca la única x que cuadra: x = volatilidad vendida (con los pedidos que se hacen a esa x) / (aguante · capital). A más compras, más cara. */
function subastar(m, l, u, den) {
  const d = m.deriv;
  let V = 0, f = 1, resto = 0;
  for (let c = 0; c < d.u.length; c++) if (d.u[c] === u) V += d.neto[c] * d.vega[c];
  const parte = (k, x) => {                                 // qué parte del pedido k se hace si la volatilidad sube x
    const lim = l.lim[k], c = l.c[k];
    if (l.forz[k] || lim !== lim || d.tipo[c] === DER.FUTURO) return 1;
    const tope = d.x[u] + (lim > 0 ? ln(lim / d.iv[c]) : -Infinity);
    return acotar((l.va[k] > 0 ? tope - x : x - tope) / RAMPA, 0, 1);
  };
  const suma = (x) => {
    let v = V;
    for (let k = 0; k < l.n; k++) if (d.u[l.c[k]] === u && l.va[k] !== 0) v += parte(k, x) * l.va[k] * d.vega[l.c[k]];
    return v - den * x;
  };
  let a = X_MIN, b = X_MAX, x;
  const enMin = suma(a), enMax = suma(b);
  if (enMin <= 0) x = a; else if (enMax >= 0) x = b;
  else { for (let v = 0; v < 40; v++) { const c = (a + b) / 2; if (suma(c) > 0) a = c; else b = c; } x = (a + b) / 2; }
  // en un tope, de lo que empuja más allá solo cabe una parte
  const signo = x === X_MAX && enMax > 0 ? 1 : x === X_MIN && enMin < 0 ? -1 : 0;
  if (signo !== 0) {
    let empuja = 0;
    for (let k = 0; k < l.n; k++) if (d.u[l.c[k]] === u && !l.forz[k] && l.va[k] * signo > 0) empuja += parte(k, x) * Math.abs(l.va[k]) * d.vega[l.c[k]];
    f = empuja > 0 ? acotar(1 - Math.abs(signo > 0 ? enMax : enMin) / empuja, 0, 1) : 1;
  }
  let hechoV = V;
  for (let k = 0; k < l.n; k++) {
    const c = l.c[k];
    if (d.u[c] !== u) continue;
    const pide = Math.abs(l.q[k]);
    if (l.forz[k]) l.hecho[k] = l.q[k];
    else {                                                  // en orden de casilla, y los picos se van acumulando para que alguien se los lleve
      const quiere = Math.abs(l.va[k]) * parte(k, x) * (l.va[k] * signo > 0 && d.vega[c] > 0 ? f : 1), n = Math.min(pide, Math.floor(quiere + resto + 1e-9));
      if (quiere > 0) { resto = Math.min(1, quiere + resto - n); l.hecho[k] = l.q[k] > 0 ? n : -n; }
      d.rechazos[RECHAZO.TOPE] += Math.max(0, Math.floor(pide * parte(k, x)) - n);
    }
    d.vol[c] += Math.abs(l.hecho[k]);
    hechoV += l.hecho[k] * d.vega[c];
  }
  d.x[u] = acotar(hechoV / den, X_MIN, X_MAX);
}

// ---------------------------------------------------------------- cobertura
/** Acciones de cada empresa que deberían tener los clientes para ganar y perder lo mismo que con sus contratos: las que la mesa quiere tener. */
function objetivos(m, l) {
  const d = m.deriv, { M, A, pos } = m, o = m.tmp.objetivoMesa || (m.tmp.objetivoMesa = new Float64Array(M)), D = m.tmp.deltaMesa || (m.tmp.deltaMesa = new Float64Array(d.activo.length));
  o.fill(0); D.fill(0);
  for (let c = 0; c < d.u.length; c++) if (d.u[c] >= 0 && d.neto[c] !== 0) D[d.u[c]] += d.neto[c] * d.dn[c];
  if (l) for (let k = 0; k < l.n; k++) D[d.u[l.c[k]]] += l.hecho[k] * d.dn[l.c[k]];
  for (let u = 0; u < D.length; u++) {
    if (D[u] === 0) continue;
    const n = D[u] / d.S[u];                                // en participaciones del fondo, o en acciones
    if (u !== INDICE) { o[d.activo[u]] += n; continue; }
    for (let j = 0; j < M; j++) if (m.viva[j]) o[j] += n * pos[CTA.FONDO_INDICE * A + j] / m.emitidas[M];
  }
  return o;
}
/** Lo que le falta por cubrir en u, en céntimos y con signo. */
function sinCubrir(m, u) {
  const o = objetivos(m, null);
  if (u !== INDICE) { const j = m.deriv.activo[u]; return (o[j] - tiene(m, j)) * m.precio[j]; }
  let s = 0;
  for (let j = 0; j < m.M; j++) if (m.viva[j]) s += (o[j] - tiene(m, j)) * m.precio[j];
  return s;
}

/**
 * Órdenes de cobertura de hoy. En la subasta, como cualquiera. Fuera, se apuntan (m.tmp.fueraHoy) y se hacen al cierre contra la economía real, con la
 * misma cantidad y el mismo coste. Con el mercado de derivados cerrado, el objetivo es cero: deshace lo que le quede.
 */
export function cubrir(m, l) {
  const d = m.deriv, modo = m.p['derivados.cobertura'], hoy = m.tmp.fueraHoy || (m.tmp.fueraHoy = new Float64Array(m.M));
  hoy.fill(0);
  if (modo === 'no') return;
  const o = objetivos(m, l), enBolsa = modo === 'subasta';
  let total = 0;
  for (let j = 0; j < m.M; j++) if (m.viva[j]) total += Math.abs(o[j] - tiene(m, j)) * m.precio[j];
  if (!(total > 0) && !enBolsa) return;
  const prisa = Math.min(1, 0.3 * total / base(m));
  for (let j = 0; j < m.M; j++) {
    if (!m.viva[j]) continue;
    const meta = Math.round(o[j]), cabe = Math.max(Math.floor((0.6 + 0.4 * prisa) * volumenMedio(m, j)), Math.floor(SUELO_VOLUMEN * m.emitidas[j])), dif = meta - tiene(m, j);
    const q = Math.abs(dif) <= BANDA * Math.abs(meta) ? 0 : acotar(dif, -cabe, cabe);
    if (!enBolsa) { hoy[j] = q; continue; }
    const vuelve = -acotar(d.fuera[j], -cabe, cabe);        // lo cubierto fuera se va trayendo a la bolsa
    hoy[j] = vuelve;
    const n = acotar(q - vuelve, -cabe, cabe);
    if (n !== 0) anadirOrden(m, mesa(m), j, n, m.precio[j] * (1 + (n > 0 ? 1 : -1) * (ORDEN_MIN + ORDEN_MAS * prisa)), ORDEN_DELTA, MOTIVO.COBERTURA);
  }
}

/** Al cierre: lo que ha ganado o perdido la cobertura de fuera (con su dividendo) y lo que se ha movido hoy, pagando lo mismo que en la bolsa. */
export function cerrarCobertura(m) {
  const d = m.deriv, hoy = m.tmp.fueraHoy, l = m.libro, { p } = m;
  d.cobertura = 0;
  for (let o = 0; o < l.n; o++) if (l.motivo[o] === MOTIVO.COBERTURA) d.cobertura += l.ejec[o] * m.precio[l.a[o]];
  for (let j = 0; j < m.M; j++) {
    const q = hoy ? hoy[j] : 0;
    if (d.fuera[j] === 0 && q === 0) continue;
    if (d.fuera[j] !== 0) {
      liquidarFuera(m, j, m.precio[j]);
      const div = Math.round(d.fuera[j] * m.econ.divHoy[j] / m.emitidas[j]);
      if (div > 0) mover(m, CTA.REAL, mesa(m), div, CONCEPTO.OTROS); else if (div < 0) mover(m, mesa(m), CTA.REAL, -div, CONCEPTO.OTROS);
    }
    if (q === 0) continue;
    const horquilla = p['creador.activo'] ? p['mercado.horquilla'] + p['mercado.horquillaVol'] * m.creador.sigma[j] : 0;
    mover(m, mesa(m), CTA.REAL, Math.floor(Math.abs(q) * m.precio[j] * (p['mercado.comision'] + horquilla)), CONCEPTO.OTROS);
    d.fuera[j] += q; d.fueraP[j] = m.precio[j];
    if (p['derivados.cobertura'] === 'fuera') d.cobertura += q * m.precio[j];
  }
}

// ---------------------------------------------------------------- capital
/** Intereses, lo que sobra (a la economía real, que es quien lo puso) y capital. Devuelve true si no puede pagar. */
export function cuentasDeLaMesa(m) {
  const d = m.deriv, t = mesa(m), { i } = m.macro, s = m.saldo[t], devolver = (cuenta, x) => { mover(m, cuenta, CTA.REAL, x, CONCEPTO.OTROS); d.devuelto += x; };
  if (s > 0) mover(m, CTA.REAL, t, Math.round(s * Math.max(0, i) / DIAS_ANIO), CONCEPTO.OTROS);
  else mover(m, t, CTA.REAL, Math.round(-s * Math.max(0, i + RECARGO) / DIAS_ANIO), CONCEPTO.OTROS);
  medirCapital(m);
  if (d.fase !== FASE.ABIERTO) return false;
  const meta = objetivoCapital(m);
  if (d.capital > SOBRA * meta) {
    const x = Math.floor(Math.min((d.capital - meta) / DEVOLVER, Math.max(0, m.saldo[t])));
    devolver(t, x); d.capital -= x;
  }
  const tope = Math.floor(FONDO_MAX * m.mercado.capitalizacion);
  if (d.fondo > tope) { devolver(camara(m), d.fondo - tope); d.fondo = tope; }
  return d.capital <= 0;
}

/**
 * La mesa no puede pagar. Se cierran todos los contratos al precio de cierre: quien debe, paga; el fondo de la cámara tapa lo que puede; si no basta, los que
 * ganaban cobran menos, todos en la misma proporción; y lo que aún falte lo pierde la economía real, que le había prestado. El banco no pone nada.
 */
export function quebrarMesa(m) {
  const d = m.deriv, t = mesa(m), n = nInversores(m), valor = m.tmp.valorCliente || (m.tmp.valorCliente = new Float64Array(m.N));
  const hueco0 = -d.capital;
  let debidos = 0;
  valor.fill(0);
  for (let i = 0; i < n; i++) {
    d.pedidos[i] = 0; d.aparta[i] = 0; d.cierra[i] = 0;
    if (d.cuantos[i] === 0) continue;
    for (let k = i * P, fin = k + P; k < fin; k++) {
      const c = d.pc[k], q = d.pn[k];
      if (c < 0) continue;
      if (d.tipo[c] !== DER.FUTURO) valor[i] += q * d.w[c];
      cambiarPosicion(d, i, c, -q);
    }
    d.valor[i] = 0; d.exp[i] = 0; d.bloqueo[i] = 0;
    if (valor[i] < 0) pagaCliente(m, i, -valor[i]); else debidos += valor[i];
  }
  d.oc.fill(-1);
  medirCapital(m);                                          // ya sin contratos: dinero y acciones
  let h = Math.max(0, debidos - d.capital);
  const pone = Math.min(d.fondo, h);
  mover(m, camara(m), t, pone, CONCEPTO.COMPRAVENTA); d.fondo -= pone; d.delFondo += pone; h -= pone;
  const parte = debidos > 0 ? Math.max(0, 1 - h / debidos) : 0;
  let pagado = 0;
  for (let i = 0; i < n; i++) {
    if (!(valor[i] > 0)) continue;
    const x = Math.floor(parte * valor[i]), pierde = valor[i] - x;
    cobraCliente(m, i, x); pagado += x;
    d.gana[i] -= pierde; d.resultado[m.estr[i]] -= pierde;
  }
  const picos = debidos - Math.min(h, debidos) - pagado;
  mover(m, t, camara(m), picos, CONCEPTO.COMPRAVENTA); d.fondo += picos;
  d.recortado += debidos - pagado;
  for (let c = 0; c < d.u.length; c++) if (d.u[c] >= 0) retirar(m, c);
  for (const v of [d.x, d.xA, d.xB, d.c]) v.fill(0);
  medirCapital(m);
  dotarCuenta(m, t, CAPITAL_NUEVO * objetivoCapital(m) - d.capital);     // una mesa nueva, que se queda sus acciones y las irá vendiendo
  medirCapital(m);
  d.fase = FASE.CERRADO; d.abreDia = m.dia + CIERRE; d.quiebras++; d.ultimaQuiebra = m.dia;
  anunciar(m, 'quiebra', hueco0);
}

/** Abre el mercado (o vuelve a abrirlo): la mesa y la cámara reciben su dinero. */
export function inaugurar(m) {
  const d = m.deriv, primera = d.fase === FASE.SIN_ABRIR;
  if (primera) { dotarCuenta(m, mesa(m), objetivoCapital(m)); medirCapital(m); }
  // la nueva heredó las acciones de la que quebró: si al deshacerlas se ha quedado sin nada, vuelve a poner el dinero quien lo puso, que si no quebraría esta misma noche
  else if (d.capital <= 0) { dotarCuenta(m, mesa(m), CAPITAL_NUEVO * objetivoCapital(m) - d.capital); medirCapital(m); }
  d.fondo += dotarCuenta(m, camara(m), FONDO_INICIAL * m.mercado.capitalizacion - d.fondo);
  d.fase = FASE.ABIERTO;
  anunciar(m, primera ? 'apertura' : 'reapertura', d.capital);
}
