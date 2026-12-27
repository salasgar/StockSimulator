import { test } from 'node:test';
import assert from 'node:assert/strict';
import { avanzarDia, huella, serializar, restaurar, clonar, cuadre } from '../../js/motor/motor.js';
import { K, MOTIVO_N, CTA, IND, IND_N, GEN_N } from '../../js/motor/contratos.js';
import { patrimonio, ajustarPorSplit, bajaEmpresa, altaEmpresa, iniciarHistoria } from '../../js/motor/mundo.js';
import { mover } from '../../js/motor/libro.js';
import { crearRegistro, restaurarRegistro, RESUMEN } from '../../js/motor/registro/registro.js';
import { crearTabla, anotarFila, columna, sumaColumnas, compactar, expandir } from '../../js/motor/registro/tabla.js';
import { entradaAnalisis } from '../../js/motor/registro/entrada.js';
import { hacerVelas, periodoPara } from '../../js/motor/registro/velas.js';
import { ultimasOperaciones, patrimonioDe, seguir } from '../../js/motor/registro/inversores.js';
import { mundo, correr, partir, arruinar } from './ayuda.js';

const splitsDe = (reg, id) => { const { n, col } = reg.d.empresas.splits; return Array.from(col.factor.slice(0, n)).filter((_, k) => col.id[k] === id); };
const cerca = (a, b, rel = 1e-6, msg = '') => assert.ok(Math.abs(a - b) <= rel * Math.max(1, Math.abs(a), Math.abs(b)), `${msg} ${a} ≠ ${b}`);

test('observar no altera: misma huella sin registro, con el completo y con el resumen', () => {
  const h = huella(correr(mundo(3), 300));
  for (const modo of ['completo', 'resumen']) { const m = mundo(3), reg = crearRegistro(m, { modo }); assert.equal(huella(correr(m, 300, reg)), h, modo); assert.equal(reg.dias, 300); }
  assert.deepEqual(crearRegistro(mundo(3), { modo: 'resumen' }).canales(), RESUMEN);      // sin derivados, sin su canal
});

test('las series son lo que había cada día', () => {
  const m = mundo(2), reg = crearRegistro(m), g = [], p3 = [], w = [], per = [];
  correr(m, 130, { dia(x) {
    reg.dia(x); g.push(x.mercado.indGlobal); p3.push(x.precio[3] / 100);
    let s = 0; for (let i = 0; i < x.N; i++) if (x.vivo[i]) s += patrimonio(x, i);
    w.push(s / 100); per.push(x.precio[3] / x.ind[3 * IND_N + IND.BPA]);
  } });
  assert.deepEqual(Array.from(reg.serie('indices', 'global')), g.map(Math.fround));
  assert.deepEqual(Array.from(reg.serie('empresas', 'cierre:3')), p3.map(Math.fround));
  assert.deepEqual(Array.from(reg.serie('empresas', 'per:3')), per.map(Math.fround));
  assert.deepEqual(Array.from(reg.serie('indices', 'global', 10, 12)), g.slice(10, 13).map(Math.fround));
  assert.deepEqual(Array.from(reg.x('fundamentales')), [20, 41, 62, 83, 104, 125]);
  const suma = reg.suma('estrategias', reg.plantel.map((e) => `patrimonio:${e}`));
  for (let d = 0; d < 130; d++) cerca(suma[d], w[d], 1e-6, `patrimonio, día ${d}`);
  assert.throws(() => reg.serie('indices', 'nada'), /no tiene «nada»/);
  assert.throws(() => reg.serie('empresas', 'cierre:999'), /no existe la empresa/);
});

test('compras y ventas por grupo y motivo: lo que no casa entre ellos es del creador', () => {
  const m = mundo(4, { 'mundo.composicion': { mono: 1 } }), reg = crearRegistro(m), creador = [];     // sin nadie en los fondos, que no pasan por el creador
  const inventario = () => m.pos.slice(CTA.CREADOR * m.A, CTA.CREADOR * m.A + m.M);
  let antes = inventario();
  correr(m, 60, { dia(x) {
    reg.dia(x);
    const hoy = inventario();
    creador.push(hoy.reduce((s, q, j) => s + (q - antes[j]) * x.precio[j], 0) / 100);
    antes = hoy;
  } });
  assert.equal(reg.descripcion('flujos').length, 2 * (1 + 4) * MOTIVO_N);
  const [c, v] = ['compras', 'ventas'].map((l) => reg.suma('flujos', reg.descripcion('flujos').filter((q) => q.clave.startsWith(l)).map((q) => q.clave)));
  assert.ok(c.some((x) => x > 0) && v.some((x) => x > 0));
  for (let d = 0; d < 60; d++) assert.ok(Math.abs(c[d] + creador[d] - v[d]) <= 1e-5 * (c[d] + v[d] + 1), `día ${d}: ${c[d]} + ${creador[d]} ≠ ${v[d]}`);
});

test('una bipartición, una mutación de estrategia y una ruina no cambian la rentabilidad del día', () => {
  const a = mundo(5), b = mundo(5), ra = crearRegistro(a), rb = crearRegistro(b);
  correr(a, 40, ra); correr(b, 40, rb);
  correr(a, 1, ra);
  let w = 0, wRuina = 0, m0 = 0, m1 = 0;
  correr(b, 1, rb, (m) => {
    [m0, m1] = [0, 1].map((e) => m.estr.findIndex((x, i) => m.vivo[i] && x === e));
    const h = partir(m, m0, 1); w = patrimonio(m, h);
    partir(m, m.estr.findIndex((x, i) => m.vivo[i] && x === 2), 2);
    wRuina = patrimonio(m, m1); arruinar(m, m1);
    assert.deepEqual(cuadre(m).errores, []);
  });
  for (const e of ['mono', 'momentum', 'indexado']) for (const c of ['rentNeta', 'rentBruta']) {
    assert.ok(Math.abs(rb.serie('estrategias', `${c}:${e}`)[40] - ra.serie('estrategias', `${c}:${e}`)[40]) < 1e-9, `${c}:${e}`);
  }
  const v = (c) => rb.serie('estrategias', c)[40];
  cerca(v('mutaSale:mono'), w / 100); cerca(v('mutaEntra:momentum'), w / 100);
  assert.equal(v('nacimientos:momentum'), 1); assert.equal(v('nacimientos:indexado'), 1); assert.equal(v('muertes:momentum'), 1);
  assert.equal(v('mutaEntra:indexado'), 0);
  cerca(v('flujo:momentum') - ra.serie('estrategias', 'flujo:momentum')[40], -wRuina / 100, 1e-5);
  const c = rb.d.inversores.vidas.col, id = 61;
  assert.equal(c.padre[60], ra.d.inversores.vidas.col.padre[60] || b.idInv[m0]); assert.equal(c.muere.filter((x, k) => k < 60 && x === 40).length, 1);
  assert.ok(id < rb.d.inversores.vidas.n);
});

test('sin operar ni gastar, la rentabilidad es la de la cartera más los dividendos', () => {
  const m = mundo(6, { 'banco.gasto': 0, 'banco.sueldo': 0 });
  m.proxima.fill(1e9);
  for (let i = 0; i < m.N; i++) if (m.vivo[i]) { mover(m, K + i, CTA.REAL, m.saldo[K + i]); m.patr[i] = patrimonio(m, i); }
  const reg = crearRegistro(m), pos = m.pos.slice(), suyos = (i) => m.vivo[i] && m.estr[i] === 0;
  const W = () => { let s = 0; for (let i = 0; i < m.N; i++) if (suyos(i)) for (let a = 0; a < m.A; a++) s += pos[(K + i) * m.A + a] * m.precio[a]; return s; };
  for (let d = 0; d < 5; d++) {
    const w0 = W(), caja = () => { let s = 0; for (let i = 0; i < m.N; i++) if (suyos(i)) s += m.saldo[K + i]; return s; }, c0 = caja();
    let div = 0;
    avanzarDia(m, reg);
    for (let j = 0; j < m.M; j++) for (let i = 0; i < m.N; i++) if (suyos(i)) div += pos[(K + i) * m.A + j] * m.econ.divHoy[j] / (m.emitidas[j] || 1);
    const r = (W() - w0 + div) / (w0 + c0);
    assert.ok(Math.abs(reg.serie('estrategias', 'rentNeta:mono')[d] - r) < 2e-6, `día ${d}: ${reg.serie('estrategias', 'rentNeta:mono')[d]} ${r}`);
  }
  for (let i = 0; i < m.N; i++) if (suyos(i)) for (let a = 0; a < m.A; a++) assert.equal(m.pos[(K + i) * m.A + a], pos[(K + i) * m.A + a]);
});

test('un split no se nota en los precios ajustados ni en el volumen', () => {
  const m = mundo(7), reg = crearRegistro(m);
  correr(m, 50, reg);
  for (const [j, f] of [[2, 2], [5, 0.1]]) {
    if (f < 1) for (let t = 0; t < K + m.N; t++) { const k = t * m.A + j, resto = m.pos[k] % 10; m.pos[k] -= resto; m.emitidas[j] -= resto; }
    for (let t = 0; t < K + m.N; t++) m.pos[t * m.A + j] = Math.round(m.pos[t * m.A + j] * f);
    m.emitidas[j] = Math.round(m.emitidas[j] * f);
    ajustarPorSplit(m, j, f);
  }
  correr(m, 50, reg);
  assert.deepEqual([2, 5].map((id) => splitsDe(reg, id)), [[2], [0.1]]);
  const crudo = reg.serie('empresas', 'cierre:2'), { y } = reg.cierres(2), z = reg.cierres(5).y;
  cerca(y[49], crudo[49] / 2); assert.equal(y[50], crudo[50]);
  for (let d = 1; d < 100; d++) for (const s of [y, z]) assert.ok(Math.abs(s[d] / s[d - 1] - 1) < 0.1, `salto el día ${d}`);
  assert.equal(reg.serie('empresas', 'cierre:3').length, 100);
});

test('ajuste por dividendos: la rentabilidad ajustada incluye el dividendo del día', () => {
  const m = mundo(8), reg = crearRegistro(m);
  correr(m, 130, reg);
  const D = reg.d.empresas.dividendos;
  assert.ok(D.n > 0);
  const k = Array.from({ length: D.n }, (_, q) => q).find((q) => D.col.dia[q] > 0), d = D.col.dia[k], id = D.col.id[k], p = reg.cierres(id).y, t = reg.cierres(id, 0, Infinity, 'dividendos').y;
  cerca(t[d] / t[d - 1], (p[d] + D.col.porAccion[k]) / p[d - 1], 1e-5);
  assert.equal(t[129], p[129]);
});

test('una casilla de empresa que cambia de dueña: cada una tiene su serie', () => {
  const m = mundo(9), reg = crearRegistro(m), j = 4, vieja = m.idEmp[j];
  correr(m, 30, reg);
  const s = m.saldo[K + m.N + j];
  if (s > 0) mover(m, K + m.N + j, CTA.REAL, s);
  const datos = [m.precio[j], m.emitidas[j], m.fund.slice(j * 16, j * 16 + 16)];
  const duenos = Array.from({ length: K + m.N }, (_, t) => m.pos[t * m.A + j]);
  bajaEmpresa(m, j);
  correr(m, 10, reg);
  const n = altaEmpresa(m, 1, 'Nueva', 'NUEV');
  assert.equal(n, j);
  [m.precio[j], m.emitidas[j]] = datos; m.fund.set(datos[2], j * 16);
  duenos.forEach((q, t) => { m.pos[t * m.A + j] = q; });
  iniciarHistoria(m, j);
  correr(m, 10, reg);
  const a = reg.serie('empresas', `cierre:${vieja}`), b = reg.serie('empresas', `cierre:${m.idEmp[j]}`);
  assert.ok(a.slice(0, 30).every((x) => x > 0) && a.slice(30).every(Number.isNaN));
  assert.ok(b.slice(0, 40).every(Number.isNaN) && b.slice(40).every((x) => x > 0));
  assert.equal(reg.empresa(vieja).muere, 30); assert.equal(reg.empresa(m.idEmp[j]).nace, 40);
  assert.deepEqual([...splitsDe(reg, vieja), ...splitsDe(reg, m.idEmp[j])], []);
});

test('guardar y cargar a mitad: las mismas series que sin parar', () => {
  const evol = (m) => { if (m.dia === 90) partir(m, 0, 1); if (m.dia === 150) arruinar(m, 1); };
  const a = mundo(10), ra = crearRegistro(a);
  correr(a, 200, ra, evol);
  const b = mundo(10), rb = crearRegistro(b);
  correr(b, 110, rb, evol);
  const c = restaurar(serializar(b)), rc = restaurarRegistro(c, restaurar(serializar({ r: rb.guardar() })).r);
  correr(c, 90, rc, evol);
  assert.equal(huella(c), huella(a));
  for (const id of ra.canales()) {
    assert.deepEqual(rc.x(id), ra.x(id));
    const T = ra.d.canales[id].tabla, U = rc.d.canales[id].tabla;
    for (let k = 0; k < T.cols; k++) assert.deepEqual(columna(U, k), columna(T, k), `${id}, columna ${k}`);
  }
  assert.deepEqual(rc.d.sucesos, ra.d.sucesos);
  const vidas = (r) => Object.values(r.d.inversores.vidas.col).map((x) => Array.from(x.slice(0, r.d.inversores.vidas.n)));
  assert.deepEqual(vidas(rc), vidas(ra));
});

test('un registro creado a mitad empieza en su día y los meses caen donde deben', () => {
  const m = correr(mundo(11), 50), reg = crearRegistro(m), g = [];
  correr(m, 60, { dia(x) { reg.dia(x); g.push(x.mercado.indGlobal); } });
  assert.equal(reg.x('indices')[0], 50); assert.deepEqual(Array.from(reg.x('genes')), [62, 83, 104]);
  assert.deepEqual(Array.from(reg.serie('indices', 'global', 0, 52)), g.slice(0, 3).map(Math.fround));
  assert.equal(reg.serie('genes', 'media:mono:n').length, 3);
});

test('genes: media y percentiles, y se rehacen cuando nace alguien', () => {
  const m = mundo(12), reg = crearRegistro(m);
  correr(m, 63, reg, (x) => { if (x.dia === 50) x.genes[partir(x, 0, 0) * GEN_N + 3] = 30; });
  const v = []; for (let i = 0; i < m.N; i++) if (m.vivo[i] && m.estr[i] === 0) v.push(m.genes[i * GEN_N + 3]);
  v.sort((a, b) => a - b);
  cerca(reg.serie('genes', 'media:mono:n')[2], v.reduce((a, b) => a + b) / v.length);
  const p = 0.9 * (v.length - 1), k = Math.floor(p);
  cerca(reg.serie('genes', 'p90:mono:n')[2], v[k] + (p - k) * (v[Math.min(k + 1, v.length - 1)] - v[k]));
  assert.notEqual(reg.serie('genes', 'media:mono:n')[2], reg.serie('genes', 'media:mono:n')[1]);
});

test('accionariado: las partes suman 1', () => {
  const m = mundo(13), reg = crearRegistro(m);
  correr(m, 21, reg);
  for (const id of [0, 7, 'indice']) cerca(['real', 'banco', 'central', 'creador', 'fondo-indice', 'fondo-equi', ...reg.plantel].reduce((s, g) => s + reg.serie('accionariado', `parte:${g}:${id}`)[0], 0), 1);
});

test('operaciones y patrimonio de cada inversor; los seguidos, a diario', () => {
  const m = mundo(14), reg = crearRegistro(m), v = reg.d.inversores, todas = [];
  const mira = { dia(x) { reg.dia(x); const l = x.libro; for (let o = 0; o < l.n; o++) if (l.t[o] === K + 5 && l.ejec[o]) todas.push([x.dia, l.ejec[o]]); } };
  correr(m, 100, mira);
  assert.deepEqual(ultimasOperaciones(v, 5).map((o) => [o.dia, o.cantidad]).sort(), todas.slice(-32).sort());
  seguir(m, v, 5, true);
  assert.throws(() => seguir(m, v, 999, true), /no está en el mercado/);
  correr(m, 20, mira);
  const p = patrimonioDe(v, 5);
  assert.deepEqual(Array.from(p.x).slice(0, 6), [20, 41, 62, 83, 100, 101]);
  cerca(p.y[p.y.length - 1], m.patr[5] / 100);
  assert.deepEqual(seguir(m, v, 5, false), []);
});

test('entrada del análisis: igual con el registro completo y con el resumen, y todas las series del mismo largo', () => {
  const [a, b] = ['completo', 'resumen'].map((modo) => { const m = mundo(15), reg = crearRegistro(m, { modo }); correr(m, 80, reg); return entradaAnalisis(reg, { desde: 10, hasta: 69, empresas: true }); });
  assert.deepEqual(a, b); assert.equal(a.dias, 60); assert.ok(a.empresas.length >= 16);
  const mirar = (o) => { for (const v of Object.values(o)) if (ArrayBuffer.isView(v)) assert.equal(v.length, 60); else if (v && typeof v === 'object') mirar(v); };
  mirar(a);
  let v = 0; for (const g of a.grupos) for (const x of Object.values(a.ventas[g])) v += x[5];
  assert.ok(v > 0);
});

test('velas: con cierres de verdad y alineadas al calendario', () => {
  const x = Float64Array.from({ length: 13 }, (_, k) => k + 3), c = [5, 4, 7, 6, 9, 3, 8, NaN, 2, 1, 5, 6, 4], v = hacerVelas(x, c, c.map(() => 10), 'semana');
  assert.deepEqual(Array.from(v.desde), [3, 5, 11, 15]); assert.deepEqual(Array.from(v.x), [4, 9, 14, 15]);
  assert.deepEqual([v.y.a, v.y.max, v.y.min, v.y.c].map((q) => Array.from(q)), [[5, 7, 2, 4], [5, 9, 6, 4], [4, 3, 1, 4], [4, 8, 6, 4]]);
  assert.deepEqual(Array.from(v.y.v), [20, 50, 40, 10]);
  assert.equal(periodoPara('semana', 2520, 100), 'trimestre'); assert.equal(periodoPara('semana', 252, 100), 'semana');
});

test('tabla: bloques vacíos, tramos, suma y forma compacta', () => {
  const t = crearTabla(4, 10, NaN);
  for (let f = 0; f < 25; f++) anotarFila(t, [f, NaN, f === 17 ? 5 : NaN, 1]);
  assert.equal(t.bloques[0][1], null); assert.equal(t.bloques[0][2], null);
  assert.deepEqual(Array.from(columna(t, 0, 8, 12)), [8, 9, 10, 11]);
  assert.equal(columna(t, 2)[17], 5); assert.ok(Number.isNaN(columna(t, 2)[16]));
  assert.deepEqual(Array.from(sumaColumnas(t, [0, 3], 9, 11)), [10, 11]);
  const u = expandir(compactar(t));
  for (let c = 0; c < 4; c++) assert.deepEqual(columna(u, c), columna(t, c));
  assert.equal(huella(clonar(correr(mundo(1), 2))).length, 16);
});
