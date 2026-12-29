// Casos a mano: la subasta contra la curva de fuera, el borde de la banda, la custodia, el margen, el embargo, la ruina, la bipartición, el cambio de
// estrategia y el tope de accionista, con el metal de por medio.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mundoMetal, manos, ponerSaldo, darMetal, quitarAcciones, cuadra, PEQUENO } from './comunes.js';
import { crearMundo, avanzarDia, serializar, restaurar, huella, clonar, aplicarParametros } from '../../js/motor/motor.js';
import { K, F, CTA, MOTIVO, CONCEPTO } from '../../js/motor/contratos.js';
import { anadirOrden, vaciarLibro } from '../../js/motor/libro.js';
import { exp, ln } from '../../js/motor/mates.js';
import { abrirMetales, subastaMetales } from '../../js/motor/metales/metales.js';
import { BANDA } from '../../js/motor/mercado/subasta.js';
import { arruinar } from '../../js/motor/evolucion/poblacion.js';
import { bipartir } from '../../js/motor/evolucion/nacimientos.js';
import { contexto, prepararEstrategias, cargarYo, crearSalida, limpiarSalida } from '../../js/motor/contexto.js';
import { abrirEjecucion, pesosAEncargos, enviarEncargos } from '../../js/motor/mercado/ejecucion.js';

/** El cruce se busca con media onza de holgura (mercado/subasta.js, cruzar): unos céntimos arriba o abajo en un precio de 2 000 €. */
const cerca = (p, x) => assert.ok(Math.abs(p - exp(x)) <= 0.5 + 5e-5 * p, `${p} frente a ${exp(x)}`);
const ordenesDe = (m, t, a) => { const l = m.libro, r = []; for (let o = 0; o < l.n; o++) if (l.t[o] === t && l.a[o] === a) r.push(o); return r; };

test('una compra contra la curva de fuera: el precio es el que deja a fuera vendiendo justo eso', () => {
  const m = mundoMetal(), mt = m.metal, a = mt.a[0], i = manos(m)[0], R = m.pos[CTA.REAL * m.A + a], q = Math.round(R * 0.01);
  ponerSaldo(m, K + i, 1e11);
  vaciarLibro(m.libro);
  const o = anadirOrden(m, K + i, a, q, m.precio[a] * 1.2, 0.01, MOTIVO.SENAL), antes = m.saldo[K + i], tenia = m.pos[(K + i) * m.A + a];
  subastaMetales(m);
  const x = mt.ref[0] - ln((R - q) / mt.H[0]) / m.p['metales.elasticidad'], p = m.precio[a];
  cerca(p, x);
  assert.equal(m.libro.ejec[o], q); assert.equal(m.pos[(K + i) * m.A + a], tenia + q); assert.equal(m.pos[CTA.REAL * m.A + a], R - q);
  assert.equal(antes - m.saldo[K + i], q * p + 2 * Math.floor(q * p * 0.0005));
  assert.equal(m.mercado.volumen[a], q); assert.equal(mt.hoy.fuera[0], q);
  cuadra(m);
});

test('una venta: fuera compra, y el precio baja lo que dice su curva', () => {
  const m = mundoMetal(), mt = m.metal, a = mt.a[1], i = manos(m)[1], q = 5000;
  darMetal(m, i, a, q);
  vaciarLibro(m.libro);
  const R = m.pos[CTA.REAL * m.A + a], p0 = m.precio[a];
  anadirOrden(m, K + i, a, -q, m.precio[a] * 0.8, 0.01, MOTIVO.SENAL);
  subastaMetales(m);
  const x = mt.ref[1] - ln((R + q) / mt.H[1]) / m.p['metales.elasticidad'];
  cerca(m.precio[a], x); assert.ok(m.precio[a] < p0 || exp(mt.ref[1]) < p0);
  assert.equal(m.pos[(K + i) * m.A + a], 0); assert.equal(m.pos[CTA.REAL * m.A + a], R + q);
  cuadra(m);
});

test('una orden que no cabe en la banda: precio en el borde, y se ejecuta solo lo que fuera quiere vender a ese precio', () => {
  const m = mundoMetal(), mt = m.metal, a = mt.a[0], i = manos(m)[2], R = m.pos[CTA.REAL * m.A + a], q = Math.round(R / 2), p0 = m.precio[a];
  ponerSaldo(m, K + i, 1e13);
  vaciarLibro(m.libro);
  const o = anadirOrden(m, K + i, a, q, p0 * 3, 0.01, MOTIVO.SENAL);
  subastaMetales(m);
  const max = ln(p0) + BANDA, vende = Math.floor(R - mt.H[0] * exp(-m.p['metales.elasticidad'] * (max - mt.ref[0])));
  assert.ok(Math.abs(m.precio[a] - Math.round(p0 * exp(BANDA))) <= 1);
  assert.ok(m.libro.ejec[o] > 0 && m.libro.ejec[o] < q); assert.ok(Math.abs(m.libro.ejec[o] - vende) <= 1, `${m.libro.ejec[o]} frente a ${vende}`);
  assert.ok(m.pos[CTA.REAL * m.A + a] >= 0);
  cuadra(m);
});

test('sin órdenes, el metal cotiza igual: el precio al que fuera no quiere operar', () => {
  const m = mundoMetal(), mt = m.metal;
  vaciarLibro(m.libro);
  mt.ref[0] += 0.05;                                     // una noticia de fuera
  subastaMetales(m);
  const a = mt.a[0], R = m.pos[CTA.REAL * m.A + a], x = mt.ref[0] - ln(R / mt.H[0]) / m.p['metales.elasticidad'];
  cerca(m.precio[a], x); assert.equal(m.mercado.volumen[a], 0);
});

test('la custodia se paga el día de pagos de cada uno, también sin efectivo (se queda en descubierto)', () => {
  const m = mundoMetal(), mt = m.metal, a = mt.a[0], i = manos(m).find((k) => m.idInv[k] % 21 === m.dia % 21);
  assert.ok(i !== undefined);
  darMetal(m, i, a, 40);
  ponerSaldo(m, K + i, 0);
  const pago = Math.floor(40 * m.precio[a] * m.p['metales.custodiaOro'] / 12);
  abrirMetales(m);
  assert.ok(pago > 0); assert.equal(m.saldo[K + i], -pago); assert.equal(mt.hoy.custodia[0], pago);
  assert.equal(m.flujoEstr[m.estr[i] * m.flujo.length + CONCEPTO.GASTO_FONDO], -pago);
  cuadra(m);
});

test('embargo de quien solo tiene oro: el banco lo vende en la subasta del metal', () => {
  const m = mundoMetal(), a = m.metal.a[0], i = manos(m)[3];
  quitarAcciones(m, i); darMetal(m, i, a, 400);
  ponerSaldo(m, K + i, -Math.round(0.3 * 400 * m.precio[a]));
  m.diasRojo[i] = m.p['banco.plazoEmbargo'] + 1;
  avanzarDia(m);
  const os = ordenesDe(m, K + i, a);
  assert.equal(m.embargado[i], 1); assert.ok(os.some((o) => m.libro.motivo[o] === MOTIVO.EMBARGO && m.libro.ejec[o] < 0));
  assert.ok(m.pos[(K + i) * m.A + a] < 400);
  cuadra(m);
});

test('llamada de margen de quien solo tiene oro: el banco vende oro', () => {
  const m = mundoMetal(), a = m.metal.a[0], i = manos(m)[4], valor = 400 * m.precio[a];
  quitarAcciones(m, i); darMetal(m, i, a, 400);
  ponerSaldo(m, K + i, -Math.round(0.8 * valor)); m.lineaMargen[i] = Math.round(0.8 * valor);
  avanzarDia(m);
  assert.equal(m.embargado[i], 2);
  assert.ok(ordenesDe(m, K + i, a).some((o) => m.libro.motivo[o] === MOTIVO.MARGEN && m.libro.ejec[o] < 0));
  cuadra(m);
});

test('en un embargo el metal va primero; con metales.ventaForzosa «ultimo», detrás de las acciones', () => {
  for (const [regla, primero] of [['primero', true], ['ultimo', false]]) {
    const m = mundoMetal(), a = m.metal.a[0], i = manos(m)[5];
    aplicarParametros(m, { 'metales.ventaForzosa': regla });
    darMetal(m, i, a, 200);
    ponerSaldo(m, K + i, -Math.round(0.9 * m.patr[i]));
    m.diasRojo[i] = m.p['banco.plazoEmbargo'] + 1;
    avanzarDia(m);
    const l = m.libro, suyas = [];
    for (let o = 0; o < l.n; o++) if (l.t[o] === K + i && l.motivo[o] === MOTIVO.EMBARGO) suyas.push(o);
    assert.ok(suyas.length > 1, regla);
    assert.equal(l.a[suyas[0]] === a, primero, `${regla}: la primera orden es del activo ${l.a[suyas[0]]}`);
    if (!primero) assert.equal(l.a[suyas.at(-1)], a);
    cuadra(m, regla);
  }
});

test('ruina con oro y plata: se los queda fuera al precio de cierre, como una venta', () => {
  const m = mundoMetal(), [oro, plata] = m.metal.a, i = manos(m)[6];
  darMetal(m, i, oro, 30); darMetal(m, i, plata, 999);
  const R = [oro, plata].map((a) => m.pos[CTA.REAL * m.A + a]), antes = m.flujo[CONCEPTO.COMPRAVENTA], fondo = m.flujo[CONCEPTO.FONDO];
  let valorFondos = 0;
  for (const a of [m.M, m.M + 1]) valorFondos += m.pos[(K + i) * m.A + a] * m.precio[a];
  arruinar(m, i, 'gastos');
  assert.equal(m.pos[CTA.REAL * m.A + oro], R[0] + 30); assert.equal(m.pos[CTA.REAL * m.A + plata], R[1] + 999);
  assert.ok(m.flujo[CONCEPTO.COMPRAVENTA] - antes >= 30 * m.precio[oro] + 999 * m.precio[plata]);
  assert.equal(m.flujo[CONCEPTO.FONDO] - fondo, valorFondos);
  cuadra(m);
});

test('bipartición con un número impar de onzas: entre las dos, las mismas', () => {
  const m = mundoMetal(), a = m.metal.a[0], i = manos(m)[7];
  darMetal(m, i, a, 7);
  const h = bipartir(m, i);
  assert.ok(h >= 0);
  const x = m.pos[(K + i) * m.A + a], y = m.pos[(K + h) * m.A + a];
  assert.equal(x + y, 7); assert.ok(Math.abs(x - y) === 1);
  cuadra(m);
});

test('quien cambia a una estrategia que no usa metal lo vende en su siguiente decisión', () => {
  const m = mundoMetal(), a = m.metal.a[1], i = manos(m)[8];
  darMetal(m, i, a, 3000);
  m.estr[i] = m.plantel.indexOf('indexado'); m.proxima[i] = m.dia; m.mercado.espera[i] = -1;
  for (let k = 0; k < 3 && m.pos[(K + i) * m.A + a] > 0; k++) avanzarDia(m);
  assert.equal(m.pos[(K + i) * m.A + a], 0);
  cuadra(m);
});

test('nadie puede pedir más del 5 % del metal que hay', () => {
  const m = mundoMetal(), a = m.metal.a[0], i = manos(m)[9];
  ponerSaldo(m, K + i, 1e13); m.patr[i] = 1e13;
  vaciarLibro(m.libro);
  prepararEstrategias(m);
  abrirEjecucion(m);
  const s = limpiarSalida(crearSalida(m.A));
  s.peso.fill(0); s.peso[a] = 1;
  pesosAEncargos(m, i, cargarYo(m, i), s);
  enviarEncargos(m);
  const pedido = ordenesDe(m, K + i, a).reduce((x, o) => x + m.libro.cant[o], 0);
  assert.ok(pedido > 0); assert.ok(pedido <= Math.floor(0.05 * m.emitidas[a]), `${pedido} de ${m.emitidas[a]}`);
});

test('con solo la plata: ctx.ORO es −1 y la plata es el activo M + F', () => {
  const m = crearMundo({ ...PEQUENO, 'metales.oro': false }, 4), ctx = contexto(m);
  assert.equal(ctx.ORO, -1); assert.equal(ctx.PLATA, m.M + F); assert.ok(ctx.esMetal(m.M + F)); assert.ok(!ctx.esMetal(m.M + 1));
  assert.ok(Number.isNaN(ctx.metales.relacion)); assert.equal(ctx.metales.tipoReal, m.macro.iL - m.macro.pi);
  const n = crearMundo(PEQUENO, 4), c2 = contexto(n);
  assert.equal(c2.ORO, n.M + F); assert.equal(c2.PLATA, n.M + F + 1); assert.equal(c2.metales.relacion, n.precio[n.M + F] / n.precio[n.M + F + 1]);
  assert.equal(contexto(crearMundo({ 'mundo.inversores': 60, 'mundo.casillas': 100 }, 4)).metales, null);
});

test('guardar y cargar con metal y seguir: la misma huella', () => {
  const m = mundoMetal();
  darMetal(m, manos(m)[0], m.metal.a[0], 50);
  const n = restaurar(serializar(m)), c = clonar(m);
  for (let k = 0; k < 40; k++) { avanzarDia(m); avanzarDia(n); avanzarDia(c); }
  assert.equal(huella(n), huella(m)); assert.equal(huella(c), huella(m));
});
