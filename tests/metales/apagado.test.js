// Con los metales apagados no existe nada de ellos: ni un campo en el estado, ni un parámetro, ni una serie. (Las huellas las vigila tests/motor/huellas.test.js.)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crearMundo, avanzarDia, aplicarParametros, defectos, huella, serializar, restaurar, PARAMETROS, ESTRATEGIAS, composicionPorDefecto } from '../../js/motor/motor.js';
import { crearRegistro } from '../../js/motor/registro/registro.js';
import { F } from '../../js/motor/contratos.js';

const P = { 'mundo.inversores': 60, 'mundo.casillas': 100 }, deMetales = (o) => Object.keys(o).filter((c) => c.startsWith('metales.'));

test('las claves metales.* solo están si el interruptor está encendido', () => {
  assert.deepEqual(deMetales(defectos()), []);
  assert.equal(deMetales(defectos({ 'metales.activo': true })).length, PARAMETROS.filter((q) => q.clave.startsWith('metales.')).length);
  const m = crearMundo(P, 1), n = crearMundo({ ...P, 'metales.activo': 'false' }, 1);
  assert.equal('metal' in m, false); assert.equal(m.A, m.M + F); assert.deepEqual(deMetales(m.p), []); assert.equal(huella(n), huella(m)); assert.deepEqual(n.avisos, []);
  const avisa = crearMundo({ ...P, 'metales.ruidoOro': 0.2 }, 1);
  assert.equal(avisa.avisos.length, 1); assert.match(avisa.avisos[0], /oro y la plata/); avisa.avisos = m.avisos; assert.equal(huella(avisa), huella(m));
});

test('un enlace con textos los enciende, con sus parámetros y su composición; con derivados, las dos cosas', () => {
  const m = crearMundo({ ...P, 'metales.activo': 'true', 'metales.ruidoOro': '0.2', 'mundo.composicion': {} }, 1);
  assert.equal(m.p['metales.activo'], true); assert.equal(m.p['metales.ruidoOro'], 0.2); assert.equal(m.p['metales.elasticidad'], 0.9); assert.ok(m.metal); assert.equal(m.A, m.M + F + 2);
  assert.deepEqual(m.p['mundo.composicion'], composicionPorDefecto({ metales: true })); assert.equal(m.p['mundo.composicion'].mono, 2);
  assert.deepEqual(composicionPorDefecto({ metales: true, pesoMetales: 0 }), composicionPorDefecto(true, 0));
  assert.deepEqual(composicionPorDefecto(), composicionPorDefecto({}));
  const d = crearMundo({ ...P, 'metales.activo': true, 'derivados.activo': true }, 1);
  assert.ok(d.metal && d.deriv); assert.deepEqual(d.p['mundo.composicion'], composicionPorDefecto({ metales: true, derivados: true }));
  assert.deepEqual([d.simbolo[d.M + F], d.simbolo[d.M + F + 1]], ['ORO', 'PLATA']);
});

test('con un solo metal, el suyo va detrás de los fondos', () => {
  const m = crearMundo({ ...P, 'metales.activo': true, 'metales.oro': false }, 1);
  assert.equal(m.A, m.M + F + 1); assert.equal(m.simbolo[m.M + F], 'PLATA'); assert.deepEqual(Array.from(m.metal.cual), [1]);
  assert.equal(m.precio[m.M + F], Math.round(150000 / 63));
});

test('las noticias de un metal no dependen de si el otro está encendido', () => {
  const dos = crearMundo({ ...P, 'metales.activo': true }, 5), plata = crearMundo({ ...P, 'metales.activo': true, 'metales.oro': false }, 5);
  const oro = crearMundo({ ...P, 'metales.activo': true, 'metales.plata': false }, 5);
  for (let k = 0; k < 40; k++) {
    avanzarDia(dos); avanzarDia(plata); avanzarDia(oro);
    assert.equal(plata.metal.z[0], dos.metal.z[1], `plata, día ${k}`); assert.equal(oro.metal.z[0], dos.metal.z[0], `oro, día ${k}`);
  }
});

test('con el interruptor encendido y los dos metales apagados no hay metales, y la bolsa es la misma', () => {
  const m = crearMundo(P, 3), n = crearMundo({ ...P, 'metales.activo': true, 'metales.oro': false, 'metales.plata': false }, 3);
  assert.equal('metal' in n, false); assert.equal(n.A, m.A); assert.deepEqual(n.p['mundo.composicion'], m.p['mundo.composicion']);
  for (let k = 0; k < 300; k++) { avanzarDia(m); avanzarDia(n); }
  assert.deepEqual(Array.from(n.precio), Array.from(m.precio)); assert.deepEqual(Array.from(n.patr), Array.from(m.patr));
});

test('en una partida empezada sin ellos esperan a reiniciar, y una guardada antes sigue igual', () => {
  const m = crearMundo(P, 2);
  for (let k = 0; k < 30; k++) avanzarDia(m);
  const r = aplicarParametros(m, { 'metales.activo': true, 'metales.ruidoOro': 0.2 });
  assert.deepEqual(r.reiniciar, ['metales.activo', 'metales.ruidoOro']); assert.deepEqual(r.aplicados, []);
  const n = restaurar(serializar(m));
  assert.equal('metal' in n, false); assert.deepEqual(deMetales(n.p), []);
  for (const x of [m, n]) for (let k = 0; k < 30; k++) avanzarDia(x);
  assert.equal(huella(n), huella(m));
});

test('en marcha: lo de «nada» se aplica y lo de «reiniciar» espera; a una guardada que le falte un parámetro, se lo pone', () => {
  const m = crearMundo({ ...P, 'metales.activo': true }, 2);
  const r = aplicarParametros(m, { 'metales.ruidoOro': 0.2, 'metales.elasticidad': 2 });
  assert.deepEqual(r.aplicados, ['metales.ruidoOro']); assert.deepEqual(r.reiniciar, ['metales.elasticidad']);
  delete m.p['metales.custodiaPlata'];
  assert.equal(restaurar(serializar(m)).p['metales.custodiaPlata'], 0.0048);
});

test('sin metales, el registro no lleva su canal; con ellos, también en el modo resumen', () => {
  const m = crearMundo(P, 1), n = crearMundo({ ...P, 'metales.activo': true }, 1);
  for (const modo of ['completo', 'resumen']) { assert.equal(crearRegistro(m, { modo }).tiene('metales'), false); assert.equal(crearRegistro(n, { modo }).tiene('metales'), true); }
});

test('las estrategias de siempre no dicen que usen metales', () => {
  for (const e of ESTRATEGIAS) if (e.porDefecto !== false) assert.notEqual(e.metales, true, e.id);
});
