// Los metales en marcha: con nadie de aquí en metal la bolsa es la misma; las sorpresas solo son sorpresas; años seguidos con todo cuadrado, precios con
// freno, lo de fuera del mismo tamaño frente a la economía, y con derivados a la vez.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { composicion } from './estrategias.js';
import { crearMundo, avanzarDia, cuadre, aplicarParametros, composicionPorDefecto } from '../../js/motor/motor.js';
import { estrategiaDe } from '../../js/motor/mundo.js';
import { crearRegistro } from '../../js/motor/registro/registro.js';
import { entradaAnalisis } from '../../js/motor/registro/entrada.js';
import { detectarCrashes } from '../../js/motor/analisis/crashes.js';
import { hechosMetales, metalesEnCrashes, burbujasMetal } from '../../js/motor/analisis/metales.js';
import { correlacion } from '../../js/motor/analisis/estadistica.js';
import { listar } from '../../js/trabajador/listas.js';
import { ficha } from '../../js/trabajador/fichas.js';
import { exp, ln } from '../../js/motor/mates.js';
import { K } from '../../js/motor/contratos.js';

const P = { 'mundo.inversores': 200, 'mundo.casillas': 400 };
const anios = (m, n, cada) => { for (let d = 0; d < 252 * n; d++) { avanzarDia(m); if (cada) cada(m); } };

test('encendido y sin nadie de aquí en metal: las acciones, idénticas a apagado (2 semillas × 5 años), y el metal cotiza solo', () => {
  for (const semilla of [21, 22]) {
    const sin = crearMundo(P, semilla), con = crearMundo({ ...P, 'metales.activo': true, 'mundo.composicion': composicionPorDefecto() }, semilla);
    assert.ok(con.plantel.every((e, k) => estrategiaDe(con, k).metales !== true)); assert.ok(con.metal.G === 2 && con.p['metales.tipoReal'] > 0 && con.p['metales.ciclo'] > 0);
    const a = con.metal.a[0], p0 = con.precio[a];
    let movido = 0;
    for (let d = 0; d < 252 * 5; d++) {
      avanzarDia(sin); avanzarDia(con);
      if (con.precio[a] !== p0) movido++;
      assert.equal(con.mercado.volumen[a], 0);
    }
    assert.deepEqual(Array.from(con.precio.subarray(0, sin.A)), Array.from(sin.precio), `semilla ${semilla}`);
    assert.deepEqual(Array.from(con.patr), Array.from(sin.patr));
    assert.ok(movido > 1000); assert.deepEqual(cuadre(con).errores, []);
  }
});

test('sin imprevistos de la economía ni del banco central, las sorpresas son cero; un cambio de sesgo sí lo es', () => {
  const sin = { ...P, 'metales.activo': true, 'metales.ruidoOro': 0, 'metales.ruidoPlata': 0, 'economia.choques': 0, 'economia.recesiones': 0, 'mundo.composicion': composicionPorDefecto() };
  const m = crearMundo(sin, 5);
  anios(m, 2);
  assert.deepEqual(Array.from(m.metal.z), [0, 0]);
  aplicarParametros(m, { 'central.sesgo': -0.01 });
  avanzarDia(m);
  assert.ok(Math.abs(m.metal.z[0] - 13 * 0.5 * 0.01) < 1e-12, `${m.metal.z[0]}`);
  const n = crearMundo({ ...sin, 'economia.choques': 1 }, 5);
  anios(n, 1);
  assert.ok(m.metal.z[0] !== 0 && n.metal.z[0] !== 0 && n.metal.z[1] !== n.metal.z[0]);
});

test('8 años con gente en metal: todo cuadra cada día, el precio tiene freno y lo de fuera va con la economía', () => {
  const m = crearMundo({ ...P, 'metales.activo': true, 'mundo.composicion': composicion(3) }, 31), reg = crearRegistro(m, { modo: 'resumen' }), mt = m.metal;
  let peor = 0, malos = 0;
  const conPib = () => Array.from(mt.H, (h, g) => h * exp(mt.base[g]) / m.macro.pib), antes = conPib();
  for (let d = 0; d < 252 * 8; d++) {
    avanzarDia(m, reg);
    if (!cuadre(m).ok) malos++;
    for (let g = 0; g < mt.G; g++) peor = Math.max(peor, Math.abs(ln(m.precio[mt.a[g]]) - mt.ref[g]));
  }
  assert.equal(malos, 0); assert.ok(peor < ln(50), `el precio se aparta de ref ×${exp(peor)}`);
  // lo de fuera, sin sus noticias, va con el PIB nominal: exacto. Frente a la bolsa baila con ella (la tirada larga mide que no tenga tendencia)
  conPib().forEach((x, g) => assert.ok(Math.abs(x / antes[g] - 1) < 1e-9, `metal ${g}: ${antes[g]} → ${x}`));
  for (const id of ['oro', 'plata']) {
    const prof = reg.serie('metales', `${id}:profundidad`);
    assert.ok(prof.at(-1) / prof[0] > 0.5 && prof.at(-1) / prof[0] < 2, `${id}: profundidad de ${prof[0]} a ${prof.at(-1)}`);
    assert.ok(reg.serie('metales', `${id}:inversores`).at(-1) > 0);
  }
  const e = entradaAnalisis(reg, { desde: 252 });
  const h = hechosMetales(e);
  assert.equal(h.hechos.length, 9); assert.ok(h.medidas.volOro > 0 && h.medidas.relacionMediana > 0);
  assert.ok(Array.isArray(metalesEnCrashes(e, detectarCrashes(e.global)))); assert.ok(Array.isArray(burbujasMetal(e).oro));
  const sim = { m, reg }, lista = listar(sim, { lista: 'metales' });
  assert.equal(lista.hay, true); assert.equal(lista.metales.length, 2); assert.ok(lista.quien.some((x) => x.estrategia === 'p-oro-fijo' && x.oro > 0));
  let i = 0;
  while (!(m.vivo[i] && m.pos[(K + i) * m.A + mt.a[0]] > 0)) i++;
  const f = ficha(sim, 'inversor', m.idInv[i]);
  assert.ok(f.metales.some((x) => x.cual === 'oro' && x.onzas > 0)); assert.ok(f.cartera.some((x) => x.id === 'oro'));
  assert.deepEqual(listar({ m: crearMundo(P, 1), reg }, { lista: 'metales' }), { hay: false });
});

test('con quien solo reequilibra, la plata (la más estrecha) no va en vaivén: autocorrelación diaria entre −0,1 y 0,1', () => {
  // con quien compra al azar o persigue la subida sale en torno a +0,2: órdenes que se cumplen en varios días, inercia que nace dentro (no vaivén)
  const m = crearMundo({ ...P, 'metales.activo': true, 'mundo.composicion': { ...composicionPorDefecto(), 'p-oro-fijo': 3 } }, 31), a = m.metal.a[1], p = [];
  anios(m, 7, (x) => p.push(x.precio[a]));
  const r = Float64Array.from({ length: p.length - 253 }, (_, k) => ln(p[k + 253] / p[k + 252])), rho = correlacion(r.subarray(0, -1), r.subarray(1));
  assert.ok(Math.abs(rho) < 0.1, `autocorrelación diaria de la plata: ${rho}`);
});

test('derivados y metales a la vez: 3 años con todo cuadrado', () => {
  const m = crearMundo({ ...P, 'metales.activo': true, 'derivados.activo': true, 'derivados.desde': 1, 'evolucion.rodaje': 1, 'mundo.composicion': { ...composicionPorDefecto({ derivados: true }), ...composicion(2) } }, 41);
  let malos = 0;
  anios(m, 3, (x) => { if (!cuadre(x).ok) malos++; });
  assert.equal(malos, 0); assert.ok(m.deriv && m.metal);
});
