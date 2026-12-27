// Las recetas de js/motor/LEEME.md, ejecutadas: recompra, ampliación, OPV, quiebra, split y nacimiento por bipartición.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crearMundo, avanzarDia, cuadre } from '../../js/motor/motor.js';
import { altaEmpresa, bajaEmpresa, iniciarHistoria, ajustarPorSplit, altaInversor, bajaInversor, dotar } from '../../js/motor/mundo.js';
import { nacerInversor } from '../../js/motor/contexto.js';
import { mover, cuentaEmpresa } from '../../js/motor/libro.js';
import { K, CTA, CONCEPTO, FUND_N, GEN_N, IND, IND_N } from '../../js/motor/contratos.js';

const P = { 'mundo.inversores': 100, 'mundo.casillas': 150, 'mundo.empresas': 16, 'mundo.casillasEmpresas': 18,
  'empresas.recompras': false, 'empresas.ampliaciones': false, 'empresas.opv': false, 'empresas.quiebras': false, 'empresas.splits': false };   // aquí se hacen a mano
const correr = (m, dias) => { for (let d = 0; d < dias; d++) { avanzarDia(m); assert.deepEqual(cuadre(m).errores, [], `día ${d}`); } };

// Las del banco cotizado las pone cada día js/motor/banca/banco.js: se prueban en tests/banca/.
test('recompra y ampliación cambian las emitidas y la caja de la empresa', () => {
  const m = crearMundo(P, 1);
  for (const j of [3]) {
    dotar(m, cuentaEmpresa(m, j), 1e9);
    for (const [campo, signo] of [['recompraQ', -1], ['ampliacionQ', 1]]) {
      const antes = m.emitidas[j];
      m.econ[campo][j] = 500;
      correr(m, 40);
      const hecho = 500 - m.econ[campo][j];
      assert.ok(hecho > 0, `${campo} de ${j}: no se ha ejecutado nada`);
      assert.equal(m.emitidas[j] - antes, signo * hecho);
      m.econ[campo][j] = 0;
    }
  }
});

test('OPV: la economía real vende, los inversores compran; quiebra: el índice pierde esa empresa entera', () => {
  const m = crearMundo(P, 2);
  correr(m, 5);
  const j = altaEmpresa(m, 0, 'Nueva', 'NUE');
  const q = m.emitidas[j] = m.emitidas[0];                         // una gemela de la empresa 0: mismas cuentas, mismas acciones, mismo precio
  m.precio[j] = m.precio[0]; m.pos[CTA.REAL * m.A + j] = q;
  m.fund.set(m.fund.slice(0, FUND_N), j * FUND_N);
  iniciarHistoria(m, j);
  m.econ.opvQ[j] = q;
  correr(m, 60);
  assert.ok(m.econ.opvQ[j] < q && m.pos[CTA.REAL * m.A + j] === m.econ.opvQ[j]);
  assert.equal(m.ind[j * IND_N + IND.DIAS_COTIZA], 60);
  const antes = m.precio.slice(0, m.M), total = m.mercado.capitalizacion, indice = m.mercado.indGlobal, c = cuentaEmpresa(m, 4);
  mover(m, c, CTA.REAL, m.saldo[c], CONCEPTO.QUIEBRA);
  bajaEmpresa(m, 4);
  correr(m, 1);
  // lo que valen hoy las demás, entre lo que valían todas ayer (la 4 cuenta como cero)
  const quedan = antes.reduce((s, _, k) => s + (k !== 4 && m.viva[k] ? m.precio[k] * m.emitidas[k] : 0), 0) / total;
  assert.ok(Math.abs(m.mercado.indGlobal / indice - quedan) < 1e-9, `${m.mercado.indGlobal / indice} frente a ${quedan}`);
  assert.equal(altaEmpresa(m, 1, 'Otra', 'OTR'), 4, 'se reutiliza la casilla');
});

test('split de 1 a 2: el índice no se entera', () => {
  const m = crearMundo(P, 3), j = 5;
  correr(m, 3);
  for (let t = 0; t < K + m.N; t++) m.pos[t * m.A + j] *= 2;
  m.emitidas[j] *= 2;
  ajustarPorSplit(m, j, 2);
  const antes = m.mercado.indGlobal;
  correr(m, 1);
  assert.ok(Math.abs(m.mercado.indGlobal / antes - 1) < 0.02);
  assert.ok(Math.abs(m.ind[j * IND_N + IND.R1]) < 0.06);
});

test('bipartición y ruina sin perder un céntimo ni una acción', () => {
  const m = crearMundo(P, 4), { A } = m, i = 7;
  correr(m, 30);
  const h = altaInversor(m, m.estr[i], i);
  assert.equal(m.padre[h], m.idInv[i]); assert.equal(m.linaje[h], m.linaje[i]);
  mover(m, K + i, K + h, Math.floor(m.saldo[K + i] / 2), CONCEPTO.BIPARTICION);
  for (let a = 0; a < A; a++) {
    const q = m.pos[(K + i) * A + a] >> 1;
    m.pos[(K + i) * A + a] -= q; m.pos[(K + h) * A + a] += q;
    if (q) { m.coste[h * A + a] = m.coste[i * A + a]; m.maxCompra[h * A + a] = m.maxCompra[i * A + a]; }
  }
  m.genes.copyWithin(h * GEN_N, i * GEN_N, (i + 1) * GEN_N);
  nacerInversor(m, h);
  correr(m, 30);
  for (let a = 0; a < A; a++) { m.pos[CTA.REAL * A + a] += m.pos[(K + h) * A + a]; m.pos[(K + h) * A + a] = 0; }
  const s = m.saldo[K + h];
  if (s >= 0) mover(m, K + h, CTA.REAL, s, CONCEPTO.RUINA); else mover(m, CTA.BANCO, K + h, -s, CONCEPTO.RUINA);
  bajaInversor(m, h);
  correr(m, 5);
  assert.equal(m.vivos, 100);
});
