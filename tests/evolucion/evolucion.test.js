import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cuadre, serializar, restaurar, huella } from '../../js/motor/motor.js';
import { K, CTA, CONCEPTO, GEN_N, GEN, SUCESO, DIAS_ANIO } from '../../js/motor/contratos.js';
import { genesDe, unidadGen } from '../../js/motor/mundo.js';
import { arruinar, pasoEvolucion, vara } from '../../js/motor/evolucion/poblacion.js';
import { bipartir } from '../../js/motor/evolucion/nacimientos.js';
import { mutar, rebotar } from '../../js/motor/evolucion/mutacion.js';
import { genealogia } from '../../js/motor/evolucion/genealogia.js';
import { pasoCartera } from '../../js/motor/evolucion/cartera.js';
import { anadirOrden, vaciarLibro, mover } from '../../js/motor/libro.js';
import { HIST_DIAS, MOTIVO } from '../../js/motor/contratos.js';
import { mundo, mesAlAzar, azarDePrueba, patrimonioTotal } from './ayuda.js';

test('bipartición: no crea ni destruye nada, parte posiciones, dinero y crédito, y solo la hija muta', () => {
  const m = mundo(3), i = 5, { A } = m;
  m.lineaMargen[i] = 1001;
  const total = patrimonioTotal(m), w = m.patr[i], genes = m.genes.slice(i * GEN_N, (i + 1) * GEN_N), pos = m.pos.slice((K + i) * A, (K + i + 1) * A);
  const h = bipartir(m, i);
  assert.ok(h >= 0);
  assert.deepEqual(cuadre(m).errores, []);
  assert.equal(patrimonioTotal(m), total, 'la suma de patrimonios no cambia');
  assert.equal(m.patr[i] + m.patr[h], w);
  for (let a = 0; a < A; a++) {
    const q = pos[a], x = m.pos[(K + i) * A + a], y = m.pos[(K + h) * A + a];
    assert.equal(x + y, q);
    assert.ok(Math.abs(x - y) <= 1, 'por la mitad; los picos, a cara o cruz');
  }
  assert.equal(m.lineaMargen[i] + m.lineaMargen[h], 1001);
  assert.deepEqual(m.genes.slice(i * GEN_N, (i + 1) * GEN_N), genes, 'la madre conserva sus genes');
  assert.notDeepEqual(m.genes.slice(h * GEN_N, (h + 1) * GEN_N), genes, 'la hija muta');
  assert.equal(m.padre[h], m.idInv[i]); assert.equal(m.linaje[h], m.linaje[i]);
  const g = genealogia(m), id = m.idInv[h];
  assert.equal(g.n, id + 1); assert.equal(g.padre[id], m.idInv[i]); assert.equal(g.muere[id], -1);
  assert.equal(m.sucesos.filter((s) => s.tipo === SUCESO.NACIMIENTO && s.inversor === id).length, 1);
});

test('bipartición con deuda: la hija se lleva la mitad de la deuda', () => {
  const m = mundo(4), i = 9;
  m.saldo[K + i] -= 5e9; m.saldo[CTA.REAL] += 5e9;           // le debe al banco (a mano; la suma no cambia)
  const s = m.saldo[K + i], h = bipartir(m, i);
  assert.ok(m.saldo[K + h] < 0 && m.saldo[K + i] < 0);
  assert.equal(m.saldo[K + h] + m.saldo[K + i], s);
  assert.deepEqual(cuadre(m).errores, []);
});

test('ruina: las acciones, al creador pagadas; lo que falta lo pierde el banco; queda en la genealogía', () => {
  const m = mundo(5), i = 11, { A, M } = m;
  m.saldo[K + i] -= 3e10; m.saldo[CTA.REAL] += 3e10;
  m.patr[i] = m.saldo[K + i];
  for (let a = 0; a < A; a++) m.patr[i] += m.pos[(K + i) * A + a] * m.precio[a];
  assert.ok(m.patr[i] < 0);
  const creador = m.pos.slice(CTA.CREADOR * A, CTA.CREADOR * A + M), mias = m.pos.slice((K + i) * A, (K + i) * A + M);
  const perdidas = m.banca.perdidas, falta = -m.patr[i], id = m.idInv[i];
  m.dia = 3;
  pasoEvolucion(m);
  assert.equal(m.vivo[i], 0);
  assert.equal(m.banca.perdidas - perdidas, falta);
  for (let j = 0; j < M; j++) assert.equal(m.pos[CTA.CREADOR * A + j], creador[j] + mias[j]);
  assert.deepEqual(cuadre(m).errores, []);
  const r = m.sucesos.find((s) => s.tipo === SUCESO.RUINA);
  assert.equal(r.inversor, id); assert.equal(r.causa, 'gastos');
  const g = genealogia(m);
  assert.equal(g.muere[id], 3); assert.equal(g.causa[id], 1);
});

test('ruina también con menos de un mes de gasto; y durante el rodaje, nadie', () => {
  const m = mundo(6, { 'evolucion.rodaje': 1 }), i = 2;
  arruinar(m, 0, 'gastos');                                    // se puede llamar a mano
  const w = m.patr[i];
  m.saldo[K + i] -= w - 1000; m.saldo[CTA.REAL] += w - 1000; m.patr[i] = 1000;
  m.dia = 10; pasoEvolucion(m);
  assert.equal(m.vivo[i], 1, 'en rodaje no muere nadie');
  m.dia = DIAS_ANIO + 10; pasoEvolucion(m);
  assert.equal(m.vivo[i], 0);
  assert.deepEqual(cuadre(m).errores, []);
});

test('con rentabilidades al azar, la población queda entre 0,7 y 1,3 N* a 100 años (3 semillas), y todo cuadra', () => {
  const finales = [];
  for (const s of [1, 2, 3]) {
    const m = mundo(s), r = azarDePrueba(s), N = m.p['mundo.inversores'];
    for (let mes = 0; mes < 1200; mes++) mesAlAzar(m, r);
    assert.deepEqual(cuadre(m).errores, []);
    finales.push(m.vivos / N);
    const g = genealogia(m);
    assert.ok(g.n > N + 50, 'ha habido nacimientos');
  }
  for (const x of finales) assert.ok(x >= 0.7 && x <= 1.3, `población final ${finales.map((v) => v.toFixed(2))} N*`);
});

test('L es la media lenta de W̄ = patrimonio total / N*', () => {
  const m = mundo(7), L = m.macro.L;
  m.patr.fill(0);
  for (let k = 0; k < 24; k++) vara(m);
  assert.equal(m.macro.Wmedio, 0);
  assert.ok(Math.abs(m.macro.L / L - (1 - 1 / 24) ** 24) < 1e-9);
});

test('mutación: rebote dentro del rango, y sin selección cada gen acaba uniforme en su escala', () => {
  assert.equal(rebotar(-0.2), 0.2); assert.equal(rebotar(1.3), 0.7); assert.equal(rebotar(0.5), 0.5);
  const m = mundo(8, { 'mutacion.estrategia': 0 }), r = azarDePrueba(8), i = 0, cajas = new Int32Array(10), genes = genesDe(m, m.estr[i]);
  for (let k = 0; k < 200000; k++) {
    mutar(m, i, r);
    if (k % 100 === 0) for (let q = 0; q < genes.length; q++) assert.ok(m.genes[i * GEN_N + q] >= genes[q].min && m.genes[i * GEN_N + q] <= genes[q].max);
    cajas[Math.min(9, Math.floor(10 * unidadGen(genes[GEN.testigo2], m.genes[i * GEN_N + GEN.testigo2])))]++;
  }
  for (const c of cajas) assert.ok(c > 14000 && c < 26000, `testigo2 no queda uniforme: ${cajas}`);
});

test('mutación de estrategia: a otra cualquiera, con los genes comunes y los propios sembrados', () => {
  const m = mundo(9, { 'mutacion.estrategia': 1 }), r = azarDePrueba(9), cuenta = new Int32Array(m.plantel.length);
  for (let k = 0; k < 600; k++) { const antes = m.estr[0]; assert.ok(mutar(m, 0, r)); assert.notEqual(m.estr[0], antes); cuenta[m.estr[0]]++; }
  for (const c of cuenta) assert.ok(c > 120, `${cuenta}`);
});

test('ejecuciones de control: liga de monos y etiqueta gemela', () => {
  const liga = mundo(10, { 'evolucion.control': 'ligaMonos' });
  assert.deepEqual(liga.plantel, ['mono#1', 'mono#2', 'mono#3']);
  assert.deepEqual(liga.evol.siembra, [80, 80, 80]);
  const gem = mundo(10, { 'evolucion.control': 'gemela', 'evolucion.gemela': 'momentum' });
  assert.deepEqual(gem.plantel, ['mono', 'momentum', 'indexado', 'momentum#gemela']);
  assert.deepEqual(gem.evol.siembra, [80, 40, 80, 40]);
  for (const m of [liga, gem]) {
    const n = new Int32Array(m.plantel.length);
    for (let i = 0; i < m.N; i++) if (m.vivo[i]) n[m.estr[i]]++;
    assert.deepEqual(Array.from(n), m.evol.siembra);
    assert.deepEqual(cuadre(m).errores, []);
  }
});

test('la genealogía y los contadores se guardan y se restauran', () => {
  const m = mundo(11), r = azarDePrueba(11);
  for (let mes = 0; mes < 120; mes++) mesAlAzar(m, r);
  const otra = restaurar(serializar(m));
  assert.equal(huella(otra), huella(m));
  assert.deepEqual(genealogia(otra), genealogia(m));
});

test('rentabilidad de la cartera: con las posiciones de antes de la subasta (lo comprado hoy no gana lo de hoy) y con dividendos', () => {
  const m = mundo(12), { A, hist } = m, a = 1, i = 3, j = 4;
  vaciarLibro(m.libro);
  const antes = hist.cierre[a * 2 * HIST_DIAS + hist.k];
  m.precio[a] = Math.round(antes * 1.1);
  m.econ.divHoy[a] = 7 * m.emitidas[a];                        // 7 céntimos por acción
  const o = anadirOrden(m, K + j, a, 100, m.precio[a], 0.01, MOTIVO.SENAL);
  m.libro.ejec[o] = 100; m.pos[(K + j) * A + a] += 100;        // j ha comprado 100 hoy
  for (const x of [i, j]) m.evol.wAyer[x] = 1e8;
  const tenia = m.pos[(K + i) * A + a], dp = m.precio[a] - antes + 7;
  for (let b = 0; b < A; b++) if (b !== a) { hist.cierre[b * 2 * HIST_DIAS + hist.k] = m.precio[b]; if (b < m.M) m.econ.divHoy[b] = 0; }
  pasoCartera(m);
  assert.ok(Math.abs(m.evol.rTrim[i] - tenia * dp / 1e8) < 1e-6);
  assert.ok(Math.abs(m.evol.rTrim[j] - tenia * dp / 1e8) < 1e-6, 'las 100 de hoy no cuentan');
  assert.equal(m.evol.wAyer[i], m.patr[i]);
});

test('con la moda apagada no se mide la cartera', () => {
  const m = mundo(13, { 'moda.F': 0 });
  m.evol.wAyer.fill(1e8);
  pasoCartera(m);
  assert.ok(m.evol.rTrim.every((x) => x === 0) && m.evol.wAyer[0] === 1e8);
});

test('ruina con el creador sin caja: paga las que puede y las demás se las queda la economía real, que las irá vendiendo', () => {
  const m = mundo(1), i = 0, A = m.A, suyas = m.pos.slice((K + i) * A, (K + i) * A + m.M);
  const deja = 3 * m.precio[0];
  mover(m, CTA.CREADOR, CTA.REAL, m.saldo[CTA.CREADOR] - deja, CONCEPTO.OTROS);
  const antes = Array.from({ length: m.M }, (_, a) => [m.pos[CTA.CREADOR * A + a], m.pos[CTA.REAL * A + a]]);
  arruinar(m, i, 'gastos');
  assert.ok(m.saldo[CTA.CREADOR] >= 0, 'nunca se queda en rojo por una ruina');
  let real = 0;
  for (let a = 0; a < m.M; a++) {
    const alCreador = m.pos[CTA.CREADOR * A + a] - antes[a][0], aReal = m.pos[CTA.REAL * A + a] - antes[a][1];
    assert.equal(alCreador + aReal, suyas[a]); assert.ok(alCreador >= 0 && aReal >= 0); real += aReal;
  }
  assert.ok(real > 0); assert.deepEqual(cuadre(m).errores, []);
});

test('un gen de sí o no también muta: cambia en unas 5 de cada 100 hijas, y sin mutación, nunca', () => {
  for (const [sigma, min, max] of [[0.1, 0.038, 0.062], [0.05, 0.016, 0.034], [0.5, 0.22, 0.28], [0, 0, 0]]) {
    const m = mundo(1, { 'mundo.composicion': { permabear: 1 }, 'mutacion.sigma': sigma, 'mutacion.estrategia': 0 }), r = azarDePrueba(3);
    const k = genesDe(m, 0).findIndex((g) => g.clave === 'panico');
    let cambios = 0;
    for (let n = 0; n < 4000; n++) { const antes = m.genes[k]; mutar(m, 0, r); assert.ok(m.genes[k] === 0 || m.genes[k] === 1); if (m.genes[k] !== antes) cambios++; }
    assert.ok(cambios / 4000 >= min && cambios / 4000 <= max, `${cambios} de 4000`);
  }
});

test('al partirse, la madre se queda con medios encargos', () => {
  const m = mundo(1), c = m.mercado.curso, i = 4;
  c.n = 2; for (const e of [0, 1]) { c.i[e] = i; c.id[e] = m.idInv[i]; } c.resto[0] = -Infinity; c.resto[1] = 1000;
  bipartir(m, i);
  assert.deepEqual([c.resto[0], c.resto[1]], [-Infinity, 500]);
});
