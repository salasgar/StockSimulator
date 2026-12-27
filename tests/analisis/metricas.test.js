import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Azar } from '../../js/motor/azar.js';
import { ln, exp } from '../../js/motor/mates.js';
import { tir, metricasEstrategia, clasificacion, descomponerCuota, numeroEfectivo, ritmoCuota } from '../../js/motor/analisis/metricas.js';
import { intervalo, pSignos, holm, emparejar, compararEstrategias, semillasNecesarias } from '../../js/motor/analisis/inferencia.js';
import { resumenSimulacion, bytes, TOPE_BYTES } from '../../js/motor/analisis/resumen.js';
import { crearMundo, avanzarDia, ESTRATEGIAS } from '../../js/motor/motor.js';
import { crearRegistro } from '../../js/motor/registro/registro.js';
import { entradaAnalisis } from '../../js/motor/registro/entrada.js';
import { entrada, fondo, cte, garch } from './series.js';

const cerca = (x, y, tol, que = '') => assert.ok(Math.abs(x - y) <= tol, `${que}: ${x}, se esperaba ${y} ± ${tol}`);
const N = 2521, rent = (semilla, media, vol = 0.01) => { const r = new Azar().sembrar(semilla); return Float64Array.from({ length: N }, (_, t) => (t ? media + vol * r.normal() : 0)); };
const indiceDe = (r) => { const p = cte(r.length, 100); for (let t = 1; t < r.length; t++) p[t] = p[t - 1] * (1 + r[t]); return p; };

test('la rentabilidad no depende del dinero que entra; la TIR, sí', () => {
  const r = rent(1, 0.0004), F = cte(N, 0).map((_, t) => (t % 21 === 0 && t ? 5000 : 0)), solo = fondo('a', 1e6, r), con = fondo('b', 1e6, r, { flujo: F });
  const e = entrada(indiceDe(r), { estrategias: [solo, con] }), a = metricasEstrategia(solo, e), b = metricasEstrategia(con, e);
  cerca(a.rpt, b.rpt, 1e-12); cerca(a.ventaja, 0, 1e-12, 'quien hace lo que el índice no tiene ventaja'); cerca(a.tir, a.rpt, 1e-9); cerca(a.beta, 1, 1e-9); cerca(a.alfa, 0, 1e-9);
  assert.ok(Math.abs(b.tir - b.rpt) > 1e-5); cerca(a.anios, 10, 1e-12);
});
test('entrar a destiempo: el fondo gana y sus partícipes no', () => {
  const r = cte(505, 0).map((_, t) => (t === 0 ? 0 : t <= 252 ? 0.002 : -0.0015)), s = fondo('x', 1e6, r, { flujo: cte(505, 0).map((_, t) => (t === 252 ? 2e7 : 0)) }), m = metricasEstrategia(s, entrada(indiceDe(r), { estrategias: [s] }));
  assert.ok(m.rpt > 0 && m.tir < 0 && m.malMomento > 0, `${m.rpt} ${m.tir}`);
});
test('TIR: casos de cuenta corriente', () => {
  cerca(tir(100, cte(252, 0), 110), 0.10, 1e-9); const i = 0.0002; let b = 100; const f = cte(300, 3); for (const x of f) b = b * (1 + i) + x; cerca(tir(100, f, b), exp(252 * ln(1 + i)) - 1, 1e-9);
});
test('ventaja logarítmica: castiga la volatilidad con la misma media', () => {
  const base = cte(N, 0.0004), r = cte(N, 0).map((_, t) => (t ? 0.0004 + (t % 2 ? 0.02 : -0.02) : 0)), s = fondo('v', 1e6, r), m = metricasEstrategia(s, entrada(indiceDe(base), { estrategias: [s] }));
  cerca(m.ventaja, -252 * 0.02 ** 2 / 2, 0.0006); cerca(m.volatilidad, 0.02 * Math.sqrt(252), 0.001); assert.ok(m.caidaMaxima < 0);
});
test('ruina: con un 2 % anual de bajas, un 18 % en diez años', () => {
  const s = fondo('r', 1e6, cte(N, 0), { muertes: cte(N, 0.02 * 100 / 252) }), m = metricasEstrategia(s, entrada(cte(N, 100), { estrategias: [s] }));
  cerca(m.ruinaAnual, 0.02, 1e-9); cerca(m.ruina10, 1 - exp(-0.2), 1e-9); cerca(m.descendencia, -0.02, 1e-9);
});
test('una estrategia que se extingue: se mide mientras existió', () => {
  const r = rent(2, 0.0004), s = fondo('e', 1e6, r), e = entrada(indiceDe(r), { estrategias: [s, fondo('f', 1e6, r)] });
  for (let t = 1000; t < N; t++) { s.patrimonio[t] = 0; s.rentNeta[t] = 0; s.inversores[t] = 0; }
  s.rentNeta[1000] = r[1000];
  const m = metricasEstrategia(s, e); cerca(m.anios, 1000 / 252, 1e-9); cerca(m.ventaja, 0, 1e-9); assert.equal(m.cuotaFinal, 0); assert.ok(Number.isNaN(descomponerCuota(s, e).total)); assert.equal(clasificacion(e).length, 2);
});
test('la cuota se descompone exactamente en ventaja, fuga, mutación y ruina', () => {
  const z = (cada, x) => cte(N, 0).map((_, t) => (t && t % cada === 0 ? x : 0)), entra = z(63, 30000), gasto = z(21, -2000), ruina = z(500, -7000), suma = (...l) => l[0].map((_, t) => l.reduce((s, v) => s + v[t], 0));
  const a = fondo('a', 1e6, rent(1, 0.0006), { flujo: suma(entra, gasto, ruina), mutaEntra: entra }), b = fondo('b', 1e6, rent(2, 0.0002), { flujo: suma(entra.map((x) => -x), gasto), mutaSale: entra });
  const sucesos = []; for (let t = 500; t < N; t += 500) sucesos.push({ dia: t, tipo: 'ruina', estrategia: 'a', patrimonio: 7000 });
  const e = entrada(cte(N, 100), { estrategias: [a, b], sucesos }), d = descomponerCuota(a, e), c = (t) => a.patrimonio[t] / (a.patrimonio[t] + b.patrimonio[t]);
  cerca(d.total, ln(c(N - 1) / c(0)), 1e-9); cerca(d.resto, 0, 1e-9); assert.ok(d.ventaja > 0 && d.mutacion > 0 && d.ruina < 0, JSON.stringify(d));
  // Crecer SOLO por mutación tiene que verse.
  const p = fondo('p', 1e6, cte(N, 0), { flujo: entra, mutaEntra: entra }), q = fondo('q', 1e7, cte(N, 0), { flujo: entra.map((x) => -x), mutaSale: entra }), k = descomponerCuota(p, entrada(cte(N, 100), { estrategias: [p, q] }));
  cerca(k.ventaja, 0, 1e-12); cerca(k.mutacion, k.total, 1e-12); assert.ok(k.total > 0.5);
});
test('número efectivo y ritmo de la cuota', () => {
  cerca(numeroEfectivo([1, 1, 1, 1]), 4, 1e-12); assert.equal(numeroEfectivo([5, 0]), 1); assert.equal(numeroEfectivo([]), 0);
  const a = fondo('a', 1, cte(N, 0.0001)), b = fondo('b', 1e6, cte(N, 0)); cerca(ritmoCuota(a, entrada(cte(N, 1), { estrategias: [a, b] })), 0.0252, 1e-4);
});

test('Holm: ejemplo hecho a mano', () => {
  const h = holm([0.01, 0.04, NaN, 0.03, 0.005]); [0.03, 0.06, NaN, 0.06, 0.02].forEach((x, i) => (x === x ? cerca(h[i], x, 1e-12) : assert.ok(Number.isNaN(h[i]))));
});
test('p por cambio de signos: exacta con pocas semillas, y su mínimo', () => {
  assert.equal(pSignos([1, 1, 1, 1, 1, 1, 1, 1]), 2 / 256); assert.equal(pSignos([1, -1]), 1); assert.equal(pSignos([3, 1, -1]), 0.75);
  assert.ok(pSignos(Array.from({ length: 20 }, (_, i) => 1 + i % 3)) < 0.001);
});
test('el intervalo cubre lo que dice, con pocas semillas; y p se equivoca un 5 %', () => {
  for (const [n, minimo] of [[5, 0.87], [8, 0.91], [20, 0.92]]) {
    const r = new Azar().sembrar(n, 77); let dentro = 0, falsos = 0; const V = 600;
    for (let k = 0; k < V; k++) { const v = Array.from({ length: n }, () => r.normal()), i = intervalo(v, { repeticiones: 600, semilla: k + 1 }); if (i.bajo <= 0 && i.alto >= 0) dentro++; if (n === 8 && pSignos(v) <= 0.05) falsos++; }
    assert.ok(dentro / V > minimo && dentro / V < 0.98, `n = ${n}: ${dentro / V}`); if (n === 8) assert.ok(falsos / V < 0.075, `falsos ${falsos / V}`);
  }
});
test('24 estrategias idénticas: siempre hay una primera, y casi nunca se la declara ganadora', () => {
  let ganadoras = 0;
  for (let k = 0; k < 40; k++) {
    const r = new Azar().sembrar(k, 5), v = {}; for (let s = 0; s < 24; s++) v[`e${s}`] = Array.from({ length: 12 }, () => 0.01 * r.normal());
    const l = compararEstrategias(v, { repeticiones: 100 }); assert.ok(l[0].valor > 0); if (l.some((x) => x.concluyente)) ganadoras++;
  }
  assert.ok(ganadoras <= 6, `${ganadoras} de 40`);
  const r = new Azar().sembrar(9), v = { buena: Array.from({ length: 20 }, () => 0.02 + 0.01 * r.normal()), nula: Array.from({ length: 20 }, () => 0.01 * r.normal()) }, l = compararEstrategias(v, { mejorMono: cte(20, 0.005) });
  assert.equal(l[0].etiqueta, 'buena'); assert.equal(l[0].concluyente, true); assert.equal(l[1].concluyente, false); assert.equal(compararEstrategias(v, { mejorMono: cte(20, 0.05) })[0].concluyente, false);
});
test('emparejar por semilla quita el ruido común; semillas necesarias del diseño', () => {
  const r = new Azar().sembrar(4), a = Array.from({ length: 10 }, () => 5 * r.normal()), d = emparejar(a, a.map((x) => x + 0.1 + 0.01 * r.normal())); assert.ok(d.bajo > 0.08 && d.alto < 0.12 && d.aFavor === 10 && d.p < 0.01);
  assert.equal(semillasNecesarias(0.01, 0.07, 50), 8); assert.equal(semillasNecesarias(0.005, 0.07, 50), 31); assert.equal(semillasNecesarias(0.05, 0.07, 50, 25), 10, 'con 25 comparaciones, 8 semillas no pueden bastar');
});

test('resumen de una simulación de verdad: cabe, sale igual dos veces y sin estrategias no dice nada de ellas', () => {
  const m = crearMundo({ 'mundo.inversores': 80, 'mundo.casillas': 120, 'mundo.empresas': 12, 'mundo.casillasEmpresas': 16 }, 3), reg = crearRegistro(m, { modo: 'resumen' });
  for (let d = 0; d < 700; d++) avanzarDia(m, reg);
  const e = entradaAnalisis(reg, { desde: 100, empresas: true }), a = resumenSimulacion(e), s = JSON.stringify(a);
  assert.ok(bytes(s) <= TOPE_BYTES, `${bytes(s)} bytes`); assert.equal(JSON.stringify(resumenSimulacion(e)), s); assert.equal(a.dias, 600); assert.ok(a.medidas.volIndice > 0 && a.medidas.perMediano > 0 && a.medidas.volAccion > 0);
  assert.equal(Object.keys(a.estrategias.filas).length, m.plantel.length); for (const f of Object.values(a.cuota.filas)) if (f.every((x) => x !== null)) cerca(f[1] + f[2] + f[3] + f[4], f[0], 0.02, 'la cuota cuadra con las series del registro');
  const c = JSON.stringify(resumenSimulacion(e, { estrategias: false })); for (const x of ESTRATEGIAS) if (x.id !== 'per') assert.ok(!c.includes(`"${x.id}"`), x.id); assert.ok(!/estrategias|vendedores|cuota/.test(c));
});
test('el resumen cabe con 40 años, muchos crashes y 29 estrategias', () => {
  const g = garch(3, 10081, { vol: 0.45 }), r = Float64Array.from(g, (x, t) => (t ? x / g[t - 1] - 1 : 0)), l = Array.from({ length: 29 }, (_, k) => fondo(`estrategia-larga-${k}`, 1e6, r.map((x) => x * (0.5 + k / 29)))), e = entrada(g, { estrategias: l, grupos: l.map((x) => x.etiqueta) });
  for (const x of l) { e.ventas[x.etiqueta] = { SENAL: cte(10081, 123.456) }; e.compras[x.etiqueta] = {}; }
  const s = resumenSimulacion(e); assert.ok(s.recuento.crashes > 25, `${s.recuento.crashes}`); assert.ok(bytes(JSON.stringify(s)) <= TOPE_BYTES); assert.equal(s.crashes.length + s.burbujas.episodios.length + (s.omitidos || 0) >= s.recuento.crashes, true); assert.equal(bytes('añ€𝄞'), 1 + 2 + 3 + 4);
});
