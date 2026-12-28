// Lo que le pasa a un contrato, caso a caso y con las cuentas hechas a mano.
import './estrategias.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { avanzarDia } from '../../js/motor/motor.js';
import { K, CTA, CONCEPTO, DER, FUND, FUND_N, MOTIVO, SUCESO } from '../../js/motor/contratos.js';
import { mover, repartirPorAcciones, vaciarLibro } from '../../js/motor/libro.js';
import { mesa, camara, posicionDe, partirContratos, cobrarDeuda, altaInversor, patrimonio, mediaHorquilla, tasa, FASE } from '../../js/motor/mundo.js';
import { abrirDerivados, negociarDerivados, cerrarDerivados } from '../../js/motor/derivados/derivados.js';
import { inaugurar, medirCapital, objetivoCapital } from '../../js/motor/derivados/mesa.js';
import { pasoSucesos } from '../../js/motor/economia/sucesos.js';
import { pasoRiesgos } from '../../js/motor/banca/riesgos.js';
import { arruinar } from '../../js/motor/evolucion/poblacion.js';
import { mundoAbierto, manos, contrato, dar, pedir, ponerSaldo, quitarAcciones, cuadra } from './comunes.js';

/** Una noche suelta: la bolsa cierra con el fondo índice a `S` y sin operaciones. Los patrimonios, como los deja el cierre: sin contar los contratos. */
const noche = (m, S) => {
  vaciarLibro(m.libro);
  if (S) m.precio[m.M] = Math.round(S);
  for (let i = 0; i < m.N; i++) if (m.vivo[i]) m.patr[i] = patrimonio(m, i) - m.deriv.valor[i] + m.deriv.debe[i];
  cerrarDerivados(m);
};
const futuro = (m) => contrato(m, (c, d) => d.u[c] === 0 && d.tipo[c] === DER.FUTURO);
const opcion = (m, tipo, k = 1) => { const { S } = m.deriv; return contrato(m, (c, d) => d.u[c] === 0 && d.tipo[c] === tipo && Math.abs(d.K[c] / S[0] - k) < 0.12); };
/** Hace que el contrato c venza hoy. */
const venceHoy = (m, c) => { m.deriv.vence[c] = m.dia; };

test('vencimiento: la opción paga la diferencia y el futuro su última variación; después no queda nada', () => {
  const m = mundoAbierto(), d = m.deriv, [a, b] = manos(m), put = opcion(m, DER.VENTA), fut = futuro(m), S = d.S[0] * 0.9;
  dar(m, a, put, 3); dar(m, a, fut, -2); dar(m, b, put, -1); dar(m, b, fut, 1);
  for (const i of [a, b]) ponerSaldo(m, K + i, 1e9);
  venceHoy(m, put); venceHoy(m, fut);
  const w = d.w[fut], P = d.K[put], mp = d.mult[put], mf = d.mult[fut];
  noche(m, S);
  const paga = Math.round(mp * (P - Math.round(S))), varia = Math.round(mf * Math.round(S)) - w;
  assert.ok(paga > 0 && varia < 0);
  assert.equal(m.saldo[K + a], 1e9 + 3 * paga - 2 * varia); assert.equal(m.saldo[K + b], 1e9 - paga + varia);
  assert.equal(d.u[put], -1); assert.equal(d.u[fut], -1); assert.equal(d.cuantos[a] + d.cuantos[b], 0);
  assert.equal(m.sucesos.filter((s) => s.tipo === SUCESO.VENCIMIENTO).length, 1);
  cuadra(m);
});

test('comprar: se paga al cierre, con horquilla y tasa, no se cobra lo que se movió hoy y no se gasta lo que no se tiene', () => {
  const m = mundoAbierto(), d = m.deriv, [a, b, z] = manos(m), c = opcion(m, DER.COMPRA);
  ponerSaldo(m, K + a, 5e7); ponerSaldo(m, K + b, 5e7);
  abrirDerivados(m); pedir(m, a, c, 2); pedir(m, b, c, 2, 0.0001); pedir(m, z, c, 0);
  assert.ok(d.aparta[a] >= 2 * d.cot[c]);
  vaciarLibro(m.libro); negociarDerivados(m);
  noche(m, 1.05 * m.precio[m.M]);
  assert.equal(posicionDe(d, a, c), 2);
  assert.equal(m.saldo[K + a], 5e7 - 2 * (d.w[c] + mediaHorquilla(m, c, d.w[c], 1) + tasa(m, c)));
  assert.equal(d.gana[a], 0); assert.equal(d.aparta[a], 0, 'lo apartado se suelta al hacerse el pedido');
  assert.equal(posicionDe(d, b, c), 0, 'su límite de volatilidad era imposible'); assert.equal(m.saldo[K + b], 5e7);
  assert.equal(d.pedidos[a], 0); assert.equal(d.pedidos[b], 1);
  cuadra(m);
  // con el dinero justo para uno, uno
  const n = mundoAbierto(), e = n.deriv;
  abrirDerivados(n); ponerSaldo(n, K + a, 3e8); pedir(n, a, c, 5); vaciarLibro(n.libro); negociarDerivados(n);
  ponerSaldo(n, K + a, Math.round(1.6 * e.cot[c])); noche(n);
  assert.equal(posicionDe(e, a, c), 1); assert.ok(n.saldo[K + a] >= 0 && e.debe[a] === 0);
  cuadra(n);
});

test('lo que se queda a medias sigue: el pedido insiste, revisar sin nombrarlo no lo borra, y la mesa vuelve cada día por lo que le falta', () => {
  const m = mundoAbierto(), d = m.deriv, [a] = manos(m), c = opcion(m, DER.COMPRA), otro = opcion(m, DER.VENTA);
  ponerSaldo(m, K + a, 1e11);
  for (const [i, v] of Object.entries(d.neto)) if (v !== 0) assert.fail(`contrato ${i} con posiciones`);
  const paso = () => { vaciarLibro(m.libro); m.sucesos.length = 0; abrirDerivados(m); };
  const cierra = () => { negociarDerivados(m); const ordenes = Array.from({ length: m.libro.n }, (_, o) => [m.libro.a[o], m.libro.cant[o]]); noche(m); m.dia++; return ordenes; };
  paso(); pedir(m, a, c, 200); const o1 = cierra(), n1 = posicionDe(d, a, c);
  assert.ok(n1 > 0 && n1 < 200, `${n1} de 200`); assert.equal(d.pedidos[a], 1); assert.ok(o1.length > 0);
  // hoy revisa y habla de otro contrato: el primero sigue en pie; y como la mesa no consiguió ni una acción ayer, vuelve a pedirlas
  m.p['derivados.topePendiente'] = 2; m.p['derivados.topeGamma'] = 1; m.p['derivados.topeDelta'] = 0.1;
  paso(); pedir(m, a, otro, 1); assert.equal(d.pedidos[a], 2);
  const o2 = cierra(), n2 = posicionDe(d, a, c);
  assert.ok(n2 > n1); assert.equal(posicionDe(d, a, otro), 1);
  for (const [j, q] of o1) assert.ok(o2.some(([k, r]) => k === j && Math.sign(r) === Math.sign(q)), `la mesa ha olvidado la empresa ${j}`);
  cuadra(m);
});

test('el último día no se opera: ni se puede ganar seguro, ni se paga la horquilla por cerrar', () => {
  const m = mundoAbierto(), d = m.deriv, [a, b] = manos(m), c = opcion(m, DER.VENTA);
  ponerSaldo(m, K + a, 1e9); ponerSaldo(m, K + b, 1e9); dar(m, b, c, 1);
  venceHoy(m, c); abrirDerivados(m); pedir(m, a, c, -2); pedir(m, b, c, 0);
  noche(m, m.precio[m.M]); // sin negociar
  assert.equal(d.vol[c], 0);
  assert.equal(m.saldo[K + a], 1e9); cuadra(m);
});

test('split y contrasplit, con la mesa en corto: los contratos valen lo mismo y las cuentas cuadran', () => {
  for (const precio of [60000, 150]) {
    const m = mundoAbierto(), d = m.deriv, [a] = manos(m), u = d.activo.findIndex((x, k) => k > 0 && x >= 0 && x !== m.banco), j = d.activo[u], t = mesa(m) * m.A + j;
    const mias = Array.from(d.u, (x, c) => (x === u ? c : -1)).filter((c) => c >= 0);
    m.emitidas[j] += 0; m.pos[CTA.REAL * m.A + j] += m.pos[t] + 1234; m.pos[t] = -1234; d.fuera[j] = -57; d.fueraP[j] = precio;
    m.precio[j] = precio; d.S[u] = precio;
    dar(m, a, mias[0], 1);
    const antes = mias.map((c) => [d.mult[c] * d.K[c], d.w[c]]), exigible = d.mult[mias[0]] * d.S[u], factor = precio > 1000 ? 10 : 0.1;
    m.sucesos.length = 0; pasoSucesos(m);
    assert.ok(m.sucesos.some((s) => s.tipo === SUCESO.SPLIT && s.casilla === j));
    abrirDerivados(m);
    mias.forEach((c, k) => { assert.ok(Math.abs(d.mult[c] * d.K[c] / (antes[k][0] || 1) - (antes[k][0] ? 1 : 0)) < 1e-9); assert.equal(d.w[c], antes[k][1]); });
    assert.ok(Math.abs(d.mult[mias[0]] * d.S[u] / exigible - 1) < 1e-9);
    assert.equal(m.pos[t], factor === 10 ? -12340 : -124); assert.equal(d.fuera[j], factor === 10 ? -570 : -5);
    m.patr[a] = patrimonio(m, a);
    for (let i = 0; i < m.N; i++) if (m.vivo[i]) m.patr[i] = patrimonio(m, i);
    cuadra(m, `factor ${factor}`);
  }
});

test('dividendo con la mesa en corto: lo paga ella y los demás cobran lo suyo por acción', () => {
  const m = mundoAbierto(), j = m.deriv.activo[1], t = mesa(m), [a] = manos(m), D = m.emitidas[j];
  m.pos[CTA.REAL * m.A + j] += m.pos[t * m.A + j]; m.pos[t * m.A + j] = 0;
  const corto = Math.floor(0.015 * D), mia = m.pos[(K + a) * m.A + j];
  m.pos[t * m.A + j] = -corto; m.pos[(K + a) * m.A + j] += corto;
  const sTa = m.saldo[t], sA = m.saldo[K + a], de = m.saldo[CTA.REAL];
  assert.equal(repartirPorAcciones(m, CTA.CENTRAL, j, 7 * D + 13, CONCEPTO.DIVIDENDO), 7 * D + 13);
  assert.ok(Math.abs(m.saldo[t] - sTa + 7 * corto) <= 2); assert.ok(Math.abs(m.saldo[K + a] - sA - 7 * (mia + corto)) <= 2);
  assert.ok(m.saldo[CTA.REAL] >= de);
  for (let i = 0; i < m.N; i++) if (m.vivo[i]) m.patr[i] = patrimonio(m, i);
  cuadra(m);
});

test('quiebra de una empresa: esa mañana la opción de venta paga lo pactado entero, la de compra nada y el futuro baja a cero', () => {
  const m = mundoAbierto(), d = m.deriv, [a, b] = manos(m), u = d.activo.findIndex((x, k) => k > 0 && x >= 0 && x !== m.banco), j = d.activo[u];
  const put = contrato(m, (c) => d.u[c] === u && d.tipo[c] === DER.VENTA), call = contrato(m, (c) => d.u[c] === u && d.tipo[c] === DER.COMPRA), fut = contrato(m, (c) => d.u[c] === u && d.tipo[c] === DER.FUTURO);
  dar(m, a, put, 2); dar(m, a, call, 1); dar(m, a, fut, -1); dar(m, b, put, -1);
  ponerSaldo(m, K + b, 1e9);
  const paga = Math.round(d.mult[put] * d.K[put]), w = d.w[fut], sa = m.saldo[K + a];
  m.pos[mesa(m) * m.A + j] -= 40; m.pos[j] += 40; d.fuera[j] = 25; d.fueraP[j] = m.precio[j];
  m.fund[j * FUND_N + FUND.VC] = -1; m.sucesos.length = 0; pasoSucesos(m); abrirDerivados(m);
  assert.equal(m.saldo[K + a], sa + 2 * paga + w); assert.equal(m.saldo[K + b], 1e9 - paga);
  assert.equal(d.activo[u], -1); assert.ok(!Array.from(d.u).includes(u)); assert.equal(d.fuera[j], 0); assert.equal(m.pos[mesa(m) * m.A + j], 0);
  for (let i = 0; i < m.N; i++) if (m.vivo[i]) m.patr[i] = patrimonio(m, i);
  cuadra(m);
});

test('impago: paga primero el cliente, después el fondo de la cámara y después la mesa; el banco, nada; y se devuelve en el orden contrario', () => {
  const m = mundoAbierto(), d = m.deriv, [a] = manos(m), fut = futuro(m), banco = m.saldo[CTA.BANCO];
  quitarAcciones(m, a); dar(m, a, fut, -40); ponerSaldo(m, K + a, 1e6);
  mover(m, camara(m), CTA.REAL, d.fondo - 3e5, CONCEPTO.OTROS); d.fondo = 3e5;
  const w = d.w[fut];
  noche(m, 1.2 * m.precio[m.M]);
  const debia = 40 * (d.w[fut] - w), falta = debia - 1e6;
  assert.ok(falta > 3e5);
  assert.equal(m.saldo[K + a], 0); assert.equal(d.debe[a], falta); assert.equal(d.debeMesa[a], falta - 3e5); assert.equal(d.fondo, 0); assert.equal(d.cuantos[a], 0);
  assert.equal(m.saldo[CTA.BANCO], banco); assert.equal(d.cuantosImpagos, 1); assert.equal(m.sucesos.at(-1).tipo, SUCESO.IMPAGO);
  cuadra(m);
  ponerSaldo(m, K + a, falta - 1e5); const s = m.saldo[mesa(m)];
  cobrarDeuda(m, a);
  assert.equal(m.saldo[mesa(m)], s + falta - 3e5); assert.equal(d.fondo, 2e5); assert.equal(d.debe[a], 1e5); assert.equal(d.debeMesa[a], 0);
});

test('adelanto: quien tiene acciones de sobra conserva sus contratos y al día siguiente se le venden para pagar', () => {
  const m = mundoAbierto(), d = m.deriv, [a] = manos(m), fut = futuro(m);
  dar(m, a, fut, -3); ponerSaldo(m, K + a, 0);
  noche(m, 1.03 * m.precio[m.M]);
  assert.ok(d.debe[a] > 0); assert.equal(posicionDe(d, a, fut), -3); assert.equal(d.cuantosImpagos, 0); assert.ok(d.adelantos > 0);
  cuadra(m);
  m.dia++; vaciarLibro(m.libro); m.sucesos.length = 0; abrirDerivados(m); pasoRiesgos(m);
  const l = m.libro, suyas = Array.from({ length: l.n }, (_, o) => o).filter((o) => l.t[o] === K + a);
  assert.ok(suyas.length > 0 && suyas.every((o) => l.cant[o] < 0 && l.motivo[o] === MOTIVO.MARGEN));
  assert.ok(suyas.reduce((s, o) => s - l.cant[o] * m.precio[l.a[o]], 0) >= d.debe[a]);
});

test('quiebra de la mesa con el banco sin capital: el banco no pone un céntimo, los que ganaban cobran menos en proporción y el mercado cierra 63 sesiones', () => {
  const m = mundoAbierto(), d = m.deriv, [a, b, z] = manos(m), put = opcion(m, DER.VENTA, 0.95), t = mesa(m);
  dar(m, a, put, 7); dar(m, b, put, 3); dar(m, z, put, -1); ponerSaldo(m, K + z, 1e9);
  ponerSaldo(m, CTA.BANCO, 0);
  let acciones = 0;
  for (let j = 0; j < m.M; j++) acciones += m.pos[t * m.A + j] * m.precio[j];
  const S = Math.round(0.5 * m.precio[m.M]);
  mover(m, camara(m), CTA.REAL, d.fondo - 1e4, CONCEPTO.OTROS); d.fondo = 1e4;
  ponerSaldo(m, t, -Math.round(acciones) + 1e6);
  const [sa, sb, sz] = [a, b, z].map((i) => m.saldo[K + i]);
  m.macro.i = -0.0025;                                  // con el recargo da cero: sin intereses, para hacer la cuenta a mano
  let otros = 0;
  for (let c = 0; c < d.u.length; c++) if (d.u[c] >= 0 && c !== put) otros += Math.abs(d.neto[c]);
  assert.equal(otros, 0);
  noche(m, S);
  const v = d.quiebras === 1 ? m.saldo[K + z] : NaN, w = sz - v, debidos = 10 * w, hay = 1e6 + 1e4 + w, f = hay / debidos;
  assert.ok(w > 0 && f > 0 && f < 1, `${w} ${f}`);
  assert.ok(Math.abs(m.saldo[K + a] - sa - Math.floor(f * 7 * w)) <= 1); assert.ok(Math.abs(m.saldo[K + b] - sb - Math.floor(f * 3 * w)) <= 1);
  assert.equal(m.saldo[CTA.BANCO], 0); assert.ok(d.fondo >= 0 && d.fondo <= 2);
  assert.equal(d.recortado, debidos - (m.saldo[K + a] - sa) - (m.saldo[K + b] - sb));
  assert.ok(Math.abs(d.capital / (0.5 * objetivoCapital(m)) - 1) < 1e-6);
  assert.equal(d.fase, FASE.CERRADO); assert.equal(d.abreDia, m.dia + 63); assert.ok(d.u.every((u) => u < 0)); assert.equal(d.cuantos.reduce((s, x) => s + x), 0);
  cuadra(m);
  m.dia++;
  let vende = 0;
  while (m.dia < d.abreDia) { avanzarDia(m); cuadra(m, `día ${m.dia}`); assert.equal(d.fase, FASE.CERRADO); for (let o = 0; o < m.libro.n; o++) if (m.libro.motivo[o] === MOTIVO.COBERTURA) vende++; }
  assert.ok(vende > 0 || acciones === 0, 'la mesa nueva deshace la cobertura de la vieja');
  avanzarDia(m); assert.equal(d.fase, FASE.ABIERTO); assert.ok(m.sucesos.some((s) => s.tipo === SUCESO.MESA && s.quien === 'reapertura')); cuadra(m);
});

test('reapertura: si la mesa nueva ha perdido todo deshaciendo lo heredado, vuelve a tener medio capital; si le queda algo, nadie pone nada', () => {
  for (const [queda, toca] of [[-1e6, true], [1e6, false]]) {
    const m = mundoAbierto(), d = m.deriv, t = mesa(m);
    d.fase = FASE.CERRADO; d.quiebras = 1;
    medirCapital(m); ponerSaldo(m, t, m.saldo[t] - Math.round(d.capital) + queda); medirCapital(m);
    const puesto = d.puesto;
    inaugurar(m);
    assert.equal(d.fase, FASE.ABIERTO);
    if (toca) assert.ok(Math.abs(d.capital / (0.5 * objetivoCapital(m)) - 1) < 1e-6 && d.puesto > puesto); else assert.equal(d.capital, queda);
    cuadra(m);
  }
});

test('bipartición: el contrato impar se lo queda la madre, y las deudas se parten al céntimo', () => {
  const m = mundoAbierto(), d = m.deriv, [a] = manos(m), c1 = opcion(m, DER.VENTA), c2 = futuro(m), h = altaInversor(m, m.estr[a], a);
  dar(m, a, c1, 5); dar(m, a, c2, -5); d.debe[a] = 7; d.debeMesa[a] = 3; m.saldo[K + a] += 0;
  partirContratos(m, a, h);
  assert.deepEqual([posicionDe(d, a, c1), posicionDe(d, h, c1), posicionDe(d, a, c2), posicionDe(d, h, c2)], [3, 2, -3, -2]);
  assert.deepEqual([d.debe[a], d.debe[h], d.debeMesa[a], d.debeMesa[h]], [4, 3, 2, 1]);
  assert.equal(d.neto[c1], 5); assert.equal(d.largos[c2], 0);
  m.patr[a] = patrimonio(m, a); m.patr[h] = patrimonio(m, h); cuadra(m);
});

test('ruina: responde también con sus acciones, y quien ocupe su casilla esa noche no hereda nada', () => {
  const m = mundoAbierto(), d = m.deriv, [a] = manos(m), put = opcion(m, DER.VENTA), banco = m.saldo[CTA.BANCO];
  dar(m, a, put, -3); ponerSaldo(m, K + a, 0); pedir(m, a, futuro(m), 2); assert.equal(d.pedidos[a], 1); d.cierra[a] = 2;
  const debe = 3 * d.w[put], mesaAntes = m.saldo[mesa(m)];
  arruinar(m, a, 'gastos');
  assert.equal(m.saldo[mesa(m)], mesaAntes + debe, 'la mesa cobra entero de la venta de sus acciones'); assert.equal(m.saldo[CTA.BANCO], banco);
  const n = altaInversor(m, m.estr[manos(m)[0]]);
  assert.ok(n <= a);
  for (const v of ['cuantos', 'pedidos', 'valor', 'exp', 'bloqueo', 'aparta', 'debe', 'debeMesa', 'gana', 'cierra']) assert.equal(d[v][a], 0, v);
  // y si ni con sus acciones llega, lo ponen el fondo y la mesa
  const x = mundoAbierto();
  quitarAcciones(x, a); dar(x, a, put, -3); ponerSaldo(x, K + a, 100); const caja = x.saldo[CTA.BANCO];
  arruinar(x, a, 'gastos');
  assert.equal(x.saldo[CTA.BANCO], caja); assert.equal(x.deriv.perdido, debe - 100); assert.equal(x.sucesos.at(-1).deudaCamara, debe - 100);
  for (const y of [m, x]) { for (let i = 0; i < y.N; i++) if (y.vivo[i]) y.patr[i] = patrimonio(y, i); cuadra(y); }
});

test('un cierre forzoso se hace entero aunque la volatilidad esté en su tope, y un capital negativo no rompe nada', () => {
  const m = mundoAbierto(), d = m.deriv, [a, b, z] = manos(m), c = opcion(m, DER.VENTA);
  m.p['derivados.aguante'] = 0.02; m.p['derivados.capital'] = 0.002; m.p['derivados.topeDelta'] = 0.1; m.p['derivados.topeGamma'] = 1; m.p['derivados.topePendiente'] = 2;
  for (const i of [a, b, z]) ponerSaldo(m, K + i, 1e11);
  dar(m, a, c, -60); dar(m, z, c, 90);
  d.capital = -5e6;
  abrirDerivados(m); d.cierra[a] = 1; pedir(m, b, c, 100); vaciarLibro(m.libro); negociarDerivados(m);
  assert.equal(d.x[0], 1);
  for (let o = 0; o < m.libro.n; o++) assert.ok(m.libro.pLim[o] > 0 && Number.isFinite(m.libro.cant[o]));
  noche(m);
  assert.equal(posicionDe(d, a, c), 0); assert.equal(posicionDe(d, b, c), 0, 'comprar más ya no cabe'); assert.ok(d.rechazos[4] >= 100);
  cuadra(m);
});

test('garantía: no se abre lo que no se puede garantizar, y a quien no le llega se le cierra lo justo', () => {
  const m = mundoAbierto(), d = m.deriv, [a, b] = manos(m), fut = futuro(m);
  quitarAcciones(m, a); quitarAcciones(m, b);
  ponerSaldo(m, K + a, 3e7); ponerSaldo(m, K + b, 3e7);
  m.p['derivados.topePendiente'] = 2; m.p['derivados.topeDelta'] = 0.1;
  abrirDerivados(m); pedir(m, a, fut, -1000); vaciarLibro(m.libro); negociarDerivados(m); noche(m);
  const n = -posicionDe(d, a, fut);
  assert.ok(n > 0 && n < 1000); assert.ok(m.saldo[K + a] >= d.bloqueo[a]); assert.ok(d.rechazos[2] + d.rechazos[3] > 0);
  dar(m, b, fut, -20); ponerSaldo(m, K + b, Math.round(0.6 * d.bloqueo[b]));
  noche(m, m.precio[m.M]); assert.equal(d.cierra[b], 2);
  m.dia++; abrirDerivados(m); vaciarLibro(m.libro); negociarDerivados(m); noche(m);
  const q = -posicionDe(d, b, fut);
  assert.ok(q >= 10 && q <= 13, `quedan ${q}`); assert.equal(d.debe[b], 0);
  cuadra(m);
});
