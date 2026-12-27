import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Azar } from '../../js/motor/azar.js';
import { exp } from '../../js/motor/mates.js';
import * as E from '../../js/motor/analisis/estadistica.js';
import { HECHOS, medidasPrecio, medidasEmpresas, medir, juzgar, juntarSemillas, volumenRelativo, hechosEstilizados } from '../../js/motor/analisis/hechos.js';
import { paseo, garch, entrada, cte } from './series.js';

const cerca = (x, y, tol, que = '') => assert.ok(Math.abs(x - y) <= tol, `${que}: ${x}, se esperaba ${y} ± ${tol}`);
const DIAS = 10081, hecho = (m, id) => juzgar(m).find((h) => h.id === id);

test('estadística: valores hechos a mano', () => {
  const m = E.momentos([1, 2, 3, 4, NaN]);
  cerca(m.media, 2.5, 1e-15); cerca(m.varianza, 5 / 3, 1e-15); cerca(m.asimetria, 0, 1e-15); cerca(m.curtosis, 1.64 - 3, 1e-12); assert.equal(m.n, 4);
  assert.equal(E.mediana([3, NaN, 1, 2]), 2); cerca(E.cuantil([0, 10], 0.25), 2.5, 1e-12);
  assert.equal(E.cuantil([1, Infinity, Infinity], 1), Infinity);
  cerca(E.correlacion([1, 2, 3, 4], [2, 4, 6, 8]), 1, 1e-12); cerca(E.correlacion([1, 2, 3, 4], [9, -1, -2, -3], 1), -1, 1e-12, 'x[i] con y[i+1]');
  cerca(E.anualizada(paseo(1, 253, 0, 0.01)), exp(2.52) - 1, 1e-9);
  const r = E.recta([0, 1, 2], [1, 3, 5]); cerca(r.a, 1, 1e-12); cerca(r.b, 2, 1e-12);
  assert.ok(Number.isNaN(E.mediana([]))); assert.ok(Number.isNaN(E.hill([1, 2, 3])));
});
test('Hill: recupera el exponente de una Pareto', () => {
  const r = new Azar().sembrar(3);
  for (const a of [2, 3, 5]) cerca(E.hill(Float64Array.from({ length: 200000 }, () => exp(exponencial(r) / a))), a, 0.12 * a / 2, `α = ${a}`);
});
/** Exponencial por suma de colas de una normal: (z1² + z2²)/2. */
function exponencial(r) { const a = r.normal(), b = r.normal(); return (a * a + b * b) / 2; }

test('un paseo gaussiano no tiene colas, ni agrupación, ni apalancamiento, y no pasa por bolsa', () => {
  for (const s of [1, 2, 3]) {
    const m = medidasPrecio(paseo(s, DIAS));
    cerca(m.volIndice, 0.17, 0.005, 'volatilidad'); cerca(m.curtosis, 0, 0.2, 'curtosis'); cerca(m.asimetria, 0, 0.1, 'asimetría');
    for (const k of ['acf1', 'acfAbs1', 'acfAbs20', 'acfAbs60', 'palanca']) cerca(m[k], 0, 0.04, k);
    assert.ok(m.hill > 5.5, `Hill ${m.hill}`);
    for (const id of ['colasIndice', 'exponenteCola', 'agrupacion', 'apalancamiento']) assert.equal(hecho(m, id).cumple, false, id);
  }
});
test('un GARCH asimétrico con colas sí se parece a la bolsa', () => {
  const m = juntarSemillas([1, 2, 3, 4, 5, 6, 7, 8].map((s) => medidasPrecio(garch(s, DIAS)))).medidas;
  for (const id of ['volIndice', 'colasIndice', 'exponenteCola', 'sinMemoria', 'agrupacion', 'apalancamiento']) assert.equal(hecho(m, id).cumple, true, `${id}: ${hecho(m, id).valor}`);
  assert.ok(m.acfAbs1 > m.acfAbs20 && m.acfAbs20 > m.acfAbs60);
});
test('la autocorrelación se detecta con su signo', () => {
  for (const f of [0.3, -0.2]) {
    const r = new Azar().sembrar(5), p = cte(DIAS, 100);
    for (let t = 1, x = 0; t < DIAS; t++) { x = f * x + 0.01 * r.normal(); p[t] = p[t - 1] * exp(x); }
    cerca(medidasPrecio(p).acf1, f, 0.03); assert.equal(hecho(medidasPrecio(p), 'sinMemoria').cumple, false);
  }
});

/** 20 empresas con un factor común; `extra` multiplica el factor cuando la bolsa va cayendo. */
function empresas(semilla, { f = 0.011, propia = 0.0168, unido = 0 } = {}) {
  const r = new Azar().sembrar(semilla, 9), n = 5041, g = cte(n, 100), c = Array.from({ length: 20 }, () => cte(n, 50)), v = c.map(() => cte(n, 0));
  for (let t = 1; t < n; t++) {
    const z = f * r.normal();
    g[t] = g[t - 1] * exp(z);
    for (let j = 0; j < c.length; j++) { const e = z + propia * r.normal(); c[j][t] = c[j][t - 1] * exp(e); v[j][t] = 1000 * exp(0.0004 * t + 0.4 * r.normal() + unido * Math.abs(e)); }
  }
  return { g, l: c.map((cierre, j) => ({ cierre, volumen: v[j] })) };
}
test('empresas: volatilidad, correlación y volumen de un modelo de un factor', () => {
  const a = empresas(1), m = medidasEmpresas(a.l, a.g), rho = 0.011 ** 2 / (0.011 ** 2 + 0.0168 ** 2);
  cerca(m.volAccion, Math.sqrt((0.011 ** 2 + 0.0168 ** 2) * 252), 0.01); cerca(m.corrPares, rho, 0.04);
  cerca(m.corrVolumen, 0, 0.03, 'volumen con tendencia pero sin relación');
  cerca(m.corrExtraCaidas, 0, 0.1, 'con correlación constante no aparece un aumento en las caídas');
  const b = empresas(1, { unido: 30 });
  assert.ok(medidasEmpresas(b.l, b.g).corrVolumen > 0.3);
});
test('los días sin operaciones no inventan relación entre volumen y volatilidad', () => {
  const a = empresas(2), r = new Azar().sembrar(8);
  for (const x of a.l) for (let t = 1; t < x.cierre.length; t++) if (r.uniforme() < 0.3) { x.volumen[t] = 0; x.cierre[t] = x.cierre[t - 1]; }
  // Tras un parón el precio salta más con el volumen de siempre: la medida puede salir cerca de 0, pero no positiva por los ceros.
  cerca(medidasEmpresas(a.l, a.g).corrVolumen, 0, 0.04);
  assert.ok(Number.isNaN(volumenRelativo(cte(200, 0))[150])); cerca(volumenRelativo(cte(200, 7))[150], 1, 1e-12);
});
test('una empresa que nace, muere o casi no cotiza no estropea las medidas', () => {
  const a = empresas(3), sana = medidasEmpresas(a.l, a.g), corta = { cierre: cte(5041, NaN), volumen: cte(5041, NaN) };
  corta.cierre.set(a.l[0].cierre.subarray(0, 40), 100); corta.volumen.fill(5, 100, 140);
  const m = medidasEmpresas(a.l.concat(corta), a.g);
  assert.equal(m.volAccion, sana.volAccion); cerca(m.corrPares, sana.corrPares, 0.02);
});

test('PER, rentabilidad real, prima y rotación', () => {
  const n = 2521, g = Float64Array.from({ length: n }, (_, t) => exp(0.08 * t / 252)), m = medir(entrada(g, { precios: Float64Array.from(g, (_, t) => exp(0.02 * t / 252)), tipo: cte(n, 0.03), per: Float64Array.from(g, (_, t) => (t < 100 ? Infinity : 10 + t % 11)),
    volumen: cte(n, 2), capitalizacion: cte(n, 504) }));
  cerca(m.rentReal, exp(0.06) - 1, 1e-9); cerca(m.prima, exp(0.05) - 1, 1e-9); cerca(m.rotacion, 1, 1e-12);
  assert.ok(m.perMediano >= 15 && m.perMediano <= 16); cerca(m.perAmplitud, 20 / 11, 0.1);
});
test('juzgar: true, false y null; los límites tienen un 1 % de margen', () => {
  assert.deepEqual(juzgar({}).map((h) => h.cumple), HECHOS.map(() => null));
  const una = (id, m) => hecho(m, id).cumple;
  assert.equal(una('hundimientos', { hundimientosSiglo: 200 / 39.99 }), true); assert.equal(una('hundimientos', { hundimientosSiglo: 7.5 }), false);
  assert.equal(una('agrupacion', { acfAbs1: 0.3, acfAbs20: 0.2, acfAbs60: 0.01 }), false); assert.equal(una('agrupacion', { acfAbs1: 0.3, acfAbs20: 0.2 }), null);
  assert.equal(una('bajistas', { bajistasSiglo: 0, bajistasCaida: NaN }), false); assert.equal(una('asimetria', { asimetria: -0.4 }), true);
});
test('juntar semillas: mediana en las medidas y media en los recuentos', () => {
  const j = juntarSemillas([{ curtosis: 1, hundimientosSiglo: 0 }, { curtosis: 100, hundimientosSiglo: 0 }, { curtosis: 5, hundimientosSiglo: 6 }, { curtosis: null, hundimientosSiglo: 2 }]);
  assert.equal(j.medidas.curtosis, 5); assert.equal(j.medidas.hundimientosSiglo, 2); assert.deepEqual(j.rango.curtosis, [1, 100]);
});

test('datos/referencia-real.json: mismos rangos que el código, todo con fuente y enlace', () => {
  const d = JSON.parse(readFileSync(new URL('../../datos/referencia-real.json', import.meta.url), 'utf8')), lim = (r) => r.map((x) => (Number.isFinite(x) ? Number(x.toPrecision(4)) : null));
  assert.deepEqual(d.hechos.map((h) => h.id), HECHOS.map((h) => h.id));
  d.hechos.forEach((h, i) => {
    assert.deepEqual([h.real, h.aceptable, h.clave, h.calibra], [lim(HECHOS[i].real), lim(HECHOS[i].aceptable), HECHOS[i].clave, HECHOS[i].calibra], h.id);
    assert.deepEqual((h.tambien || []).map((x) => [x.clave, x.real, x.aceptable]), (HECHOS[i].tambien || []).map((x) => [x.clave, lim(x.real), lim(x.aceptable)]), h.id);
  });
  for (const h of d.hechos.concat(d.otros)) { assert.equal(typeof h.contrastado, 'boolean', h.id); assert.ok(h.fuentes.length, h.id); for (const f of h.fuentes) assert.match(d.fuentes[f].enlace, /^https?:\/\//); }
  assert.equal(HECHOS.length, 17); assert.deepEqual(HECHOS.filter((h) => h.calibra).map((h) => h.n), [1, 2, 3, 4, 5, 6, 7, 8, 9, 14, 15]);
});
test('hechosEstilizados devuelve los 17 aunque falten las empresas', () => {
  const h = hechosEstilizados(entrada(garch(1, 2521))).hechos;
  assert.equal(h.length, 17); assert.equal(h.find((x) => x.id === 'correlacion').cumple, null);
});
