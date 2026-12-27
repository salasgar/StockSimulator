// Con los derivados apagados no existe nada de ellos: ni un campo en el estado, ni un parámetro, ni una serie. (Las huellas las vigila tests/motor/huellas.test.js.)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crearMundo, avanzarDia, aplicarParametros, defectos, huella, serializar, restaurar, PARAMETROS, ESTRATEGIAS, composicionPorDefecto } from '../../js/motor/motor.js';
import { crearRegistro } from '../../js/motor/registro/registro.js';
import { validar } from '../../js/motor/parametros.js';

const P = { 'mundo.inversores': 60, 'mundo.casillas': 100 }, deDerivados = (o) => Object.keys(o).filter((c) => c.startsWith('derivados.'));

test('las claves derivados.* solo están si el interruptor está encendido', () => {
  assert.deepEqual(deDerivados(defectos()), []);
  assert.equal(deDerivados(defectos({ 'derivados.activo': true })).length, PARAMETROS.filter((q) => q.clave.startsWith('derivados.')).length);
  const m = crearMundo(P, 1), n = crearMundo({ ...P, 'derivados.activo': 'false' }, 1);
  assert.equal('deriv' in m, false); assert.deepEqual(deDerivados(m.p), []); assert.equal(huella(n), huella(m)); assert.deepEqual(n.avisos, []);
  assert.deepEqual(m.p['mundo.composicion'], Object.fromEntries(ESTRATEGIAS.filter((e) => e.porDefecto !== false).map((e) => [e.id, 1])));
  const avisa = crearMundo({ ...P, 'derivados.capital': 0.05 }, 1);
  assert.equal(avisa.avisos.length, 1); avisa.avisos = m.avisos; assert.equal(huella(avisa), huella(m));
});

test('un enlace con textos los enciende, con sus parámetros y su composición', () => {
  const m = crearMundo({ ...P, 'derivados.activo': 'true', 'derivados.capital': '0.05', 'mundo.composicion': {} }, 1);
  assert.equal(m.p['derivados.activo'], true); assert.equal(m.p['derivados.capital'], 0.05); assert.equal(m.p['derivados.aguante'], 0.2); assert.equal(m.N, 102); assert.ok(m.deriv);
  assert.deepEqual(m.p['mundo.composicion'], composicionPorDefecto(true, 1)); assert.equal(m.p['mundo.composicion'].mono, 2);
  assert.deepEqual(Object.values(composicionPorDefecto(true, 0)), Object.values(composicionPorDefecto()).map(() => 2));
  assert.deepEqual(validar('mundo.composicion', '{}'), {});
});

test('en una partida empezada sin ellos esperan a reiniciar, y una guardada antes sigue igual', () => {
  const m = crearMundo(P, 2);
  for (let k = 0; k < 30; k++) avanzarDia(m);
  const r = aplicarParametros(m, { 'derivados.activo': true, 'derivados.capital': 0.05 });
  assert.deepEqual(r.reiniciar, ['derivados.activo', 'derivados.capital']); assert.deepEqual(r.aplicados, []);
  const n = restaurar(serializar(m));
  assert.equal('deriv' in n, false); assert.deepEqual(deDerivados(n.p), []);
  for (const x of [m, n]) for (let k = 0; k < 30; k++) avanzarDia(x);
  assert.equal(huella(n), huella(m));
});

test('a una partida encendida a la que le falte un parámetro añadido después, se lo pone', () => {
  const m = crearMundo({ ...P, 'derivados.activo': true }, 2);
  delete m.p['derivados.colas'];
  assert.equal(restaurar(serializar(m)).p['derivados.colas'], 0.04);
});

test('sin derivados, el registro no lleva su canal', () => {
  const m = crearMundo(P, 1), n = crearMundo({ ...P, 'derivados.activo': true }, 1);
  for (const modo of ['completo', 'resumen']) { assert.equal(crearRegistro(m, { modo }).tiene('derivados'), false); assert.equal(crearRegistro(n, { modo }).tiene('derivados'), true); }
});
