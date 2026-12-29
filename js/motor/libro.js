// Contabilidad y órdenes del día. mover() es el ÚNICO modo de mover dinero: la suma de todos los saldos no cambia nunca.
import { CTA, K, CONCEPTO, CONCEPTO_N } from './contratos.js';

const TOPE = 1e15;

/** Cuenta de caja de la empresa j. El banco cotizado tiene la suya en CTA.BANCO. */
export function cuentaEmpresa(m, j) { return j === m.banco ? CTA.BANCO : K + m.N + j; }
/** Cuenta (y fila de pos) del inversor de la casilla i. */
export function cuentaInversor(i) { return K + i; }

/**
 * Mueve céntimos (entero ≥ 0) de una cuenta a otra. No comprueba si hay saldo: eso es cosa de quien llama.
 * Apunta el flujo del día en m.flujo[concepto] y, si toca a un inversor, en m.flujoEstr[estr * CONCEPTO_N + concepto]
 * (con signo: + lo que recibe, − lo que paga).
 */
export function mover(m, de, a, centimos, concepto = CONCEPTO.OTROS) {
  if (!(centimos >= 0) || centimos !== Math.floor(centimos) || centimos > TOPE) {
    throw new Error(`mover: importe no válido (${centimos}) de ${de} a ${a}, concepto ${concepto}, día ${m.dia}`);
  }
  if (centimos === 0 || de === a) return;
  m.saldo[de] -= centimos;
  m.saldo[a] += centimos;
  m.flujo[concepto] += centimos;
  const fin = K + m.N - (m.deriv ? 2 : 0);             // la mesa y la cámara no son de ninguna estrategia
  if (de >= K && de < fin) m.flujoEstr[m.estr[de - K] * CONCEPTO_N + concepto] -= centimos;
  if (a >= K && a < fin) m.flujoEstr[m.estr[a - K] * CONCEPTO_N + concepto] += centimos;
}

/**
 * Reparte `total` céntimos de la cuenta `de` entre los titulares del activo a, en proporción a sus acciones.
 * Exacto: se asigna por acumulado y no sobra ni falta un céntimo. Devuelve lo repartido.
 * Si la mesa de derivados está en corto, debe acciones que otros tienen: pone ella lo que les toca de más.
 */
export function repartirPorAcciones(m, de, a, total, concepto) {
  const { pos, A } = m, T = K + m.N, D = m.emitidas[a];
  if (!(D > 0) || !(total > 0)) return 0;
  const corto = m.deriv ? Math.max(0, -pos[(T - 2) * A + a]) : 0, pone = corto > 0 ? Math.round(total * corto / D) : 0, titulos = D + corto, reparte = total + pone;
  if (pone > 0) mover(m, T - 2, de, pone, concepto);
  let acum = 0, dado = 0;
  for (let t = 0, q = a; t < T; t++, q += A) {
    const n = pos[q];
    if (n <= 0) continue;
    acum += n;
    const hasta = acum === titulos ? reparte : Math.min(reparte, Math.floor(acum * reparte / titulos));
    mover(m, de, t, hasta - dado, concepto);
    dado = hasta;
  }
  return dado - pone;
}

/**
 * Comprueba el mundo entero. ok = la suma de saldos es la inicial (===), las acciones de cada activo suman las emitidas (===),
 * todo es entero, no hay cortos (salvo los de la mesa de derivados) y las casillas vacías están a cero. Con derivados, además, la cámara tiene justo su fondo
 * y cada contrato, tantos compradores como vendedores contando a la mesa.
 */
export function cuadre(m) {
  const { saldo, pos, emitidas, N, M, A } = m, T = K + N, errores = [];
  let dinero = 0, positivos = 0;
  for (let c = 0; c < saldo.length; c++) {
    const s = saldo[c];
    if (s !== Math.floor(s)) errores.push(`saldo no entero en la cuenta ${c}: ${s}`);
    dinero += s;
    if (s > 0) positivos += s;
  }
  if (dinero !== m.dineroTotal) errores.push(`dinero: suman ${dinero} y deberían ser ${m.dineroTotal}`);
  if (positivos > TOPE) errores.push(`los saldos positivos pasan de 10^15 (${positivos})`);
  const suma = new Float64Array(A);
  for (let t = 0, q = 0; t < T; t++) {
    const servicio = m.deriv && t >= T - 2, muerto = t >= K && !m.vivo[t - K] && !servicio;
    if (muerto && saldo[t] !== 0) errores.push(`casilla vacía ${t - K} con saldo ${saldo[t]}`);
    for (let a = 0; a < A; a++, q++) {
      const n = pos[q];
      if (n === 0) continue;
      suma[a] += n;
      if (n < 0 && !(servicio && t === T - 2)) errores.push(`posición negativa: cuenta ${t}, activo ${a}: ${n}`);
      if (muerto) errores.push(`casilla vacía ${t - K} con acciones de ${a}`);
    }
  }
  for (let a = 0; a < A; a++) {
    if (suma[a] !== emitidas[a]) errores.push(`activo ${a}: hay ${suma[a]} acciones y emitidas ${emitidas[a]}`);
    if (a < M && !m.viva[a] && (emitidas[a] !== 0 || saldo[T + a] !== 0)) errores.push(`empresa ${a} cerrada con restos`);
    if ((a >= M || m.viva[a]) && !(m.precio[a] >= 1 && m.precio[a] === Math.floor(m.precio[a]))) errores.push(`precio no válido en ${a}: ${m.precio[a]}`);
  }
  if (m.deriv) cuadreDerivados(m, errores);
  if (m.metal) for (let g = 0; g < m.metal.G; g++) {     // el metal solo aparece en las minas y solo desaparece en la joyería y la industria
    const mt = m.metal, a = mt.a[g];
    if (emitidas[a] !== mt.inicial[g] + mt.minado[g] - mt.consumido[g]) errores.push(`metal ${a}: hay ${emitidas[a]} onzas y deberían ser ${mt.inicial[g] + mt.minado[g] - mt.consumido[g]}`);
  }
  return { ok: errores.length === 0, dinero, positivos, errores };
}

function cuadreDerivados(m, errores) {
  const d = m.deriv, porCliente = d.pc.length / m.N, neto = new Float64Array(d.u.length), largos = new Float64Array(d.u.length), caja = m.saldo[K + m.N - 1];
  if (caja !== d.fondo || d.fondo < 0) errores.push(`cámara: tiene ${caja} y su fondo es ${d.fondo}`);
  for (let i = 0; i < m.N; i++) {
    let n = 0;
    for (let k = i * porCliente; k < (i + 1) * porCliente; k++) {
      const c = d.pc[k];
      if (c < 0) continue;
      n++; neto[c] += d.pn[k]; largos[c] += Math.max(0, d.pn[k]);
      if (d.u[c] < 0) errores.push(`el inversor ${i} tiene el contrato ${c}, que ya no existe`);
    }
    if (n !== d.cuantos[i]) errores.push(`el inversor ${i} tiene ${n} contratos y constan ${d.cuantos[i]}`);
    if (!m.vivo[i] && (n || d.debe[i] || d.pedidos[i] || d.valor[i])) errores.push(`casilla vacía ${i} con contratos, pedidos o deudas en la cámara`);
    if (!(d.debe[i] >= d.debeMesa[i] && d.debeMesa[i] >= 0) || d.debe[i] !== Math.floor(d.debe[i])) errores.push(`deuda mal apuntada en la cámara: ${i}`);
  }
  for (let c = 0; c < neto.length; c++) {
    if (neto[c] !== d.neto[c] || largos[c] !== d.largos[c]) errores.push(`contrato ${c}: los inversores suman ${neto[c]} y constan ${d.neto[c]}`);
    if (d.w[c] !== Math.floor(d.w[c])) errores.push(`el contrato ${c} no vale céntimos enteros: ${d.w[c]}`);
  }
}

// ---------------------------------------------------------------- órdenes del día
/** Libro vacío. Orden o: t cuenta, a activo, cant (> 0 compra), pLim céntimos, delta, motivo, ejec (con el signo de cant). */
export function crearLibro(m, cap = 4096) {
  return { n: 0, cap, t: new Int32Array(cap), a: new Int32Array(cap), cant: new Int32Array(cap), pLim: new Float64Array(cap),
    delta: new Float64Array(cap), motivo: new Uint8Array(cap), ejec: new Int32Array(cap), sig: new Int32Array(cap),
    cabeza: new Int32Array(m.A).fill(-1), cola: new Int32Array(m.A).fill(-1) };
}
export function vaciarLibro(libro) { libro.n = 0; libro.cabeza.fill(-1); libro.cola.fill(-1); }

/**
 * Añade una orden y devuelve su número (−1 si cant es 0 o el activo no cotiza).
 *  · t < K+N: un titular con fila en pos (institución o inversor).
 *  · t = K+N+a: la propia empresa a sobre sus acciones. Vender = EMITIR (ampliación); comprar = AMORTIZAR (recompra).
 *  · Los fondos (a ≥ M) son suscripciones y reembolsos: se ejecutan al valor liquidativo, sin mirar pLim ni delta.
 * Las órdenes de un activo se recorren con: for (let o = libro.cabeza[a]; o >= 0; o = libro.sig[o])
 */
export function anadirOrden(m, t, a, cant, pLim, delta, motivo) {
  cant = Math.trunc(cant);
  if (!cant || (a < m.M && !m.viva[a])) return -1;
  if (cant !== cant || !(pLim > 0) || !(delta > 0)) throw new Error(`orden no válida: cuenta ${t}, activo ${a}, ${cant} a ${pLim} (δ ${delta})`);
  if (t >= K + m.N && t !== K + m.N + a) throw new Error(`una empresa solo opera con sus propias acciones (cuenta ${t}, activo ${a})`);
  const l = m.libro;
  if (l.n === l.cap) crecer(l);
  const o = l.n++;
  l.t[o] = t; l.a[o] = a; l.cant[o] = cant; l.pLim[o] = pLim; l.delta[o] = delta; l.motivo[o] = motivo; l.ejec[o] = 0; l.sig[o] = -1;
  if (l.cola[a] < 0) l.cabeza[a] = o; else l.sig[l.cola[a]] = o;
  l.cola[a] = o;
  return o;
}
function crecer(l) {
  l.cap *= 2;
  for (const c of ['t', 'a', 'cant', 'pLim', 'delta', 'motivo', 'ejec', 'sig']) {
    const viejo = l[c];
    l[c] = new viejo.constructor(l.cap);
    l[c].set(viejo);
  }
}

/** Anota un suceso del día en m.sucesos (se vacía al empezar cada día). datos: { empresa, inversor, valor, … } solo números y textos. */
export function anotarSuceso(m, tipo, datos = {}) { m.sucesos.push({ dia: m.dia, tipo, ...datos }); }
