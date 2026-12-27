import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crearSimulador } from '../../js/trabajador/simulador.js';
import { primerDia, diferencia, movil, posicion, tabla, regimenes, cuotaYRentabilidad, nacimientosYMuertes, dinastias, vidaDeArruinados } from '../../js/ui/vistas/inversores/calculos.js';

test('cuentas sueltas: rodaje, margen de suerte, rentabilidad móvil y posición de un gen', () => {
  assert.equal(primerDia(100, 5), 0);
  assert.equal(primerDia(10 * 252, 5), 5 * 252);
  const a = new Float64Array(505).fill(0.001), d = diferencia(a, a, () => true);
  assert.equal(d.media, 0); assert.equal(d.margen, 0);
  assert.ok(Number.isNaN(diferencia(a, a, (t) => t < 10).margen), 'con menos de un año no hay margen');
  const m = movil([new Float64Array(6 * 252).fill(Math.expm1(Math.log(1.1) / 252))]);
  assert.ok(Math.abs(m.y[0][0] - 0.1) < 1e-9);
  assert.equal(posicion(10, { min: 1, max: 100, escala: 'log' }), 0.5);
  assert.equal(posicion(5, { min: 0, max: 10 }), 0.5);
});

test('con una simulación de verdad salen la tabla, los momentos, los puntos y las dinastías', async () => {
  const pendientes = new Map();
  const s = crearSimulador({ enviar: (m) => pendientes.get(m.id)?.(m), programar: (fn) => setImmediate(fn) });
  let n = 0;
  const pedir = (m) => new Promise((r) => { const id = ++n; pendientes.set(id, r); s.recibir({ ...m, id }); });
  await pedir({ tipo: 'crear', parametros: { 'mundo.inversores': 200, 'mundo.empresas': 10, 'evolucion.rodaje': 1 }, semilla: 3 });
  await pedir({ tipo: 'paso', dias: 3 * 252 });
  const e = (await pedir({ tipo: 'consultar', consulta: { lista: 'entrada', desde: 252, empresas: false } })).datos;
  const g = (await pedir({ tipo: 'consultar', consulta: { lista: 'genealogia' } })).datos;
  const filas = tabla(e), mono = filas.find((f) => f.etiqueta === 'mono');
  assert.equal(filas.length, e.estrategias.length);
  assert.ok(mono.esMono && mono.frenteMono === null);
  assert.ok(filas.filter((f) => !f.esMono).every((f) => f.frenteMono.margen > 0));
  const r = regimenes(e);
  assert.ok(r.columnas.length >= 1 && r.filas.every((f) => f.valores.length === r.columnas.length));
  assert.ok(cuotaYRentabilidad(e).every((p) => p.cuota > 0 && p.cuota < 1 && Number.isFinite(p.ventaja)));
  const v = nacimientosYMuertes(g, 3 * 252);
  assert.ok(v.x.length === 3 || v.x.length === 2, 'el primer año, de rodaje, se quita si no pasó nada'); assert.equal(v.mueren.length, g.causas.length);
  assert.ok(dinastias(g, 'mono').every((d) => d.suyos <= d.vivos && d.vivos <= d.total));
  assert.ok(Object.values(vidaDeArruinados(g)).every((a) => a >= 0));
});
