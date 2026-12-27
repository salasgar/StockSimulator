// Un caso resuelto a mano por cada estrategia de la 14 a la 25 y de la segunda tanda: se ponen los datos públicos y se mira qué pide.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crearMundo, ESTRATEGIAS } from '../../js/motor/motor.js';
import { prepararEstrategias, cargarYo, crearSalida, limpiarSalida, usarEstrategia } from '../../js/motor/contexto.js';
import { IND, IND_N, HIST_DIAS as H, MOTIVO } from '../../js/motor/contratos.js';

/** Mundo de 8 empresas sin datos: cada prueba pone los suyos. El inversor llega sin acciones ni memoria. */
function caso(id, genes = [], n = 2) {
  const m = crearMundo({ 'mundo.inversores': 10, 'mundo.casillas': 10, 'mundo.empresas': 8, 'mundo.casillasEmpresas': 8, 'mundo.composicion': { [id]: 1 } }, 5);
  const e = ESTRATEGIAS.find((x) => x.id === id), ctx = prepararEstrategias(m), yo = cargarYo(m, 0);
  yo.acciones.fill(0); yo.peso.fill(0); yo.maxCompra.fill(0); yo.mem.fill(0); yo.gc.n = n;
  genes.forEach((v, k) => { yo.g[k] = v; });
  const s = crearSalida(m.A);
  const poner = (k, valores, resto = NaN) => { for (let a = 0; a < m.A; a++) m.ind[a * IND_N + k] = valores[a] ?? resto; m.tmp.rankings = null; m.tmp.zetas = null; };
  /** precio(q): cierre de hace q sesiones (0 = ayer). */
  const historia = (j, precio) => {
    for (let q = 0; q < H; q++) { const c = j * 2 * H + m.hist.k + H - q; m.hist.cierre[c] = precio(q); m.hist.cierre[c - H] = precio(q); }
    m.precio[j] = precio(0);
  };
  const preparar = () => { usarEstrategia(m, 0); e.prepararDia?.(ctx); };
  const decidir = () => { preparar(); e.decidir(ctx, yo, limpiarSalida(s)); return s; };
  return { m, ctx, yo, e, poner, historia, decidir };
}
const de = (s) => Object.fromEntries([...s.peso].map((w, a) => [a, w]).filter(([, w]) => w > 0));
const cerca = (x, y, margen = 1e-9) => assert.ok(Math.abs(x - y) <= margen, `${x} no es ${y}`);

test('calidad: rentable, poco endeudada y no demasiado cara', () => {
  const c = caso('calidad', [50]);
  c.poner(IND.ROE, [0.4, 0.2, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1]);
  c.poner(IND.DEUDA, [0.5, 0.5, 0, 0.5, 0.5, 0.5, 0.5, 0.5]);
  c.poner(IND.VARBPA, [0.2, 0.2, 0.2, 0.2, 0.2, 0.2, 0.2, 0.2]);
  c.poner(IND.PER, [200, 20, 20, 20, 20, 20, 20, 20]);      // la 0 es la mejor, pero está carísima
  assert.deepEqual(de(c.decidir()), { 1: 0.5, 2: 0.5 });
});

test('equiponderada: todo en el fondo de partes iguales', () => {
  const c = caso('equiponderada');
  assert.deepEqual(de(c.decidir()), { [c.ctx.FONDO_EQUI]: 1 });
});

test('baja volatilidad: las dos más tranquilas, la que se mueve la mitad con el doble de dinero', () => {
  const c = caso('baja-volatilidad', [100]);
  const amplitud = [0.05, 0.01, 0.05, 0.02, 0.05, 0.05, 0.05, 0.05];
  amplitud.forEach((a, j) => c.historia(j, (q) => (q % 2 ? 100000 : Math.round(100000 * (1 + a)))));
  const w = de(c.decidir());
  assert.deepEqual(Object.keys(w), ['1', '3']);
  cerca(w[1], 2 / 3, 0.01); cerca(w[3], 1 / 3, 0.01);
});

test('multifactor: si solo le importa el precio, compra la de menor PER', () => {
  const c = caso('multifactor', [1, 0, 0, 0, 0], 1);
  c.poner(IND.PER, [20, 20, 20, 5, 20, 20, 20, 20]);
  assert.deepEqual(de(c.decidir()), { 3: 1 });
  c.yo.g[0] = 0; c.yo.g[2] = 0.3;                              // ahora solo la rentabilidad
  c.poner(IND.ROE, [0.1, 0.1, 0.3, 0.1, 0.1, 0.1, 0.1, 0.1]);
  assert.deepEqual(de(c.decidir()), { 2: 1 });
});

test('contraria: la más castigada que gana dinero, y la aguanta lo que se propuso', () => {
  const c = caso('contraria', [504, 200], 1);
  const cayo = (antes) => (q) => (q < 300 ? 1000 : antes);
  for (let j = 0; j < 8; j++) c.historia(j, cayo(1000));
  c.historia(2, cayo(2000)); c.historia(4, cayo(5000));
  c.poner(IND.BPA10, [1, 1, 1, 1, -1, 1, 1, 1]);              // la 4 ha caído más, pero pierde dinero
  assert.deepEqual(de(c.decidir()), { 2: 1 });
  c.yo.acciones[2] = 10;
  c.historia(5, cayo(9000));                                   // aparece otra más castigada
  c.ctx.dia += 100;
  assert.deepEqual(de(c.decidir()), { 2: 1 });
  c.ctx.dia += 100;                                            // ya han pasado las 200 sesiones
  assert.deepEqual(de(c.decidir()), { 5: 1 });
});

test('stop-loss: compra el máximo nuevo, vende lo heredado y corta en la caída', () => {
  const c = caso('stop-loss', [20, 0.05], 2);
  for (let j = 0; j < 8; j++) c.historia(j, () => 1000);
  c.historia(1, (q) => (q ? 1000 : 1100));
  c.yo.acciones[3] = 10;                                       // no la compró por su regla
  let s = c.decidir();
  assert.deepEqual(de(s), { 1: 0.5 });
  assert.equal(s.peso[3], 0);
  c.yo.acciones[3] = 0; c.yo.acciones[1] = 10; c.yo.maxCompra[1] = 1100;
  assert.equal(c.e.vigilar(c.ctx, c.yo), false);
  assert.ok(Number.isNaN(c.decidir().peso[1]), 'lo que va bien no se toca');
  c.yo.maxCompra[1] = 1200;                                    // 1100 está más de un 5 % por debajo de 1200
  assert.equal(c.e.vigilar(c.ctx, c.yo), true);
  s = c.decidir();
  assert.equal(s.peso[1], 0); assert.equal(s.motivo[1], MOTIVO.STOP);
  c.yo.acciones[1] = 0; c.ctx.dia += 20;
  assert.equal(c.decidir().peso[1], 0, 'no la mira en 21 sesiones');
  c.ctx.dia += 1;
  assert.equal(c.decidir().peso[1], 0.5);
});

test('apalancado: pide L veces el índice y dice cuánto puede desviarse', () => {
  const c = caso('apalancado', [2, 0.2]);
  c.yo.acciones[0] = 5;
  assert.deepEqual(de(c.decidir()), { [c.ctx.FONDO_INDICE]: 2 });
  assert.equal(ESTRATEGIAS.find((e) => e.id === 'apalancado').tolerancia(c.yo), 0.2);     // la aplica la ejecución
  c.yo.acciones[0] = 0; c.yo.peso[c.ctx.FONDO_INDICE] = 2.3;
  assert.equal(c.decidir().peso[c.ctx.FONDO_INDICE], 2);
});

test('permabear entra en el hundimiento; el del pánico se sale', () => {
  const c = caso('permabear', [0.1, 0.3, 0, 100]), f = c.ctx.FONDO_INDICE;
  const con = (caida) => { c.m.ind[f * IND_N + IND.CAIDA_MAX] = caida; return c.decidir().peso[f]; };
  cerca(con(0.1), 0.1, 1e-6); assert.equal(con(0.4), 1); assert.equal(con(0.2), 1); cerca(con(0.1), 0.1, 1e-6);
  c.yo.g[2] = 1; c.yo.mem.fill(0);
  assert.equal(con(0.1), 1); cerca(con(0.4), 0.1, 1e-6);
  c.ctx.dia += 99; cerca(con(0.4), 0.1, 1e-6);
  c.ctx.dia += 1; assert.equal(con(0.4), 1);
});

test('banco central: dentro si baja o está barato, a la defensiva tras una subida reciente', () => {
  const c = caso('banco-central', [0.01, 0.25, 6]), f = c.ctx.FONDO_INDICE, x = c.ctx.macro;
  const con = (ultimoMov, hace, i) => { Object.assign(x, { ultimoMov, diaUltimoMov: c.ctx.dia - hace, i, pi: 0.02 }); return c.decidir().peso[f]; };
  assert.equal(con(-0.0025, 10, 0.05), 1);
  assert.equal(con(0.0025, 10, 0.05), 0.25);
  assert.equal(con(0.0025, 200, 0.05), 1, 'la subida ya se ha olvidado (más de 6 meses)');
  assert.equal(con(0.0025, 10, 0.025), 1, 'el dinero está barato');
});

test('rotación sectorial: las empresas del sector que más sube, según su tamaño', () => {
  const c = caso('rotacion-sectorial', [1, 100, 1]);
  c.m.sector.set([0, 0, 1, 1, 2, 2, 3, 3]);
  for (let j = 0; j < 8; j++) c.historia(j, (q) => (q < 50 && (j === 2 || j === 3) ? 1200 : 1000));
  c.poner(IND.CAP, [100, 100, 300, 100, 100, 100, 100, 100]);
  c.poner(IND.BPA, [50, 50, 60, 60, 50, 50, 50, 50]);
  assert.deepEqual(de(c.decidir()), { 2: 0.75, 3: 0.25 });
});

test('imitador: las dos mayores posiciones de los ricos, en la misma proporción', () => {
  const c = caso('imitador', [0.05]), acum = new Float64Array(c.m.A);
  acum.set([30, 50, 20]);
  Object.assign(c.m.ricos, { acum, filas: 1 });
  const w = de(c.decidir());
  assert.deepEqual(Object.keys(w), ['0', '1']);
  cerca(w[0], 0.375); cerca(w[1], 0.625);
});

test('aprendiz: da más peso a la pista que ha acertado', () => {
  const c = caso('aprendiz', [3], 1);
  for (let j = 0; j < 8; j++) c.historia(j, (q) => Math.round(100000 * Math.exp(-q * j * 0.0003)));
  c.yo.gc.periodo = 21;
  c.decidir();
  for (let k = 0; k < 16; k++) cerca(c.yo.mem[k], 1 / 16);
  c.ctx.dia += 5; c.decidir();
  cerca(c.yo.mem[1], 1 / 16);                                  // antes de su plazo no aprende
  c.ctx.dia += 16;
  const s = c.decidir(), mem = c.yo.mem;
  assert.ok(mem[1] > 5 * mem[9], 'lo que ha subido ha seguido subiendo');
  assert.ok(mem[2] < mem[10], 'comprar lo caído ha fallado');
  cerca(mem.slice(0, 16).reduce((a, b) => a + b, 0), 1, 1e-6);
  assert.deepEqual(de(s), { 7: 1 });
});

test('graham: solo gangas, y si no hay, efectivo', () => {
  const c = caso('graham', [], 3);
  c.poner(IND.PER, [10, 14, 16, 10, Infinity, 20, 20, 20]);
  c.poner(IND.PVC, [1, 1.4, 1, 2, 1, 1, 1, 1]);
  assert.deepEqual(de(c.decidir()), { 0: 0.5, 1: 0.5 });
  c.poner(IND.PER, [], 30);
  assert.deepEqual(de(c.decidir()), {});
});

test('CAPE: cuanto más cara la bolsa, menos dentro', () => {
  const c = caso('cape', [10, 2]), f = c.ctx.FONDO_INDICE;
  const con = (per) => { c.m.ind[f * IND_N + IND.PER10] = per; return c.decidir().peso[f]; };
  assert.equal(con(9), 1); assert.equal(con(15), 0.5); assert.equal(con(25), 0); assert.equal(con(Infinity), 0);
  assert.ok(Number.isNaN(con(NaN)));
});

test('fórmula mágica: la mejor suma de puestos en precio y rentabilidad', () => {
  const c = caso('formula-magica', [], 1);
  c.poner(IND.PER, [5, 8, 30, 40, 50, 60, 70, 80]);
  c.poner(IND.ROE, [0.02, 0.30, 0.40, 0.1, 0.1, 0.1, 0.1, 0.1]);
  assert.deepEqual(de(c.decidir()), { 1: 1 });                 // puestos: la 0 suma 7, la 1 suma 2, la 2 suma 2 → gana la 1 por número
});

test('la segunda tanda no se siembra si no se pide', () => {
  for (const id of ['graham', 'cape', 'formula-magica']) assert.equal(ESTRATEGIAS.find((e) => e.id === id).porDefecto, false, id);
});
