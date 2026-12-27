import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crearMundo, avanzarDia, cuadre } from '../../js/motor/motor.js';
import { crearEstado, altaInversor, bajaInversor, altaEmpresa, dotar } from '../../js/motor/mundo.js';
import { resolverParametros } from '../../js/motor/parametros.js';
import { mover, repartirPorAcciones, anadirOrden, vaciarLibro } from '../../js/motor/libro.js';
import { K, CTA, CONCEPTO, CONCEPTO_N, MOTIVO } from '../../js/motor/contratos.js';

const PEQUENO = { 'mundo.inversores': 150, 'mundo.casillas': 400 };

for (let semilla = 1; semilla <= 5; semilla++) {
  test(`dinero y acciones cuadran con === cada día durante 3 años (semilla ${semilla})`, () => {
    const m = crearMundo(PEQUENO, semilla);
    const c0 = cuadre(m);
    assert.deepEqual(c0.errores, []);
    let operado = 0;
    for (let d = 0; d < 3 * 252; d++) {
      avanzarDia(m);
      const c = cuadre(m);
      assert.ok(c.dinero === c0.dinero && c.ok, `día ${d}: ${c.errores.slice(0, 3).join('; ')}`);
      for (let a = 0; a < m.A; a++) operado += m.mercado.volumen[a];
    }
    assert.ok(operado > 0, 'hay operaciones');
    assert.ok(m.patr.every((x) => Number.isFinite(x)) && Number.isFinite(m.mercado.indGlobal));
  });
}

test('tamaño por defecto: 1000 × 40 cuadra durante 1 año', () => {
  const m = crearMundo({}, 11);
  assert.equal(m.vivos, 1000); assert.equal(m.N, 3000); assert.equal(m.M, 60); assert.equal(m.viva.reduce((s, x) => s + x), 40);
  for (let d = 0; d < 252; d++) { avanzarDia(m); if (d % 21 === 0) assert.deepEqual(cuadre(m).errores, []); }
  assert.deepEqual(cuadre(m).errores, []);
});

test('al empezar todos tienen el mismo patrimonio y la misma porción del mercado', () => {
  const m = crearMundo(PEQUENO, 3), { A } = m;
  for (let i = 0; i < 150; i++) {
    assert.equal(m.patr[i], 1e8);
    for (let a = 0; a < A; a++) assert.equal(m.pos[(K + i) * A + a], m.pos[K * A + a]);
  }
  const enBolsa = 1 - m.saldo[K] / 1e8;
  assert.ok(Math.abs(enBolsa - 0.65) < 0.01, `en bolsa ${enBolsa}`);
});

test('mover rechaza importes no enteros o negativos, y apunta los flujos por concepto y estrategia', () => {
  const m = crearEstado(resolverParametros({ 'mundo.inversores': 10, 'mundo.casillas': 20 }).p, 1);
  for (const x of [-1, 0.5, NaN, Infinity, 2e15]) assert.throws(() => mover(m, 0, 1, x, CONCEPTO.OTROS));
  const i = altaInversor(m, 1);
  dotar(m, K + i, 500); mover(m, K + i, CTA.BANCO, 200, CONCEPTO.COMISION);
  assert.equal(m.saldo[K + i], 300); assert.equal(m.saldo[CTA.REAL], -500);
  assert.equal(m.flujo[CONCEPTO.COMISION], 200);
  assert.equal(m.flujoEstr[1 * CONCEPTO_N + CONCEPTO.INICIAL], 500); assert.equal(m.flujoEstr[1 * CONCEPTO_N + CONCEPTO.COMISION], -200);
  assert.equal(cuadre(m).dinero, 0);
  assert.throws(() => bajaInversor(m, i), /con saldo/);
  mover(m, K + i, CTA.REAL, 300, CONCEPTO.RUINA); bajaInversor(m, i);
  assert.equal(m.vivos, 0); assert.equal(altaInversor(m, 0), i, 'la casilla se reutiliza'); assert.equal(m.idInv[i], 1, 'el id, nunca');
});

test('repartirPorAcciones no pierde ni un céntimo', () => {
  const m = crearEstado(resolverParametros({ 'mundo.inversores': 10, 'mundo.casillas': 20 }).p, 1);
  const j = altaEmpresa(m, 0, 'Prueba', 'PRU');
  let D = 0;
  for (let k = 0; k < 7; k++) { const i = altaInversor(m, 0), n = 1 + 37 * k * k; m.pos[(K + i) * m.A + j] = n; D += n; }
  m.emitidas[j] = D;
  for (const total of [1, 6, 1000, 999983, 123456789012]) {
    const antes = m.saldo.slice();
    assert.equal(repartirPorAcciones(m, CTA.REAL, j, total, CONCEPTO.DIVIDENDO), total);
    for (let i = 0; i < 7; i++) {
      const toca = total * m.pos[(K + i) * m.A + j] / D;
      assert.ok(Math.abs(m.saldo[K + i] - antes[K + i] - toca) <= 1);
    }
  }
  assert.equal(cuadre(m).dinero, 0);
});

test('libro: lista por activo en orden de llegada, y crece sin perder órdenes', () => {
  const m = crearMundo(PEQUENO, 1);
  vaciarLibro(m.libro);
  for (let k = 0; k < 9000; k++) anadirOrden(m, K + (k % 100), k % 3, k % 2 ? 5 : -5, 100, 0.01, MOTIVO.SENAL);
  assert.equal(m.libro.n, 9000);
  let n = 0, previa = -1;
  for (let o = m.libro.cabeza[1]; o >= 0; o = m.libro.sig[o]) { assert.equal(m.libro.a[o], 1); assert.ok(o > previa); previa = o; n++; }
  assert.equal(n, 3000);
  assert.equal(anadirOrden(m, K, 0, 0, 100, 0.01, 0), -1);
  assert.equal(anadirOrden(m, K, 55, 10, 100, 0.01, 0), -1, 'una casilla sin empresa no admite órdenes');
  assert.throws(() => anadirOrden(m, K, 0, 1, NaN, 0.01, 0));
  assert.throws(() => anadirOrden(m, K + m.N + 1, 0, 1, 100, 0.01, 0), /propias acciones/);
});
