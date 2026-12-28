import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { leerRuta, escribirRuta, firmaSimulacion, deExperimento, mensajeCrear, soloConfig, configDeCargada } from '../../js/ui/rutas.js';
import { crearCliente, crearAmbito } from '../../js/ui/cliente.js';
import { crearSimulador } from '../../js/trabajador/simulador.js';
import { aTexto, deTexto, aDeslizador, deDeslizador, GRUPOS, grupoDe, avisosDeCredito } from '../../js/ui/panel.js';
import { PARAMETROS } from '../../js/motor/motor.js';

const RAIZ = new URL('../../', import.meta.url);

test('la dirección se escribe y se vuelve a leer igual', () => {
  const r = { exp: '03', brazo: 'sin-bc', semilla: 7, propios: { 'moda.F': '2', 'central.modo': 'fijo' }, composicion: { mono: 1, 'mono#2': 3 },
    intervenciones: [{ dia: 504, cambios: { 'moda.F': '0', 'mercado.comision': '0.001' } }], dia: 2520, vista: 'empresa', params: { e: '3', rango: '20-25' } };
  const v = leerRuta(escribirRuta(r));
  for (const k of ['exp', 'brazo', 'semilla', 'dia', 'vista']) assert.equal(v[k], r[k]);
  for (const k of ['propios', 'composicion', 'intervenciones', 'params']) assert.deepEqual(v[k], r[k]);
  assert.equal(firmaSimulacion(v), firmaSimulacion({ ...v, vista: 'mercado', params: {}, dia: null }));
  assert.notEqual(firmaSimulacion(v), firmaSimulacion({ ...v, semilla: 8 }));
  const vacia = leerRuta('');
  assert.equal(vacia.semilla, null); assert.equal(vacia.auto, true); assert.deepEqual(vacia.intervenciones, []);
  assert.equal(leerRuta('#auto=0&semilla=x&p=sinvalor&int=a:b').semilla, null);
  assert.deepEqual(Object.keys(soloConfig(v)).sort(), ['brazo', 'composicion', 'exp', 'intervenciones', 'propios', 'semilla', 'verRodaje']);
});

test('un experimento y su brazo se convierten en lo que pide el motor; sin experimento, la app enciende el rescate', () => {
  const ficha = { base: { 'mundo.empresas': 30 }, poblacion: { mono: 1 }, brazos: [{ id: 'control', cambios: {} }, { id: 'fijo', cambios: { 'central.modo': 'fijo' } }], intervenciones: [{ anio: 2, cambios: { 'moda.F': 0 } }] };
  assert.equal(deExperimento(ficha).brazo, 'control');
  const m = mensajeCrear({ exp: '03', brazo: 'fijo', semilla: 4, propios: { 'mundo.inversores': 200 }, composicion: null, intervenciones: [{ dia: 10, cambios: {} }] }, ficha);
  assert.deepEqual(m.parametros, { 'mundo.empresas': 30, 'central.modo': 'fijo', 'mundo.inversores': 200, 'mundo.composicion': { mono: 1 } });
  assert.equal(m.intervenciones.length, 2);
  assert.equal(m.brazo, 'fijo');
  assert.deepEqual(mensajeCrear(soloConfig({ semilla: 1 })).parametros, { 'evolucion.rescate': true });
  assert.deepEqual(mensajeCrear(soloConfig({ semilla: 1, propios: { 'evolucion.rescate': 'false' } })).parametros, { 'evolucion.rescate': 'false' });
});

test('una simulación cargada de un archivo conserva sus reglas, las cambiadas en marcha y las del rescate', () => {
  const r = { semilla: 5, dia: 700, ocultoHasta: 1260, parametros: { 'evolucion.rescate': true }, elegidos: { 'evolucion.rescate': true, 'mundo.inversores': 300, 'mundo.composicion': { mono: 1 } },
    cambios: [{ dia: 504, clave: 'mercado.comision', antes: 0.0005, valor: 0.02 }], intervenciones: [{ dia: 100, cambios: { 'moda.F': 0 } }, { dia: 900, cambios: { 'moda.F': 2 } }] };
  const c = configDeCargada(r);
  assert.deepEqual(c, { exp: null, brazo: null, semilla: 5, propios: { 'mundo.inversores': 300 }, composicion: { mono: 1 }, intervenciones: [{ dia: 504, cambios: { 'mercado.comision': 0.02 } }, { dia: 900, cambios: { 'moda.F': 2 } }], verRodaje: false });
  assert.equal(configDeCargada({ semilla: 1, elegidos: {}, parametros: { 'evolucion.rescate': false } }).propios['evolucion.rescate'], false);
});

/** Un «worker» que es el simulador de verdad en el mismo hilo, con los mensajes en diferido. */
function trabajadorFalso() {
  const w = { onmessage: null };
  const s = crearSimulador({ enviar: (m) => setImmediate(() => w.onmessage({ data: m })), programar: (fn) => setImmediate(fn) });
  w.postMessage = (m) => setImmediate(() => s.recibir(m));
  return w;
}

test('el cliente crea, avanza, se suscribe, cambia reglas, guarda y carga', async () => {
  const c = crearCliente({ crearWorker: trabajadorFalso });
  const r = await c.crear({ parametros: { 'mundo.inversores': 100, 'mundo.empresas': 10 }, semilla: 3 });
  assert.equal(c.info.semilla, 3);
  assert.equal(r.estrategias.length, c.info.estrategias.length);
  const llegadas = [], ambito = crearAmbito(c, { params: {} });
  ambito.suscribir({ serie: 'indices', claves: ['global'] }, (d, dia) => llegadas.push([d.length, dia]), { cadaMs: 0 });
  const e = await c.paso(30);
  assert.equal(e.dia, 30);
  assert.ok(llegadas.length >= 2 && llegadas.at(-1)[0] === 1 && llegadas.at(-1)[1] === 30);
  ambito.destruir();
  const antes = llegadas.length;
  const p = await c.parametros({ 'moda.F': 2 });
  assert.deepEqual(p.aplicados, ['moda.F']);
  assert.equal(c.info.parametros['moda.F'], 2);
  await c.paso(5);
  assert.equal(llegadas.length, antes, 'una vista desmontada no recibe nada');
  assert.ok((await c.lista('empresas')).filas.length >= 10);
  const g = await c.guardar();
  await c.paso(10);
  const x = await c.cargar(g.buffer);
  assert.equal(x.dia, 35);
  await assert.rejects(c.pedir({ tipo: 'nada' }), /desconocido/);
});

test('panel: los números se escriben con coma y vuelven acotados', () => {
  const q = { clave: 'x', min: 0, max: 0.5, unidad: 'puntos', defecto: 0.2 };
  assert.equal(aTexto(q, 0.015), '1,5');
  assert.equal(deTexto(q, '1,5'), 0.015);
  assert.equal(deTexto(q, '900'), 0.5);
  assert.equal(deTexto(q, 'hola'), null);
  for (const p of PARAMETROS.filter((y) => typeof y.defecto === 'number' && Number.isFinite(y.min) && Number.isFinite(y.max))) {
    const u = aDeslizador(p, p.defecto);
    assert.ok(u >= 0 && u <= 1000, p.clave);
    assert.ok(Math.abs(deDeslizador(p, u) - p.defecto) <= (p.max - p.min) / 100 + (p.entero ? 1 : 0), p.clave);
  }
  for (const p of PARAMETROS) assert.ok(GRUPOS[grupoDe(p)], `grupo sin nombre: ${p.clave}`);
});

test('cada vista del índice cumple el contrato', async () => {
  const carpeta = new URL('js/ui/vistas/', RAIZ);
  const ids = new Set();
  for (const f of readdirSync(carpeta).filter((x) => x.endsWith('.js') && x !== 'INDICE.js')) {
    const v = (await import(new URL(f, carpeta))).default;
    assert.ok(v && typeof v.id === 'string' && !ids.has(v.id), `${f}: id`);
    ids.add(v.id);
    for (const k of ['nombre', 'icono']) assert.ok(typeof v[k] === 'string' && v[k], `${f}: ${k}`);
    assert.equal(typeof v.orden, 'number', `${f}: orden`);
    for (const k of ['montar', 'desmontar']) assert.equal(typeof v[k], 'function', `${f}: ${k}`);
    assert.ok(readFileSync(new URL('js/ui/vistas/INDICE.js', RAIZ), 'utf8').includes(`'./${f}'`), `${f} no está en INDICE.js: npm run indices`);
  }
});

test('las rutas de la página son relativas y app.js es corto', () => {
  for (const f of ['index.html', 'css/disposicion.css', 'css/componentes.css', 'js/ui/app.js', 'js/ui/cliente.js', 'js/ui/archivos.js']) {
    const t = readFileSync(new URL(f, RAIZ), 'utf8');
    assert.doesNotMatch(t, /(src|href)=["']\/|url\(["']?\/|from ["']\/|import\(["']\/|fetch\(["']\/|new URL\(["']\//, f);
  }
  assert.ok(readFileSync(new URL('js/ui/app.js', RAIZ), 'utf8').split('\n').length <= 201);
});

test('aviso del crédito: calla con los topes de fábrica; con ellos subidos avisa del rodaje y, con más de 2 veces, de las burbujas', () => {
  const v = { 'banco.margen': 'todos', 'banco.apalancamiento': 10, 'banco.topeCreditoBolsa': 0.03, 'banco.topeCreditoCapital': 1 };
  assert.equal(avisosDeCredito(v).length, 0);
  assert.equal(avisosDeCredito({ ...v, 'banco.topeCreditoBolsa': 0.5 }).length, 2);
  assert.equal(avisosDeCredito({ ...v, 'banco.topeCreditoCapital': 10, 'banco.apalancamiento': 2 }).length, 1);
  assert.equal(avisosDeCredito({ ...v, 'banco.topeCreditoBolsa': 0.5, 'banco.margen': false }).length, 0);
});
