// El simulador del worker, sin worker: se le mandan mensajes y se miran los que devuelve.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crearSimulador } from '../../js/trabajador/simulador.js';
import { reducir, transferibles } from '../../js/trabajador/consultas.js';
import { contrafactual, hayCrash, comparar } from '../../js/trabajador/contrafactual.js';
import { crearInstantaneas } from '../../js/trabajador/instantaneas.js';
import { crearVigia } from '../../js/trabajador/vigia.js';
import { huella, avanzarDia } from '../../js/motor/motor.js';
import { P, mundo, correr } from './ayuda.js';

function abrir() {
  const todos = [], esperan = new Map();
  let n = 0;
  const s = crearSimulador({
    enviar(msg) { const x = structuredClone(msg); todos.push(x); const e = esperan.get(x.id); if (e && x.tipo !== 'progreso' && !x.suscripcion) { esperan.delete(x.id); x.tipo === 'error' ? e.mal(new Error(x.mensaje)) : e.bien(x); } },
    programar: (fn, ms) => (ms > 0 ? setTimeout(fn, ms) : setImmediate(fn)),
    lanzarContrafactual: (op, alProgreso) => ({ promesa: contrafactual({ ...op, alProgreso }), cancelar() {} }),
  });
  const pedir = (tipo, datos = {}) => new Promise((bien, mal) => { const id = ++n; esperan.set(id, { bien, mal }); s.recibir({ tipo, id, ...datos }); });
  return { s, todos, pedir };
}
const crear = (pedir, mas = {}) => pedir('crear', { parametros: P, semilla: 7, ...mas });

test('crear, avanzar y comprobar: la huella es la del motor solo', async () => {
  const { pedir, todos } = abrir(), c = await crear(pedir);
  assert.equal(c.version, (await import('../../js/version.js')).VERSION);
  assert.deepEqual(c.estrategias.map((e) => e.etiqueta), ['mono', 'momentum', 'indexado']); assert.equal(c.empresas.length, 16);
  const e = await pedir('paso', { dias: 300 });
  assert.equal(e.dia, 300); assert.equal(e.motivoParada.tipo, 'objetivo'); assert.equal(e.enMarcha, false);
  const x = await pedir('comprobar');
  assert.ok(x.ok); assert.equal(x.huella, huella(correr(mundo(7), 300)));
  assert.ok(todos.some((m) => m.tipo === 'estado' && m.id === undefined));
  await assert.rejects(pedir('nada'), /mensaje desconocido/);
  await assert.rejects(abrir().pedir('paso'), /todavía no hay ninguna simulación/);
});

test('consultas: series, velas, familias, derivadas, comodines y reducción', async () => {
  const { pedir, s } = abrir(); await crear(pedir); await pedir('paso', { dias: 600 });
  const q = async (consulta) => (await pedir('consultar', { consulta })).datos;
  const a = await q({ serie: 'indices', claves: ['global'] });
  assert.equal(a.x.length, 600); assert.equal(a.paso, 1);
  const b = await q({ serie: 'indices', claves: ['global'], puntos: 100 });
  assert.ok(b.x.length <= 102 && b.paso > 1);
  assert.equal(Math.max(...b.y.global), Math.max(...a.y.global)); assert.equal(Math.min(...b.y.global), Math.min(...a.y.global));
  const v = await q({ serie: 'indices', claves: ['volumen', 'global'], puntos: 60 }), vol = (await q({ serie: 'indices', claves: ['volumen'] })).y.volumen;
  const suma = (x) => x.reduce((p, r) => p + r, 0);
  assert.ok(Math.abs(suma(v.y.volumen) / suma(vol) - 1) < 1e-5); assert.equal(v.y.global.at(-1), a.y.global[599]);
  const w = await q({ serie: 'velas', quien: 3, periodo: 'semana', puntos: 1000 });
  assert.equal(w.x.length, 120); assert.equal(w.paso, 5);
  assert.equal((await q({ serie: 'velas', quien: 3, periodo: 'semana', puntos: 5 })).periodo, 'anio');
  assert.equal((await q({ serie: 'velas', quien: 'sector:energia', periodo: 'mes' })).unidad, 'puntos');
  const c = await q({ serie: 'estrategias', claves: ['cuota:*', 'indice:mono'], desde: 100, hasta: 199 });
  assert.equal(c.x.length, 100);
  for (let d = 0; d < 100; d++) assert.ok(Math.abs(c.y['cuota:mono'][d] + c.y['cuota:momentum'][d] + c.y['cuota:indexado'][d] - 1) < 1e-6);
  const r = s.sim.reg.serie('estrategias', 'rentNeta:mono', 100, 199);
  assert.ok(Math.abs(c.y['indice:mono'][99] / 1000 - r.reduce((p, x) => p * (1 + x), 1)) < 1e-6);
  const f = await q({ serie: 'familias', claves: ['patrimonio:*'] });
  assert.deepEqual(Object.keys(f.y).sort(), ['patrimonio:azar', 'patrimonio:indexada', 'patrimonio:tendencia']);
  const ventas = await q({ serie: 'familias', claves: ['ventas:tendencia', 'ventas:tendencia:STOP'] });
  assert.ok(ventas.y['ventas:tendencia'].some((x) => x > 0));
  assert.equal((await q({ serie: 'genes', claves: ['p50:momentum:n'] })).x.length, 28);
  assert.ok((await q({ serie: 'inversor', claves: [3] })).y[3].length === 28);
  await assert.rejects(q({ serie: 'indices', claves: ['x'] }), /no tiene/); await assert.rejects(q({ serie: 'nada', claves: ['x'] }), /no lleva «nada»/);
});

test('listas y fichas: salen todas, son clonables y mirarlas no altera la simulación', async () => {
  const { pedir, s } = abrir(); await crear(pedir); await pedir('paso', { dias: 260 });
  const lista = async (q) => (await pedir('consultar', { consulta: q })).datos, f = async (clase, clave) => (await pedir('ficha', { clase, clave })).ficha;
  const e = await lista({ lista: 'empresas', mini: 30 });
  assert.equal(e.filas.length, s.sim.m.viva.reduce((a, x) => a + x, 0)); assert.equal(e.filas[0].mini.length, 30); assert.equal(e.filas.filter((x) => x.esBanco).length, 1); assert.equal(e.fondos.length, 2);
  const est = await lista({ lista: 'estrategias', desde: 50 });
  assert.ok(Math.abs(est.filas.reduce((a, x) => a + x.cuota, 0) - 1) < 1e-6); assert.ok(est.filas.every((x) => Number.isFinite(x.ventaja)));
  const ricos = (await lista({ lista: 'inversores', orden: 'ricos', limite: 5 })).filas;
  assert.ok(ricos[0].patrimonio >= ricos[4].patrimonio);
  for (const orden of ['pobres', 'antiguos', 'nuevos', 'arruinados', 'azar']) await lista({ lista: 'inversores', orden });
  const g = await lista({ lista: 'genes', genes: ['periodo', 'ventana'] }).catch(() => lista({ lista: 'genes', genes: ['periodo'] }));
  assert.equal(g.valores.periodo.length, 60);
  assert.equal((await lista({ lista: 'genealogia' })).id.length, 60); await lista({ lista: 'sucesos' }); await lista({ lista: 'instantaneas' });
  const i = await f('inversor', ricos[0].id);
  assert.ok(Math.abs(i.cartera.reduce((a, x) => a + x.valor, 0) + i.efectivo - i.deuda - i.patrimonio) < 0.01); assert.equal(i.puestoPorRiqueza.puesto, 1); assert.ok(i.genes.length >= 11);
  const em = await f('empresa', 3);
  assert.ok(em.accionistas.length === 10 && em.resultados.length >= 4 && em.valor.conTiposDeHoy > 0);
  assert.equal((await f('empresa', 'indice')).fondo, true); assert.ok((await f('estrategia', 'indexado')).cartera.length > 0);
  assert.ok((await f('banco')).balance.capital > 0); assert.ok((await f('central')).tipo >= 0);
  await assert.rejects(f('inversor', 5000), /no existe el inversor/); await assert.rejects(f('empresa', 'x'), /no existe la empresa/);
  await pedir('paso', { dias: 100 });
  assert.equal((await pedir('comprobar')).huella, huella(correr(mundo(7), 360)));
  for (const que of ['indices', 'banca', 'precios', 'estrategias', 'clasificacion', 'empresas', 'sucesos', 'parametros']) {
    const x = await pedir('exportar', { que, formato: que === 'parametros' ? 'json' : 'csv' });
    assert.ok(x.texto.length >= 11, que);
    if (que === 'precios') assert.match(x.texto.split('\r\n')[5], /^4;1;\d+,?\d*;/);
  }
  assert.equal(s.sim.m.dia, 360);
});

test('guardar y cargar: sigue igual y conserva las series', async () => {
  const a = abrir(); await crear(a.pedir, { experimento: 'prueba', intervenciones: [{ dia: 150, cambios: { 'banco.gasto': 0.1 } }] });
  await a.pedir('paso', { dias: 120 });
  const g = await a.pedir('guardar'); assert.equal(g.dia, 120);
  const b = abrir(), c = await b.pedir('cargar', { buffer: g.buffer });
  assert.equal(c.dia, 120); assert.equal(c.experimento, 'prueba'); assert.equal(c.cargado, true);
  await a.pedir('paso', { dias: 100 }); await b.pedir('paso', { dias: 100 });
  const [x, y] = [await a.pedir('comprobar'), await b.pedir('comprobar')];
  assert.equal(x.huella, y.huella); assert.equal(b.s.sim.m.p['banco.gasto'], 0.1);
  const q = { consulta: { serie: 'indices', claves: ['global', 'per'] } };
  assert.deepEqual((await b.pedir('consultar', q)).datos, (await a.pedir('consultar', q)).datos);
  await assert.rejects(b.pedir('cargar', { buffer: new ArrayBuffer(32) }), /no es una simulación guardada/);
  assert.equal((await b.pedir('comprobar')).huella, y.huella, 'un archivo malo no estropea lo que había');
});

test('marcha, ritmo, pausa, paradas y suscripciones', async () => {
  const { pedir, s, todos } = abrir(); await crear(pedir);
  s.recibir({ tipo: 'paradas', dia: 40 });
  s.recibir({ tipo: 'suscribir', id: 's1', cadaMs: 0, consultas: [{ serie: 'indices', claves: ['global'] }, { lista: 'empresas' }] });
  s.recibir({ tipo: 'marcha' });
  while (s.sim.m.dia < 40) await new Promise((r) => setTimeout(r, 5));
  await new Promise((r) => setTimeout(r, 30));
  assert.equal(s.sim.m.dia, 40); assert.equal(todos.filter((m) => m.tipo === 'estado').at(-1).motivoParada.tipo, 'dia');
  const d = todos.filter((m) => m.tipo === 'datos' && m.id === 's1');
  assert.ok(d.length >= 2 && d.at(-1).dia === 40 && d.at(-1).datos[0].x.length === 40);
  s.recibir({ tipo: 'ritmo', diasPorSegundo: 50 }); s.recibir({ tipo: 'marcha' });
  await new Promise((r) => setTimeout(r, 400));
  const e = await pedir('pausa'), hechos = e.dia - 40;
  assert.ok(hechos >= 8 && hechos <= 30, `${hechos} días en 0,4 s a 50 al segundo`); assert.equal(e.enMarcha, false);
  const dia = s.sim.m.dia; await new Promise((r) => setTimeout(r, 60)); assert.equal(s.sim.m.dia, dia);
  assert.deepEqual((await pedir('parametros', { cambios: { 'banco.gasto': 0.05, 'mundo.inversores': 100 } })).reiniciar, ['mundo.inversores']);
  assert.deepEqual((await pedir('seguir', { inversor: 4 })).seguidos, [4]);
  const largo = pedir('paso', { dias: 100000 }), nuevo = await crear(pedir);        // crear otra no deja a nadie esperando
  assert.ok((await largo).dia < 100000); assert.equal(nuevo.dia, 0); assert.equal(s.sim.m.dia, 0);
});

test('contrafactual: sin cambiar nada, los dos brazos son iguales; y el pasado se repite tal cual', async () => {
  const { pedir, todos } = abrir(); await crear(pedir); await pedir('paso', { dias: 150 });
  await pedir('parametros', { cambios: { 'banco.gasto': 0.2 } }); await pedir('paso', { dias: 100 });
  const r = await pedir('contrafactual', { desdeDia: 160, hastaDia: 200, cambios: {}, replicas: 3 });
  assert.equal(r.con.length, 3); assert.deepEqual(r.con, r.sin); assert.notDeepEqual(r.con[0], r.con[1]);
  assert.equal(r.x[0], 159); assert.equal(r.con[0].length, 41); assert.equal(r.real.length, 41); assert.equal(r.p1, r.p0);
  assert.equal(todos.filter((m) => m.tipo === 'progreso').length, 3);
  const z = await pedir('contrafactual', { desdeDia: 160, hastaDia: 200, cambios: { 'mercado.comision': 0.02 }, replicas: 2 });
  assert.notDeepEqual(z.con[0], z.sin[0]); assert.deepEqual(z.con[0], r.con[0]);
  await assert.rejects(pedir('contrafactual', { desdeDia: 160, cambios: { 'mundo.inversores': 5 } }), /solo se puede cambiar al empezar/);
  await assert.rejects(pedir('contrafactual', { desdeDia: 999, cambios: {} }), /todavía no ha llegado/);
});

test('contrafactual: el mundo del día pedido es el mismo que se vivió', async () => {
  const m = mundo(3), inst = crearInstantaneas();
  let foto = null;
  for (let d = 0; d < 130; d++) { inst.mirar(m); if (m.dia === 100) foto = m.mercado.indGlobal; avanzarDia(m); }
  await inst.reposo();
  const f = inst.antesDe(100), n = await inst.mundoDe(f);
  assert.equal(f.dia, 63);
  while (n.dia < 100) avanzarDia(n);
  assert.equal(n.mercado.indGlobal, foto);
});

test('instantáneas: una al año, seis trimestres recientes, las de los crashes y nunca más del tope', async () => {
  const m = mundo(1), inst = crearInstantaneas(10);
  for (let d = 0; d <= 252 * 9; d += 63) { m.dia = d; inst.mirar(m); if (d === 252 * 4 + 189) assert.equal(inst.conservar(d - 20), d - 126); }
  await inst.reposo();
  const l = inst.lista(), de = (c) => l.filter((f) => f.clase === c).map((f) => f.dia);
  assert.ok(l.length <= 10, `${l.length}`); assert.deepEqual(de('inicio'), [0]); assert.deepEqual(de('crash'), [252 * 4 + 63]);
  assert.ok(de('trimestre').length <= 6 && de('anual').length >= 1); assert.equal(inst.antesDe(252 * 9).dia, 252 * 9);
  const f = inst.fotos.find((x) => x.gz); assert.ok(f && f.bytes < 0.7 * inst.fotos.find((x) => x.buffer).bytes);
  assert.equal((await inst.mundoDe(f)).dia, f.dia);
});

test('vigía: avisa de un crash una vez, y de una extinción', () => {
  const m = mundo(1), v = crearVigia(m, { dias: 0, plantel: m.plantel }), crashes = [];
  const serie = [1000, 1010, 1050, 1000, 900, 830, 820, 700, 710, 720, 900, 950, 940, 700];
  for (const x of serie) { m.mercado.indGlobal = x; m.dia++; const r = v.dia(m, { plantel: m.plantel }); if (r.crash) crashes.push(r.crash); }
  assert.deepEqual(crashes.map((c) => [c.dia, c.pico]), [[5, 2], [13, 2]]);
  for (let i = 0; i < m.N; i++) if (m.estr[i] === 1 && m.vivo[i]) { m.vivo[i] = 0; m.vivos--; }
  assert.equal(v.dia(m, { plantel: m.plantel }).extincion.estrategia, 'momentum');
});

test('crash, comparación de brazos, reducción con huecos y transferibles', () => {
  assert.ok(hayCrash([100, 90, 79])); assert.ok(!hayCrash([100, 90, 81])); assert.ok(!hayCrash(Array.from({ length: 200 }, (_, k) => 100 - k * 0.2)));
  const c = comparar([true, true, true, true, false], [false, false, true, false, false]);
  assert.equal(c.p1, 0.8); assert.equal(c.p0, 0.2); assert.ok(Math.abs(c.atribuible - 0.75) < 1e-12); assert.ok(c.intervaloDiferencia[0] <= 0.6 && c.intervaloDiferencia[1] >= 0.6);
  assert.equal(comparar([false, false], [false, true]).atribuible, null);
  const x = Float64Array.from({ length: 100 }, (_, k) => k), y = { a: Float32Array.from(x, (k) => (k < 50 ? NaN : k)) }, r = reducir(x, y, { a: 'ultimo' }, 20);
  assert.ok(r.x.length <= 22 && Number.isNaN(r.y.a[0]) && r.y.a.at(-1) === 99);
  const t = new Float32Array(4); assert.equal(transferibles({ a: t, b: [t, { c: new Uint8Array(new ArrayBuffer(8), 0, 4) }] }).size, 1);
});

test('con el crédito abierto a todos: el rasgo se ve en las fichas y en la serie de genes; de fábrica, el registro tiene la forma de siempre', async () => {
  const { pedir, s } = abrir(), f = async (clase, clave) => (await pedir('ficha', { clase, clave })).ficha;
  await crear(pedir, { parametros: { ...P, 'banco.margen': 'todos', 'evolucion.rodaje': 0, 'banco.topeCreditoBolsa': 0.5, 'banco.topeCreditoCapital': 10 } });
  await pedir('paso', { dias: 300 });
  const c = (await f('banco')).credito;
  assert.ok(c.quieren > 10 && c.quieren < 50 && c.endeudados > 0 && c.mediaVeces > 1 && c.sobreBolsa > 0 && c.sobreBolsa <= 1.2 * c.topeSobreBolsa, JSON.stringify(c));
  const g = (await pedir('consultar', { consulta: { lista: 'genes', genes: ['apalancamiento'], estrategia: 'mono' } })).datos, v = g.valores.apalancamiento;
  assert.ok(v.length === 20 && v.every((x) => x >= 1 && x <= 2) && v.some((x) => x > 1) && v.some((x) => x === 1)); assert.equal(g.definiciones.apalancamiento.max, 2);
  const y = (await pedir('consultar', { consulta: { serie: 'genes', claves: ['media:mono:apalancamiento'] } })).datos.y['media:mono:apalancamiento'];
  assert.ok(Math.abs(y.at(-1) - v.reduce((a, x) => a + x, 0) / 20) < 1e-5);
  assert.ok((await f('estrategia', 'mono')).genes.some((x) => x.clave === 'apalancamiento'));
  const i = await f('inversor', g.id[v.findIndex((x) => x > 1)]);
  assert.ok(i.apalancamiento.quiere > 1 && i.apalancamiento.hoy > 0 && i.apalancamiento.maximo === 2); assert.equal(i.llamadasMargen, 0); assert.equal(i.genes.at(-1).clave, 'apalancamiento');
  assert.equal((await pedir('comprobar')).ok, true);
  assert.equal(s.sim.reg.descripcion('genes').length % 4, 0);
  const otra = abrir(); await crear(otra.pedir); await otra.pedir('paso', { dias: 30 });
  assert.ok(!otra.s.sim.reg.descripcion('genes').some((x) => x.clave.includes('apalancamiento')));
  const n = (await otra.pedir('ficha', { clase: 'inversor', clave: 3 })).ficha;
  assert.equal(n.apalancamiento.quiere, null); assert.ok(n.genes.every((x) => x.clave !== 'apalancamiento'));
});
