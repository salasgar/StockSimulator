// De la decisión a la orden: encargos, atención, exposición, fondos, órdenes de las empresas e índices.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crearMundo, avanzarDia, cuadre, aplicarParametros } from '../../js/motor/motor.js';
import { abrirEjecucion, pesosAEncargos, enviarEncargos, anotarEjecuciones } from '../../js/motor/mercado/ejecucion.js';
import { prepararExposicion, ajustarExposicion } from '../../js/motor/mercado/exposicion.js';
import { contexto, cargarYo, crearSalida, limpiarSalida } from '../../js/motor/contexto.js';
import { pasoInstitucional } from '../../js/motor/mercado/institucional.js';
import { pasoSubastas } from '../../js/motor/mercado/subasta.js';
import { pasoCierre } from '../../js/motor/mercado/cierre.js';
import { vaciarLibro } from '../../js/motor/libro.js';
import { ajustarPorSplit } from '../../js/motor/mundo.js';
import { K, CTA, CONCEPTO, GEN, GEN_N, IND, IND_N, MOTIVO } from '../../js/motor/contratos.js';

const P = { 'mundo.inversores': 100, 'mundo.casillas': 150, 'mundo.empresas': 16, 'mundo.casillasEmpresas': 18 };
const correr = (m, dias) => { for (let d = 0; d < dias; d++) { avanzarDia(m); assert.deepEqual(cuadre(m).errores, [], `día ${d}`); } return m; };
/** Mundo con el libro y los encargos vacíos, y al inversor 0 con genes conocidos. */
function preparar(extra) {
  const m = crearMundo({ ...P, 'mundo.composicion': { momentum: 1 }, ...extra }, 1);     // con la tolerancia común
  vaciarLibro(m.libro); m.mercado.curso.n = 0;
  for (const [k, v] of Object.entries({ colchon: 6, banda: 0.1, n: 10, prisa: 0.012, nervio: 1, sensTipo: 1 })) m.genes[GEN[k]] = v;
  abrirEjecucion(m); contexto(m);
  const salida = limpiarSalida(crearSalida(m.A)); salida.moda = 0;
  return { m, salida, yo: cargarYo(m, 0) };
}
const ordenes = (m) => Array.from({ length: m.libro.n }, (_, o) => ({ a: m.libro.a[o], cant: m.libro.cant[o], pLim: m.libro.pLim[o], motivo: m.libro.motivo[o] }));
const mandar = (m) => { vaciarLibro(m.libro); enviarEncargos(m); return ordenes(m); };

test('ventas y compras con sus límites, sin pasar de la caja, del tope de volumen ni del 5 % de la empresa', () => {
  const { m, yo, salida } = preparar();
  salida.peso.fill(0); salida.peso[4] = 1;
  pesosAEncargos(m, 0, yo, salida);
  const os = mandar(m), compra = os.filter((o) => o.cant > 0), venta = os.filter((o) => o.cant < 0);
  assert.equal(compra.length, 1); assert.equal(venta.length, 15); assert.equal(compra[0].a, 4);
  assert.ok(compra[0].pLim > m.precio[4] && compra[0].pLim <= 1.22 * m.precio[4]);
  for (const o of os) {
    assert.ok(Math.abs(o.cant) <= Math.max(1, 0.5 * m.ind[o.a * IND_N + IND.VOLUMEN63], 0.0002 * m.emitidas[o.a]) + 1);
    if (o.cant < 0) { assert.ok(o.pLim < m.precio[o.a]); assert.equal(o.motivo, MOTIVO.SENAL); assert.ok(-o.cant <= yo.acciones[o.a]); }
  }
  aplicarParametros(m, { 'ejecucion.parteVolumen': 1, 'ejecucion.maxAccionista': 0.0101 });
  const cabe = Math.floor(0.0101 * m.emitidas[4]) - yo.acciones[4], q = mandar(m).find((o) => o.cant > 0)?.cant ?? 0;
  assert.ok(q <= Math.max(0, cabe));
});

test('la banda y el NaN: lo que casi está como se quiere, y lo que no se toca, no genera órdenes', () => {
  const { m, yo, salida } = preparar(), inv = yo.patrimonio - 6 * m.p['banco.gasto'] * m.macro.L / 12;
  salida.peso[2] = 1.05 * yo.acciones[2] * m.precio[2] / inv;     // falta un 5 % de esa posición: la mitad de la banda (0,1)
  pesosAEncargos(m, 0, yo, salida);
  assert.equal(mandar(m).length, 0);
  salida.peso[2] += 0.02;
  pesosAEncargos(m, 0, yo, salida);
  assert.deepEqual(mandar(m).map((o) => [o.a, o.cant > 0, o.motivo]), [[2, true, MOTIVO.REBALANCEO]]);
});

test('un encargo sigue los días siguientes con el mismo límite, se ajusta con un split y caduca', () => {
  const { m, yo, salida } = preparar({ 'ejecucion.vigencia': 5, 'ejecucion.parteVolumen': 0.01 }), t = K, j = 3;
  salida.peso[j] = 0;
  pesosAEncargos(m, 0, yo, salida);
  const [o] = mandar(m);
  m.libro.ejec[0] = o.cant; m.pos[t * m.A + j] += o.cant; m.pos[CTA.CREADOR * m.A + j] -= o.cant;
  anotarEjecuciones(m);
  assert.equal(m.mercado.curso.n, 1, 'queda por vender');
  m.dia++; vaciarLibro(m.libro); abrirEjecucion(m);
  m.precio[j] = Math.round(m.precio[j] * 0.9); m.mercado.cierre[j] = m.precio[j];
  assert.equal(mandar(m)[0].pLim, o.pLim, 'no persigue al precio');
  for (let c = 0; c < K + m.N; c++) m.pos[c * m.A + j] *= 2;
  m.emitidas[j] *= 2; ajustarPorSplit(m, j, 2);
  const medio = mandar(m)[0].pLim;
  assert.ok(Math.abs(medio / o.pLim - 0.5) < 0.001, `${medio} y ${o.pLim}`);
  m.dia += 4;
  assert.equal(mandar(m).length, 0); assert.equal(m.mercado.curso.n, 0, 'caducado');
});

test('quien no llega al gasto del mes vende lo que menos quiere, con motivo GASTO; lo que no toca, al final', () => {
  const { m, salida } = preparar();
  m.saldo[CTA.REAL] += m.saldo[K]; m.saldo[K] = 0;
  const yo = cargarYo(m, 0);
  for (let a = 0; a < 16; a++) salida.peso[a] = yo.peso[a];
  salida.peso[7] = yo.peso[7] * 0.95; salida.peso[8] = NaN;
  pesosAEncargos(m, 0, yo, salida);
  const os = mandar(m).filter((o) => o.motivo === MOTIVO.GASTO);
  assert.ok(os.length >= 1 && os.length < 16); assert.ok(os.every((o) => o.cant < 0));
});

test('contrafactuales: sin stops no salen las ventas de stop', () => {
  for (const [sin, n] of [[false, 1], [true, 0]]) {
    const { m, yo, salida } = preparar();
    m.p['contrafactual.anularStops'] = sin;
    salida.peso[3] = 0; salida.motivo[3] = MOTIVO.STOP;
    pesosAEncargos(m, 0, yo, salida);
    assert.equal(mandar(m).length, n);
  }
});

test('exposición: el nervioso reduce cuando la bolsa se agita; el tipo alto resta; la moda suma; nadie pasa de 1 sin crédito', () => {
  const suma = (cambio, yaPide = 1) => {
    const { m, yo, salida } = preparar(); cambio(m, yo);
    for (let a = 0; a < 5; a++) salida.peso[a] = yaPide / 5;
    prepararExposicion(m); ajustarExposicion(m, 0, yo, salida);
    let s = 0; for (let a = 0; a < 5; a++) s += salida.peso[a];
    return s;
  };
  const normal = suma(() => {});
  assert.ok(suma((m) => { m.creador.sigmaInd = 0.022; }) < 0.75 * normal);
  assert.equal(suma((m, yo) => { m.creador.sigmaInd = 0.022; yo.gc.nervio = 0; }), suma((m, yo) => { yo.gc.nervio = 0; }));
  assert.ok(suma((m) => { m.macro.iL += 0.04; }) < normal - 0.08);
  assert.equal(suma((m, yo) => { m.macro.iL += 0.04; yo.gc.sensTipo = 0; }), suma((m, yo) => { yo.gc.sensTipo = 0; }), 'quien no mira los tipos');
  assert.ok(suma((m) => { m.entus[0] = -0.5; }) < normal && suma((m) => { m.entus[0] = 0.5; }) >= normal);
  assert.equal(suma((m) => { m.entus[0] = -0.5; m.p['moda.F'] = 0; }), normal, 'moda apagada');
  assert.ok(suma((m) => { m.entus[0] = 1; }) <= 1 + 1e-12); assert.ok(suma(() => {}, 1.8) <= 1.8 + 1e-12);
});

test('atención: con fuerza 0 no gasta nada y con mucha se opera más; solo afecta a las estrategias matizables', () => {
  const operado = (fuerza, composicion) => {
    const m = crearMundo({ ...P, 'atencion.fuerza': fuerza, 'mundo.composicion': composicion }, 3);
    let v = 0;
    for (let d = 0; d < 80; d++) { avanzarDia(m); v += m.libro.n; }
    return v;
  };
  assert.ok(operado(5, { momentum: 1 }) > 1.02 * operado(0, { momentum: 1 }));
  assert.equal(operado(5, { mono: 1, indexado: 1 }), operado(0, { mono: 1, indexado: 1 }));
});

test('fondos: el liquidativo sigue al índice, cobran su gasto y devuelven el dinero de quien se va', () => {
  const m = correr(crearMundo({ ...P, 'mundo.composicion': { indexado: 1, momentum: 4 } }, 4), 504), { M, A } = m;
  const v0 = m.precio[M], i0 = m.mercado.indTotal;
  let gasto = 0;
  for (let d = 0; d < 252; d++) { correr(m, 1); gasto += m.flujo[CONCEPTO.GASTO_FONDO]; }
  assert.ok(gasto > 0);
  assert.ok(Math.abs(m.precio[M] / v0 / (m.mercado.indTotal / i0) - 1) < 0.03, `fondo ${m.precio[M] / v0}, índice ${m.mercado.indTotal / i0}`);
  let i = 0; while (!(m.pos[(K + i) * A + M] > 0)) i++;
  const antes = m.pos[(K + i) * A + M], salida = limpiarSalida(crearSalida(A)); salida.moda = 0;
  abrirEjecucion(m); salida.peso[M] = 0; pesosAEncargos(m, i, cargarYo(m, i), salida);
  m.proxima[i] = m.dia + 100;
  correr(m, 15);
  assert.ok(m.pos[(K + i) * A + M] < 0.5 * antes, 'el reembolso avanza');
  assert.ok(m.saldo[CTA.FONDO_INDICE] >= 0);
});

test('una empresa no recompra a crédito y una ampliación sin precio mínimo no hunde la acción', () => {
  const m = correr(crearMundo(P, 5), 5), j = 3, c = K + m.N + j;
  m.saldo[CTA.REAL] += m.saldo[c]; m.saldo[c] = 0;
  m.econ.recompraQ[j] = 1000; const e0 = m.emitidas[j];
  avanzarDia(m);
  assert.equal(m.emitidas[j], e0); assert.equal(m.saldo[c], 0); m.econ.recompraQ[j] = 0;
  // la ampliación, sin la economía por medio: solo el mercado, con los encargos que haya
  m.econ.ampliacionQ[j] = Math.round(0.1 * e0);
  const p0 = m.precio[j];
  for (let d = 0; d < 20; d++) {
    vaciarLibro(m.libro); pasoInstitucional(m); pasoSubastas(m); pasoCierre(m); m.dia++;
    assert.deepEqual(cuadre(m).errores, []);
  }
  assert.ok(m.emitidas[j] > e0); assert.ok(m.precio[j] > 0.5 * p0, `${m.precio[j]} de ${p0}`);
});

test('quien ya dice en su regla cuánto quiere en bolsa no lleva además el recorte común', () => {
  for (const [id, cuanto] of [['banco-central', 1], ['momentum', 0.85]]) {
    const m = crearMundo({ ...P, 'mundo.composicion': { [id]: 1 }, 'exposicion.a': 0, 'moda.F': 0 }, 1);
    contexto(m); m.creador.sigmaInd = 0.01; prepararExposicion(m);
    const salida = limpiarSalida(crearSalida(m.A)); salida.peso.fill(0); salida.peso[2] = 1; salida.moda = 0;
    ajustarExposicion(m, 0, cargarYo(m, 0), salida);
    assert.ok(Math.abs(salida.peso[2] - cuanto) < 1e-9, `${id}: ${salida.peso[2]}`);
  }
});

test('quien no se deja llevar por nada renueva al caducar lo que no ha conseguido; los demás lo olvidan', () => {
  for (const [id, quedan] of [['comprar-mantener', 1], ['momentum', 0]]) {
    const m = crearMundo({ ...P, 'mundo.composicion': { [id]: 1 }, 'ejecucion.vigencia': 5, 'ejecucion.parteVolumen': 0.01 }, 1);
    vaciarLibro(m.libro); m.mercado.curso.n = 0; abrirEjecucion(m); contexto(m);
    const salida = limpiarSalida(crearSalida(m.A)); salida.moda = 0; salida.peso[3] = 0;
    pesosAEncargos(m, 0, cargarYo(m, 0), salida); assert.equal(mandar(m).length, 1); anotarEjecuciones(m); assert.equal(m.mercado.curso.n, 1);
    m.dia += 5; vaciarLibro(m.libro); abrirEjecucion(m); m.precio[3] = m.mercado.cierre[3] = Math.round(m.precio[3] * 0.8);
    const os = mandar(m);
    assert.equal(os.length, quedan, id);
    if (quedan) assert.ok(os[0].pLim < m.precio[3], 'al precio de hoy');
  }
});

test('las limitadas de reajuste no se renuevan al caducar: solo tenían sentido a su precio', () => {
  const m = crearMundo({ ...P, 'mundo.composicion': { mono: 1 }, 'ejecucion.limitadas': true }, 1), inv = (yo) => yo.patrimonio - yo.reserva;
  vaciarLibro(m.libro); m.mercado.curso.n = 0; abrirEjecucion(m); contexto(m);
  const yo = cargarYo(m, 0), salida = limpiarSalida(crearSalida(m.A)); salida.moda = 0; salida.peso[2] = yo.acciones[2] * m.precio[2] / inv(yo);
  pesosAEncargos(m, 0, yo, salida); mandar(m); anotarEjecuciones(m);
  assert.equal(m.mercado.curso.n, 2);
  m.dia += 21; vaciarLibro(m.libro); abrirEjecucion(m);
  assert.equal(mandar(m).length, 0);
});

test('la banda se mide sobre lo que pesa una posición, tenga una o muchas', () => {
  for (const [cuantas, desvio, ordena] of [[1, 0.05, 0], [1, 0.15, 1], [16, 0.05, 0], [16, 0.15, 1]]) {
    const { m, yo, salida } = preparar(), inv = yo.patrimonio - 6 * m.p['banco.gasto'] * m.macro.L / 12;
    // la posición 2 se queda corta en esa parte de lo que tiene; las demás están justo como se quiere
    for (let a = 0; a < 16; a++) { if (cuantas === 1 && a !== 2) { yo.acciones[a] = 0; yo.peso[a] = 0; } salida.peso[a] = yo.acciones[a] * m.precio[a] / inv; }
    salida.peso[2] *= 1 + desvio;
    pesosAEncargos(m, 0, yo, salida);
    assert.equal(m.mercado.curso.n, ordena, `${cuantas} posiciones, desvío ${desvio}`);
  }
});

test('el fondo índice pesa por lo que se puede comprar: de una empresa recién salida no quiere lo que aún no se ha vendido', () => {
  const m = crearMundo({ ...P, 'empresas.opv': false }, 1), j = 4;
  const pide = () => { vaciarLibro(m.libro); pasoInstitucional(m); let q = 0; for (let o = 0; o < m.libro.n; o++) if (m.libro.t[o] === CTA.FONDO_INDICE && m.libro.a[o] === j) q += m.libro.cant[o]; return q; };
  for (let c = K; c < K + m.N; c++) { m.pos[CTA.REAL * m.A + j] += m.pos[c * m.A + j]; m.pos[c * m.A + j] = 0; }
  assert.ok(pide() < 0, 'casi todo está sin vender: le sobra');
  m.pos[CTA.REAL * m.A + j] += m.pos[CTA.FONDO_INDICE * m.A + j] + m.pos[CTA.CREADOR * m.A + j] + m.pos[CTA.FONDO_EQUI * m.A + j];
  for (const t of [CTA.FONDO_INDICE, CTA.CREADOR, CTA.FONDO_EQUI]) m.pos[t * m.A + j] = 0;
  m.saldo[CTA.FONDO_INDICE] += 1e9; m.saldo[CTA.FONDO_EQUI] += 1e9; m.saldo[CTA.REAL] -= 2e9;
  assert.equal(pide(), 0, 'nada a la venta: con dinero nuevo tampoco la pide');
  const compra = new Set(Array.from({ length: m.libro.n }, (_, o) => o).filter((o) => m.libro.cant[o] > 0 && m.libro.t[o] <= CTA.FONDO_EQUI).map((o) => m.libro.a[o]));
  assert.ok(compra.size > 10 && !compra.has(j), 'las demás, sí; y el equiponderado, igual');
});
