import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crearMundo, avanzarDia, cuadre } from '../../js/motor/motor.js';
import { cruzar, pasoSubastas, BANDA } from '../../js/motor/mercado/subasta.js';
import { anadirOrden, vaciarLibro } from '../../js/motor/libro.js';
import { ln } from '../../js/motor/mates.js';
import { K, CTA, MOTIVO, CONCEPTO } from '../../js/motor/contratos.js';

const P = { 'mundo.inversores': 100, 'mundo.casillas': 150, 'mundo.empresas': 16, 'mundo.casillasEmpresas': 18, 'creador.rho': 0 };
const nuevo = (extra) => { const m = crearMundo({ ...P, ...extra }, 1); vaciarLibro(m.libro); m.flujo.fill(0); return m; };
const casi = (a, b, tol, texto) => assert.ok(Math.abs(a - b) <= tol, `${texto || ''} ${a} ≠ ${b}`);

test('cruzar: tramos planos. Si la referencia ya vale, no se mueve; si no, el borde más cercano, nunca el extremo de la banda', () => {
  const plano = (x) => (x < -0.02 ? 100 : x > 0.03 ? -100 : 0);      // f = 0 en todo [−0,02; 0,03]
  assert.equal(cruzar(plano, 0.01, -0.25, 0.25, 0.01, 1e-7), 0.01);
  casi(cruzar(plano, -0.1, -0.25, 0.25, 0.01, 1e-7), -0.02, 1e-6, 'desde abajo');
  casi(cruzar(plano, 0.2, -0.25, 0.25, 0.01, 1e-7), 0.03, 1e-6, 'desde arriba');
  assert.equal(cruzar(() => 0, 0.004, -0.25, 0.25, 0.01, 1e-7), 0.004, 'sin órdenes');
  assert.equal(cruzar(() => 5, 0, -0.25, 0.25, 0.01, 1e-7), 0.25, 'solo compras: tope de la banda');
  assert.equal(cruzar(() => -5, 0, -0.25, 0.25, 0.01, 1e-7), -0.25);
  casi(cruzar((x) => 1000 * (0.05 - x), 0, -0.25, 0.25, 0.01, 1e-7), 0.05, 1e-3);
});

test('dos órdenes a mano: compra y venta en rampa se cruzan donde se igualan, y nadie pasa de su límite', () => {
  const m = nuevo({ 'creador.activo': false }), j = 2, p0 = m.precio[j], q = Math.min(40, m.pos[K * m.A + j]);
  assert.ok(q >= 20);
  const c = anadirOrden(m, K + 1, j, q, p0 * 1.06, 0.04, MOTIVO.SENAL), v = anadirOrden(m, K, j, -q, p0 * 1.00, 0.04, MOTIVO.SENAL);
  pasoSubastas(m);
  // (ln1,06 − x)/0,04 = x/0,04  →  x = ln(1,06)/2
  casi(ln(m.precio[j] / p0), ln(1.06) / 2, 0.002, 'precio');
  assert.equal(m.libro.ejec[c], -m.libro.ejec[v]);
  assert.ok(m.libro.ejec[c] > 0.65 * q && m.libro.ejec[c] < 0.8 * q);
  assert.equal(m.mercado.volumen[j], m.libro.ejec[c]);
  assert.deepEqual(cuadre(m).errores, []);
});

test('órdenes que no se tocan: volumen cero y el precio no se mueve', () => {
  const m = nuevo({ 'creador.activo': false }), j = 3, p0 = m.precio[j];
  anadirOrden(m, K + 1, j, 20, p0 * 0.8, 0.02, MOTIVO.SENAL); anadirOrden(m, K, j, -10, p0 * 1.2, 0.02, MOTIVO.SENAL);
  pasoSubastas(m);
  assert.equal(m.precio[j], p0); assert.equal(m.mercado.volumen[j], 0);
  vaciarLibro(m.libro);
  anadirOrden(m, K + 1, j, 1000, p0 * 1.5, 0.02, MOTIVO.SENAL);   // solo compradores: nadie vende
  pasoSubastas(m);
  assert.equal(m.precio[j], p0); assert.equal(m.mercado.volumen[j], 0);
});

test('nadie vende más de lo que tiene, ni con dos órdenes; el creador no pasa de su inventario ni de su caja', () => {
  const m = nuevo(), j = 1, { A } = m, p0 = m.precio[j], tiene = m.pos[K * A + j];
  anadirOrden(m, K, j, -tiene, p0 * 0.5, 0.05, MOTIVO.EMBARGO); anadirOrden(m, K, j, -tiene, p0 * 0.5, 0.05, MOTIVO.MARGEN);
  pasoSubastas(m);
  assert.ok(m.pos[K * A + j] >= 0); assert.deepEqual(cuadre(m).errores, []);
  const n = nuevo(), i0 = n.p['creador.inventario'] * n.emitidas[j], caja = n.saldo[CTA.CREADOR];
  for (let i = 0; i < 100; i++) anadirOrden(n, K + i, j, -n.pos[(K + i) * A + j], p0 * 0.5, 0.05, MOTIVO.SENAL);
  pasoSubastas(n);
  assert.ok(n.pos[CTA.CREADOR * A + j] <= Math.floor(2 * i0)); assert.ok(n.saldo[CTA.CREADOR] >= 0.7 * caja, 'gasta como mucho 1/4');
  casi(ln(n.precio[j] / p0), -BANDA, 0.001, 'todos venden: suelo de la banda');
  assert.deepEqual(cuadre(n).errores, []);
});

test('comprar mucho mueve más el precio que comprar poco, y menos que en proporción (raíz cuadrada)', () => {
  const sube = (parte) => {
    const m = nuevo({ 'creador.capital': 0.2, 'creador.inventario': 0.05 }), j = 5, q = Math.round(parte * m.emitidas[j]), p0 = m.precio[j];
    m.saldo[CTA.REAL] -= 1e12; m.saldo[K] += 1e12;
    anadirOrden(m, K, j, q, p0 * 1.3, 0.001, MOTIVO.SENAL); pasoSubastas(m);
    return ln(m.precio[j] / p0);
  };
  const a = sube(0.002), b = sube(0.008);
  assert.ok(a > 0 && b > 1.5 * a && b < 3 * a, `${a} y ${b}`);
});

test('un año entero: compras = ventas, límites respetados, nada salta sin volumen y la caja no queda en rojo por comprar', () => {
  const m = crearMundo({ 'mundo.inversores': 300, 'mundo.casillas': 400 }, 7), { M, A } = m;
  const antes = new Float64Array(m.N);
  for (let d = 0; d < 252; d++) {
    const p0 = m.precio.slice(), creador = m.pos.slice(CTA.CREADOR * A, CTA.CREADOR * A + M);
    for (let i = 0; i < m.N; i++) antes[i] = m.saldo[K + i];
    avanzarDia(m);
    const l = m.libro, neto = new Float64Array(M);
    for (let o = 0; o < l.n; o++) {
      const a = l.a[o], e = l.ejec[o];
      if (a >= M || e === 0) continue;
      assert.ok(e * l.cant[o] > 0 && Math.abs(e) <= Math.abs(l.cant[o]));
      assert.ok(e > 0 ? m.precio[a] <= l.pLim[o] : m.precio[a] >= l.pLim[o], `día ${d}: fuera de su límite`);
      neto[a] += e;
    }
    const tocada = new Set(m.sucesos.filter((x) => ['split', 'quiebra', 'opv'].includes(x.tipo)).map((x) => x.casilla));   // la economía cambia sus acciones
    for (let j = 0; j < M; j++) {
      if (tocada.has(j)) continue;
      assert.equal(m.pos[CTA.CREADOR * A + j] - creador[j], -neto[j] || 0, 'Σ compras = Σ ventas, con el creador');
      if (m.viva[j] && m.mercado.volumen[j] === 0) assert.equal(m.precio[j], p0[j], 'sin volumen no hay precio nuevo');
    }
    assert.ok(m.saldo[CTA.CREADOR] >= 0, 'el creador no se queda en rojo');
    for (let i = 0; i < m.N; i++) if (antes[i] > 2e6) assert.ok(m.saldo[K + i] >= -m.lineaMargen[i], `el inversor ${i} ha comprado sin dinero`);   // el crédito concedido también es dinero
    assert.deepEqual(cuadre(m).errores, []);
  }
});

test('sin creador, el mercado sigue cuadrando y él no toca nada', () => {
  const m = crearMundo({ ...P, 'creador.activo': false }, 2), suyas = m.pos.slice(CTA.CREADOR * m.A, CTA.CREADOR * m.A + m.M), caja = m.saldo[CTA.CREADOR];
  for (let d = 0; d < 100; d++) { avanzarDia(m); assert.deepEqual(cuadre(m).errores, []); assert.equal(m.flujo[CONCEPTO.HORQUILLA], 0); }
  assert.deepEqual(m.pos.slice(CTA.CREADOR * m.A, CTA.CREADOR * m.A + m.M), suyas); assert.ok(m.saldo[CTA.CREADOR] >= caja, 'solo cobra sus dividendos');
});
