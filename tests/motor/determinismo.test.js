import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crearMundo, avanzarDia, cuadre, serializar, restaurar, clonar, huella, resortear, aplicarParametros, PARAMETROS } from '../../js/motor/motor.js';

const P = { 'mundo.inversores': 120, 'mundo.casillas': 200, 'mundo.empresas': 24, 'mundo.casillasEmpresas': 30 };
const correr = (m, dias, reg) => { for (let d = 0; d < dias; d++) avanzarDia(m, reg); return m; };

test('la misma semilla da la misma huella; otra semilla, otra', () => {
  const a = huella(correr(crearMundo(P, 5), 300));
  assert.equal(huella(correr(crearMundo(P, 5), 300)), a);
  assert.notEqual(huella(correr(crearMundo(P, 6), 300)), a);
});

test('guardar, cargar y seguir = seguir sin parar', () => {
  const entero = huella(correr(crearMundo(P, 8), 500));
  const m = correr(crearMundo(P, 8), 200), h = huella(m);
  const n = restaurar(serializar(m));
  assert.equal(huella(n), h);
  assert.equal(huella(correr(n, 300)), entero);
  assert.deepEqual(cuadre(n).errores, []);
  assert.equal(huella(m), h, 'el original no se ha movido');
  assert.equal(huella(correr(clonar(m), 300)), entero, 'clonar vale lo mismo');
});

test('se guardan NaN, infinitos y −0 sueltos, y no se admiten objetos raros', () => {
  const m = crearMundo(P, 1);
  m.econ.raro = { a: NaN, b: -Infinity, c: -0, d: null, e: 'ñ', f: [1, { g: true }] };
  assert.deepEqual(restaurar(serializar(m)).econ.raro, m.econ.raro);
  m.econ.raro = new Map();
  assert.throws(() => serializar(m), /m\.econ\.raro/);
  assert.throws(() => restaurar(new ArrayBuffer(64)), /no es una simulación/);
});

test('el registro recibe el día que acaba y observar no altera', () => {
  const dias = [], m = correr(crearMundo(P, 4), 30, { dia: (x) => dias.push(x.dia) });
  assert.deepEqual(dias, Array.from({ length: 30 }, (_, d) => d));
  assert.equal(huella(m), huella(correr(crearMundo(P, 4), 30)));
});

test('resortear cambia el futuro, no el presente', () => {
  const m = correr(crearMundo(P, 9), 60), a = clonar(m), b = clonar(m);
  resortear(b, 1);
  assert.deepEqual(b.saldo, a.saldo);
  assert.notEqual(huella(correr(a, 100)), huella(correr(b, 100)));
});

test('parámetros: claves únicas y completas, erratas rechazadas, rango acotado con aviso', () => {
  for (const q of PARAMETROS) {
    assert.match(q.clave, /^[a-z][A-Za-z0-9]*\.[a-zA-Z0-9]+$/);
    assert.ok(q.nombre && q.ayuda, q.clave);
    assert.ok(['nada', 'reiniciar'].includes(q.cambio), `${q.clave}: cambio`);
    if (typeof q.defecto === 'number') assert.ok(q.defecto >= q.min && q.defecto <= q.max, `${q.clave}: defecto fuera de rango`);
  }
  assert.throws(() => crearMundo({ 'mundo.invresores': 3 }), /no existe el parámetro/);
  assert.throws(() => crearMundo({ 'mundo.composicion': { noexiste: 1 } }), /no existe la estrategia/);
  const m = crearMundo({ ...P, 'banco.gasto': '0.9' }, 1);
  assert.equal(m.p['banco.gasto'], 0.3); assert.equal(m.avisos.length, 1);
});

test('aplicarParametros cambia en caliente, lo apunta y deja aparte lo que exige reiniciar', () => {
  const m = correr(crearMundo(P, 2), 10);
  const r = aplicarParametros(m, { 'banco.interesDescubierto': 0.3, 'mundo.inversores': 500 });
  assert.deepEqual(r.aplicados, ['banco.interesDescubierto']); assert.deepEqual(r.reiniciar, ['mundo.inversores']);
  assert.equal(m.p['banco.interesDescubierto'], 0.3); assert.equal(m.p['mundo.inversores'], 120);
  assert.deepEqual(m.cambios, [{ dia: 10, clave: 'banco.interesDescubierto', antes: 0.2, valor: 0.3 }]);
});

test('la composición admite pesos, etiquetas gemelas y estrategias sin sembrar', () => {
  const m = crearMundo({ ...P, 'mundo.composicion': { mono: 1, 'mono#b': 1, indexado: 2, momentum: 0 } }, 1);
  const n = [0, 0, 0, 0];
  for (let i = 0; i < m.N; i++) if (m.vivo[i]) n[m.estr[i]]++;
  assert.deepEqual(m.plantel, ['mono', 'mono#b', 'indexado', 'momentum']);
  assert.deepEqual(n, [30, 30, 60, 0]);
});
