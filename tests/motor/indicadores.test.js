import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crearMundo, avanzarDia } from '../../js/motor/motor.js';
import { IND, IND_N, HIST_TRIM as Q, HIST_DIAS } from '../../js/motor/contratos.js';
import { ventana, ajustarPorSplit, iniciarHistoria, altaEmpresa } from '../../js/motor/mundo.js';
import { calcularIndicadores, ranking, z, carterasRicos } from '../../js/motor/indicadores.js';

const P = { 'mundo.inversores': 100, 'mundo.casillas': 120, 'mundo.empresas': 16, 'mundo.casillasEmpresas': 18 };
const casi = (a, b, que, tol = 1e-6) => assert.ok(a === b || Math.abs(a - b) <= tol * (1 + Math.abs(b)), `${que}: ${a} frente a ${b}`);

test('los indicadores de precio coinciden con el cálculo directo sobre los cierres anotados aparte', () => {
  // sin splits ni cambios en la lista de empresas: los cierres se anotan aparte y nadie los ajusta
  const m = crearMundo({ ...P, 'empresas.splits': false, 'empresas.quiebras': false, 'empresas.opv': false }, 3), cierres = [], volumen = [];
  const previos = Array.from({ length: m.A }, (_, a) => (a < m.M && !m.viva[a] ? [] : [...ventana(m, a, 1300)]));
  for (let d = 0; d < 1400; d++) { cierres.push(m.precio.slice()); avanzarDia(m); volumen.push(m.mercado.volumen.slice()); }
  // los indicadores de m.ind son los del último día simulado: cierres hasta el de la víspera, incluido
  for (const a of [0, 7, 15, m.M, m.M + 1]) {
    const c = [...previos[a], ...cierres.map((x) => x[a])], n = c.length - 1, v = (k) => m.ind[a * IND_N + k];
    assert.deepEqual([...ventana(m, a, 1300)], c.slice(-1300));
    casi(v(IND.R1), c[n] / c[n - 1] - 1, 'R1'); casi(v(IND.R63), c[n] / c[n - 63] - 1, 'R63'); casi(v(IND.R756), c[n] / c[n - 756] - 1, 'R756');
    casi(v(IND.R12_1), c[n - 21] / c[n - 252] - 1, 'R12_1');
    const media = (h) => c.slice(-h).reduce((s, x) => s + x, 0) / h;
    casi(v(IND.MM20), media(20), 'MM20'); casi(v(IND.MM200), media(200), 'MM200');
    casi(v(IND.CAIDA252), 1 - c[n] / Math.max(...c.slice(-252)), 'CAIDA252'); casi(v(IND.CAIDA_MAX), 1 - c[n] / Math.max(...c), 'CAIDA_MAX');
    const r = (h) => c.slice(-h - 1).map((x, q, s) => (q ? Math.log(x / s[q - 1]) : 0)).slice(1);
    const dt = (x) => { const mu = x.reduce((s, y) => s + y, 0) / x.length; return Math.sqrt(x.reduce((s, y) => s + (y - mu) ** 2, 0) / (x.length - 1)); };
    casi(v(IND.VOL21), dt(r(21)), 'VOL21', 1e-5); casi(v(IND.VOL252), dt(r(252)), 'VOL252', 1e-5);
    const vol = volumen.slice(-64, -1).reduce((s, x) => s + x[a], 0) / 63;
    casi(v(IND.VOLUMEN63), vol, 'VOLUMEN63');
    assert.equal(v(IND.DIAS_COTIZA), HIST_DIAS);
  }
  casi(m.ind[m.M * IND_N + IND.BETA], 1, 'la beta del fondo índice es 1');
});

test('desde el día 0 hay de todo, y los de resultados salen de los trimestres', () => {
  const m = crearMundo(P, 5), h = m.hist;
  let peso = 0;
  for (let j = 0; j < 16; j++) {
    const v = (k) => m.ind[j * IND_N + k], t = [...h.bpa.slice(j * Q, (j + 1) * Q)];
    for (const [nombre, k] of Object.entries(IND)) assert.ok(!Number.isNaN(v(k)), `${nombre} de la empresa ${j}`);
    const bpa = t.slice(-4).reduce((s, x) => s + x);
    casi(v(IND.BPA), bpa, 'BPA'); casi(v(IND.PER), m.precio[j] / bpa, 'PER');
    casi(v(IND.BPA10), t.reduce((s, x, q) => s + x / h.ipc[j * Q + q], 0) / 10 * m.macro.ipc, 'BPA10');
    assert.ok(v(IND.ANOS_SIN_RECORTE) >= 0 && v(IND.ANOS_SIN_RECORTE) <= 9);
    peso += v(IND.PESO);
  }
  casi(peso, 1, 'los pesos suman 1');
  const per = m.ind[m.M * IND_N + IND.PER];
  assert.ok(per > 10 && per < 25, `PER del mercado ${per}`);
});

test('ranking ordena de mayor a menor y deja fuera a quien no tiene dato; z es típica y acotada', () => {
  const m = crearMundo(P, 5);
  m.ind[3 * IND_N + IND.PER] = NaN; m.ind[4 * IND_N + IND.PER] = Infinity;
  const r = ranking(m, IND.PER), t = z(m, IND.PER);
  assert.equal(r.length, 15); assert.ok(!r.includes(3)); assert.equal(r[0], 4);
  for (let k = 1; k < r.length; k++) assert.ok(m.ind[r[k - 1] * IND_N + IND.PER] >= m.ind[r[k] * IND_N + IND.PER]);
  assert.equal(t[3], 0); assert.equal(t[4], 0); assert.ok(t.every((x) => Math.abs(x) <= 3));
  assert.equal(ranking(m, IND.PER), r, 'se calcula una sola vez al día');
});

test('un split no cambia ningún indicador salvo los que van por acción', () => {
  const m = crearMundo(P, 5), j = 2, antes = m.ind.slice(j * IND_N, (j + 1) * IND_N);
  m.precio[j] *= 1; m.emitidas[j] *= 3;
  const p = m.precio[j];
  ajustarPorSplit(m, j, 3);
  assert.equal(m.precio[j], Math.round(p / 3));
  calcularIndicadores(m);
  for (const k of ['R21', 'R252', 'VOL252', 'CAIDA252', 'PER', 'PER10', 'DIV', 'G5', 'ROE', 'VOLREL']) casi(m.ind[j * IND_N + IND[k]], antes[IND[k]], k, 2e-3);
  casi(m.ind[j * IND_N + IND.BPA], antes[IND.BPA] / 3, 'BPA', 1e-9);
});

test('una empresa recién salida a bolsa no tiene pasado de precios', () => {
  const m = crearMundo(P, 5), j = altaEmpresa(m, 0, 'Nueva', 'NUE');
  m.precio[j] = 1000; m.emitidas[j] = 100; m.fund.set(m.fund.slice(0, 16), j * 16);
  iniciarHistoria(m, j);
  calcularIndicadores(m);
  assert.ok(Number.isNaN(m.ind[j * IND_N + IND.R1]) && Number.isNaN(m.ind[j * IND_N + IND.MM20]));
  assert.ok(m.ind[j * IND_N + IND.PER10] > 0);
  assert.ok(!ranking(m, IND.R63).includes(j));
});

test('las carteras de los más ricos suman 1 y miran dentro de los fondos', () => {
  const m = crearMundo({ ...P, 'mundo.composicion': { indexado: 1 } }, 5);
  for (let d = 0; d < 400; d++) avanzarDia(m);
  for (const c of [0.01, 0.03, 0.05]) casi(carterasRicos(m, c).reduce((s, x) => s + x), 1, `cabeza ${c}`);
});
