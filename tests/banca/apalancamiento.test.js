// Endeudarse para invertir, abierto a todos (banco.margen = 'todos'), con las cuentas hechas a mano.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crearMundo, avanzarDia, cuadre, clonar, serializar, restaurar, huella, aplicarParametros } from '../../js/motor/motor.js';
import { riesgoTotal, apalancamientoDe, estrategiaDe, patrimonio } from '../../js/motor/mundo.js';
import { cargarYo, contexto } from '../../js/motor/contexto.js';
import { mover, vaciarLibro } from '../../js/motor/libro.js';
import { K, CTA, CONCEPTO, GEN_N, GEN_DEUDA, GEN, MOTIVO, USO, COMUNES_N } from '../../js/motor/contratos.js';
import { pasoCentral } from '../../js/motor/banca/central.js';
import { pasoPagos, pasoRiesgos } from '../../js/motor/banca/banco.js';
import { bipartir } from '../../js/motor/evolucion/nacimientos.js';
import { mutar } from '../../js/motor/evolucion/mutacion.js';
import { arruinar } from '../../js/motor/evolucion/poblacion.js';
import { azarInversor } from '../../js/motor/azar.js';

const LIBRE = { 'banco.topeCreditoBolsa': 0.5, 'banco.topeCreditoCapital': 10 };
const P = { 'mundo.inversores': 100, 'mundo.casillas': 160, 'mundo.empresas': 16, 'mundo.casillasEmpresas': 18, 'mundo.composicion': { indexado: 1 }, 'central.modo': 'fijo',
  'banco.margen': 'todos', 'evolucion.rodaje': 0, 'mundo.llegada': 0, 'banco.gasto': 0, 'banco.sueldo': 0, ...LIBRE };
const banca = (m) => { vaciarLibro(m.libro); m.flujo.fill(0); m.flujoEstr.fill(0); m.sucesos.length = 0; pasoCentral(m); pasoPagos(m); pasoRiesgos(m); };
const ponerSaldo = (m, i, s) => { const d = s - m.saldo[K + i]; if (d > 0) mover(m, CTA.REAL, K + i, d); else mover(m, K + i, CTA.REAL, -d); };
const rasgo = (m, i, g) => { m.genes[i * GEN_N + GEN_DEUDA] = g; };
const todosCon = (m, g) => { for (let i = 0; i < m.N; i++) if (m.vivo[i]) rasgo(m, i, g); };
const vivos = (m) => { const r = []; for (let i = 0; i < m.N; i++) if (m.vivo[i]) r.push(i); return r; };
const caen = (m, x) => { for (let a = 0; a < m.A; a++) m.precio[a] = Math.max(1, Math.round(m.precio[a] * x)); };
const bien = (m) => assert.deepEqual(cuadre(m).errores, []);

test('la regla tiene tres posiciones y los valores de antes siguen valiendo', () => {
  const con = (v) => crearMundo({ ...P, 'banco.margen': v }, 1).p['banco.margen'];
  assert.deepEqual(['true', 1, 'false', '0', false, 'todos'].map(con), [true, true, false, false, false, 'todos']);
  assert.throws(() => con('quizá'), /no es una de sus opciones/);
});

test('hasta que acaba el rodaje, «todos» es lo mismo que la posición de fábrica; y nunca toca los demás genes', () => {
  const q = { 'mundo.inversores': 120, 'mundo.casillas': 200, 'evolucion.rodaje': 1 }, a = crearMundo(q, 5), b = crearMundo({ ...q, 'banco.margen': 'todos' }, 5);
  for (let d = 0; d < 252; d++) { avanzarDia(a); avanzarDia(b); }
  b.p['banco.margen'] = true;
  assert.equal(huella(b), huella(a));
  b.p['banco.margen'] = 'todos'; banca(b);
  let conDeuda = 0;
  for (const i of vivos(b)) {
    for (let k = 0; k < GEN_DEUDA; k++) assert.equal(b.genes[i * GEN_N + k], a.genes[i * GEN_N + k]);
    const g = b.genes[i * GEN_N + GEN_DEUDA];
    assert.ok(g !== 0 && Math.abs(g) <= 1); assert.equal(a.genes[i * GEN_N + GEN_DEUDA], 0);
    if (g > 0) conDeuda++;
  }
  assert.ok(conDeuda > 0.35 * b.vivos && conDeuda < 0.65 * b.vivos, `${conDeuda} de ${b.vivos} quieren deuda`);
  const antes = b.genes.slice();
  b.dia++; banca(b);
  assert.deepEqual(b.genes, antes, 'solo se siembra una vez');
});

test('el rasgo: 1 = nada; con g > 0, el máximo del banco elevado a g; la estrategia apalancada no lo usa', () => {
  const m = crearMundo({ ...P, 'mundo.composicion': { indexado: 1, apalancado: 1 }, 'banco.apalancamiento': 9 }, 1);
  const indexado = vivos(m).find((i) => estrategiaDe(m, m.estr[i]).id === 'indexado'), otro = vivos(m).find((i) => estrategiaDe(m, m.estr[i]).id === 'apalancado');
  for (const [g, veces] of [[-1, 1], [-0.01, 1], [0, 1], [0.5, 3], [1, 9]]) { rasgo(m, indexado, g); assert.ok(Math.abs(apalancamientoDe(m, indexado) - veces) < 1e-6, `${g}`); }
  rasgo(m, otro, 1);
  assert.equal(apalancamientoDe(m, otro), 1);
  rasgo(m, indexado, 1); m.p['banco.margen'] = true;
  assert.equal(apalancamientoDe(m, indexado), 1);
});

test('con 100 € tuyos y 100 € prestados, una caída del 30 % te quita el 60 %', () => {
  const m = crearMundo(P, 1), i = 3, V = riesgoTotal(m, i).expuesto;
  ponerSaldo(m, i, -Math.floor(V / 2));
  const antes = riesgoTotal(m, i).neto;
  assert.ok(Math.abs(riesgoTotal(m, i).veces - 2) < 1e-6);
  caen(m, 0.7);
  assert.ok(Math.abs(riesgoTotal(m, i).neto / antes - 0.4) < 0.001);
  assert.equal(riesgoTotal(m, i).neto, patrimonio(m, i));
});

test('compra a crédito: decide como si lo prestado fuera suyo, el banco le abre lo que quiere, compra y paga el interés', () => {
  const m = crearMundo(P, 2), i = 4;
  todosCon(m, -1); rasgo(m, i, 1);
  const W = patrimonio(m, i);
  banca(m);
  assert.equal(m.lineaMargen[i], Math.floor(W * (apalancamientoDe(m, i) - 1)));
  assert.ok(vivos(m).every((j) => j === i || m.lineaMargen[j] === 0), 'a los demás, nada');
  contexto(m);
  const yo = cargarYo(m, i);
  assert.ok(Math.abs(yo.patrimonio - 2 * W) <= 1); assert.equal(yo.caja, m.saldo[K + i] + yo.patrimonio - W);
  assert.equal(cargarYo(m, 5).patrimonio, patrimonio(m, 5));
  for (let d = 0; d < 300; d++) avanzarDia(m);
  const r = { ...riesgoTotal(m, i) };
  assert.ok(r.deuda > 0 && r.veces > 1.5 && r.veces < 2.6, `${r.veces} veces`);
  assert.ok(vivos(m).every((j) => j === i || m.saldo[K + j] >= 0));
  m.lineaMargen[i] = r.deuda; vaciarLibro(m.libro); m.flujo.fill(0); pasoPagos(m);
  assert.equal(m.flujo[CONCEPTO.INTERES_MARGEN], Math.round(r.deuda * (m.macro.i + 0.025) / 252));
  bien(m);
});

test('con un máximo de 5 veces la garantía mínima es el 12 % y se vende hasta el 18 %; con 2, el 30 % y el 45 %', () => {
  for (const [maximo, minima, vuelta] of [[2, 0.30, 0.45], [5, 0.12, 0.18], [10, 0.06, 0.09]]) {
    const m = crearMundo({ ...P, 'banco.apalancamiento': maximo }, 3), i = 7, V = riesgoTotal(m, i).expuesto;
    todosCon(m, -1); rasgo(m, i, 1);
    const con = (garantia) => { const d = Math.floor((1 - garantia) * V); ponerSaldo(m, i, -d); m.lineaMargen[i] = d; banca(m); m.dia++; };
    con(minima + 0.005);
    assert.equal(m.embargado[i], 0, `${maximo}×: por encima del mínimo no pasa nada`);
    con(minima - 0.005);
    assert.equal(m.embargado[i], 2); assert.ok(m.sucesos.some((s) => s.tipo === 'margen' && s.inversor === m.idInv[i]));
    let venta = 0;
    for (let o = 0; o < m.libro.n; o++) if (m.libro.t[o] === K + i) { assert.equal(m.libro.motivo[o], MOTIVO.MARGEN); venta -= m.libro.cant[o] * m.precio[m.libro.a[o]]; }
    assert.ok(venta > 0);
    con(vuelta - 0.002); assert.equal(m.embargado[i], 2, 'aún no basta');
    con(vuelta + 0.002); assert.equal(m.embargado[i], 0, 'libre');
    bien(m);
  }
});

test('ventas forzosas en cadena: tras una caída, las llamadas siguen días después y la bolsa baja más que sin ellas', () => {
  const { 'mundo.composicion': _, ...todas } = P, m = crearMundo({ ...todas, 'mundo.inversores': 200, 'mundo.casillas': 400, 'banco.apalancamiento': 4 }, 4);
  for (let d = 0; d < 20; d++) avanzarDia(m);
  for (const i of vivos(m)) if (i % 4 === 0) {                   // uno de cada cuatro, entre 2 y 3,6 veces su patrimonio
    const { expuesto } = riesgoTotal(m, i), veces = 2 + (i % 20) / 10;
    rasgo(m, i, 0.8); ponerSaldo(m, i, -Math.floor(expuesto * (1 - 1 / veces))); m.lineaMargen[i] = -m.saldo[K + i];
  }
  const correr = (congelado) => {
    const c = clonar(m), dias = new Set(); let n = 0;
    c.p['contrafactual.congelarCredito'] = congelado;
    caen(c, 0.8); c.mercado.cierre.set(c.precio);
    for (let d = 0; d < 40; d++) { avanzarDia(c); for (const s of c.sucesos) if (s.tipo === 'margen') { n++; dias.add(d); } }
    bien(c);
    return { n, dias, indice: c.mercado.indGlobal };
  };
  const con = correr(false), sin = correr(true);
  assert.ok(con.n > 5 && con.dias.size > 1, `${con.n} llamadas en ${con.dias.size} días`);
  assert.equal(sin.n, 0);
  assert.ok(con.indice < sin.indice, `${con.indice} con ventas forzosas, ${sin.indice} sin ellas`);
});

test('patrimonio negativo: se arruina por margen y el agujero, al céntimo, lo paga el banco', () => {
  const m = crearMundo({ ...P, 'banco.apalancamiento': 10 }, 5), i = 6, V = riesgoTotal(m, i).expuesto, deuda = Math.floor(0.9 * V);
  todosCon(m, -1); rasgo(m, i, 1);
  ponerSaldo(m, i, -deuda); m.lineaMargen[i] = deuda;
  caen(m, 0.8);
  const { neto } = riesgoTotal(m, i), caja = m.saldo[CTA.BANCO], perdidas = m.banca.perdidas, antes = m.vivos;
  assert.ok(neto < 0); assert.equal(riesgoTotal(m, i).veces, Infinity);
  m.patr[i] = neto; m.sucesos.length = 0;
  arruinar(m, i, 'margen');
  assert.equal(m.saldo[CTA.BANCO], caja + neto); assert.equal(m.banca.perdidas, perdidas - neto);
  assert.equal(m.vivos, antes - 1); assert.equal(m.sucesos.at(-1).valor, neto);
  bien(m);
  // y con el motor entero: la causa la encuentra la propia evolución
  const n = crearMundo({ ...P, 'banco.apalancamiento': 10 }, 5);
  todosCon(n, -1); rasgo(n, i, 1); ponerSaldo(n, i, -Math.floor(1.2 * V)); n.lineaMargen[i] = 1.2 * V; n.dia = 1;
  avanzarDia(n);
  assert.equal(n.sucesos.find((s) => s.tipo === 'ruina')?.causa, 'margen');
  bien(n);
});

test('bipartición con deuda: se parten la cartera, la deuda y el crédito; el rasgo se hereda, y mutando sin selección la mitad no quiere deuda', () => {
  const m = crearMundo({ ...P, 'mutacion.estrategia': 0 }, 6), i = 2, V = riesgoTotal(m, i).expuesto, deuda = Math.floor(V / 3) | 1;
  rasgo(m, i, 0.5); ponerSaldo(m, i, -deuda); m.lineaMargen[i] = deuda + 1000;
  const total = patrimonio(m, i), h = bipartir(m, i), g = m.genes[h * GEN_N + GEN_DEUDA];
  assert.equal(patrimonio(m, i) + patrimonio(m, h), total);
  assert.equal(m.saldo[K + i] + m.saldo[K + h], -deuda); assert.ok(Math.abs(m.saldo[K + i] - m.saldo[K + h]) <= 1);
  assert.equal(m.lineaMargen[i] + m.lineaMargen[h], deuda + 1000);
  assert.equal(m.genes[i * GEN_N + GEN_DEUDA], 0.5); assert.ok(g !== 0.5 && Math.abs(g - 0.5) < 1);
  bien(m);
  // cambiar de estrategia vuelve a sembrar los genes propios, no el rasgo
  m.p['mundo.composicion'] = { indexado: 1 }; m.p['mutacion.sigma'] = 0; m.p['mutacion.estrategia'] = 1; m.plantel = ['indexado', 'per']; m.tmp = {};
  assert.ok(mutar(m, h, azarInversor(m, 1, USO.GENES))); assert.equal(m.genes[h * GEN_N + GEN_DEUDA], g);
  assert.ok(m.genes[h * GEN_N + COMUNES_N] > 0);
  m.p['mutacion.sigma'] = 0.1; m.p['mutacion.estrategia'] = 0;
  let quieren = 0; const n = 6000;
  for (let k = 0; k < n; k++) { mutar(m, h, azarInversor(m, 1000 + k, USO.GENES)); if (m.genes[h * GEN_N + GEN_DEUDA] > 0) quieren++; }
  assert.ok(quieren / n > 0.4 && quieren / n < 0.6, `${quieren / n}`);
});

test('se puede encender y apagar en marcha, y guardar; todo cuadra', () => {
  const m = crearMundo({ 'mundo.inversores': 150, 'mundo.casillas': 450, 'evolucion.rodaje': 1, ...LIBRE, 'banco.apalancamiento': 5 }, 8);
  const anos = (n) => { for (let d = 0; d < n * 252; d++) avanzarDia(m); bien(m); };
  anos(2);
  assert.ok(vivos(m).every((i) => m.genes[i * GEN_N + GEN_DEUDA] === 0));
  assert.deepEqual(aplicarParametros(m, { 'banco.margen': 'todos' }).aplicados, ['banco.margen']);
  anos(3);
  const conDeuda = vivos(m).filter((i) => m.saldo[K + i] < 0 && estrategiaDe(m, m.estr[i]).id !== 'apalancado').length;
  assert.ok(conDeuda > 5, `${conDeuda} endeudados`);
  const c = restaurar(serializar(m));
  for (let d = 0; d < 20; d++) { avanzarDia(m); avanzarDia(c); }
  assert.equal(huella(c), huella(m));
  aplicarParametros(m, { 'banco.margen': false });
  anos(2);
  assert.ok(m.genes[vivos(m)[0] * GEN_N + GEN.colchon] > 0);
});
