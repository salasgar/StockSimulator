// El banco central: regla de Taylor, sesgo, rescate, contra el viento, QE, tipo fijo, trayectoria y congelación.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crearMundo, aplicarParametros } from '../../js/motor/motor.js';
import { ventana } from '../../js/motor/mundo.js';
import { pasoCentral } from '../../js/motor/banca/central.js';

const P = { 'mundo.inversores': 20, 'mundo.casillas': 30, 'mundo.empresas': 8, 'mundo.casillasEmpresas': 10 };
const mundo = (p) => crearMundo({ ...P, ...p }, 1);
const correr = (m, dias) => { for (let d = 0; d < dias; d++) { m.sucesos.length = 0; pasoCentral(m); m.dia++; } return m; };
const cerca = (x, y, e = 1e-9) => assert.ok(Math.abs(x - y) < e, `${x} no es ${y}`);

test('en equilibrio el tipo es el neutral, el 3 %, y el largo, el 4,2 %', () => {
  const m = correr(mundo(), 252 * 3);
  cerca(m.macro.i, 0.03); cerca(m.macro.iL, 0.042); cerca(m.macro.iNeutral, 0.03); cerca(m.macro.iDeposito, 0.022);
  assert.equal(m.macro.diaUltimoMov, -1); assert.equal(m.banca.qeCompra, 0);
});

test('Taylor a mano: con inflación del 4 % y brecha del 1 % acaba en el 6,5 %, a pasos de 0,25 puntos', () => {
  const m = mundo(); m.macro.pi = 0.04; m.macro.y = 0.01;     // 1 + 4 + 0,5·2 + 0,5·1 = 6,5
  correr(m, 30); cerca(m.macro.i, 0.03);
  correr(m, 1);                                               // primera reunión: 3 + 0,25·3,5 = 3,875 → 4 (redondeo)
  cerca(m.macro.i, 0.04); cerca(m.macro.ultimoMov, 0.01); assert.equal(m.macro.diaUltimaSubida, 30);
  assert.ok(m.sucesos.some((s) => s.tipo === 'tipos' && Math.abs(s.valor - 0.04) < 1e-9));
  correr(m, 252 * 3); cerca(m.macro.i, 0.065); cerca(m.macro.iL, 0.5 * 0.065 + 0.015 + 0.012, 1e-4);
});

test('el tipo no baja de cero, y el sesgo se puede poner por fases', () => {
  const m = mundo(); m.macro.y = -0.12; m.macro.pi = 0;
  cerca(correr(m, 252 * 3).macro.i, 0); assert.equal(m.macro.iDeposito, 0); assert.ok(m.macro.diaUltimaBajada > 0);
  cerca(correr(mundo({ 'central.sesgo': -0.02 }), 252 * 3).macro.i, 0.01);
  const f = mundo({ 'central.sesgo': -0.02, 'central.faseSesgo': 3 });
  cerca(correr(f, 252 * 3).macro.i, 0.03); cerca(correr(f, 252 * 3).macro.i, 0.01); cerca(correr(f, 252 * 3).macro.i, 0.03);
});

test('rescate: baja el mismo día en que la bolsa se hunde y lo retira despacio', () => {
  const m = mundo({ 'central.rescate': 0.01 }), a = m.M;
  let max = m.precio[a]; for (const x of ventana(m, a, 126)) if (x > max) max = x;
  m.precio[a] = Math.round(0.8 * max);
  correr(m, 1); cerca(m.macro.i, 0.01, 1e-4);                 // 20 % de caída × 1 punto por cada 10 % = 2 puntos
  m.precio[a] = Math.ceil(max);
  correr(m, 31); cerca(m.macro.i, 0.0125, 1e-4);
  correr(m, 31 * 8); cerca(m.macro.i, 0.03);
  const n = mundo(); n.precio[a] = 1; cerca(correr(n, 60).macro.i, 0.03);
});

test('contra el viento: sube si la bolsa sube más de un 10 % en un año', () => {
  const m = mundo({ 'central.viento': 0.01 });
  m.precio[m.M] = Math.round(1.3 * ventana(m, m.M, 252)[0]);
  cerca(correr(m, 252 * 3).macro.i, 0.05);
});

test('tipo fijo y trayectoria impuesta se cumplen al día', () => {
  const m = mundo({ 'central.modo': 'fijo', 'central.tipoFijo': 0.0333 }); m.macro.pi = 0.1;
  cerca(correr(m, 300).macro.i, 0.0333); assert.equal(m.macro.diaUltimoMov, -1);
  const t = mundo({ 'central.modo': 'trayectoria', 'central.trayectoria': [[10, 0.05], [20, 0.01]] });
  cerca(correr(t, 10).macro.i, 0.03); cerca(correr(t, 1).macro.i, 0.05); cerca(correr(t, 9).macro.i, 0.05); cerca(correr(t, 1).macro.i, 0.01);
  cerca(correr(mundo({ 'central.modo': 'trayectoria', 'central.trayectoria': '[[0,0.07]]' }), 1).macro.i, 0.07);
  assert.throws(() => correr(mundo({ 'central.modo': 'trayectoria', 'central.trayectoria': [[5, 0.05], [3, 0.01]] }), 1), /trayectoria/);
});

test('QE: baja el tipo largo y compra bolsa solo con el tipo en cero', () => {
  const p = { 'central.modo': 'fijo', 'central.tipoFijo': 0, 'central.qe': 0.1, 'central.qeAcciones': 0.02 };
  const m = correr(mundo(p), 252 * 2), n = correr(mundo({ ...p, 'central.qe': 0 }), 252 * 2);
  cerca(m.banca.central.qeDeuda, 0.2);
  assert.ok(n.macro.iL - m.macro.iL > 0.008 && n.macro.iL - m.macro.iL < 0.0101, '0,05 puntos por cada 1 % de la deuda');
  assert.equal(m.banca.qeCompra, Math.floor(0.02 * m.mercado.capitalizacion / 252));
  aplicarParametros(m, { 'central.tipoFijo': 0.01 });
  assert.equal(correr(m, 1).banca.qeCompra, 0); assert.ok(m.banca.central.qeDeuda < 0.2);
});

test('congelar el tipo: ni el oficial ni el largo se mueven, y al soltarlo sigue la regla', () => {
  const m = mundo(); m.macro.pi = 0.05;
  correr(m, 40);
  const { i, iL } = m.macro;
  aplicarParametros(m, { 'contrafactual.congelarTipo': true });
  correr(m, 400); assert.equal(m.macro.i, i); assert.equal(m.macro.iL, iL);
  aplicarParametros(m, { 'contrafactual.congelarTipo': false });
  assert.ok(correr(m, 40).macro.i > i);
});

test('es noticia lo que el banco central decide por su cuenta, no lo que su regla ya anunciaba', () => {
  const suma = (m, dias) => { let x = 0; for (let d = 0; d < dias; d++) { correr(m, 1); x += m.macro.noticiaTipo; } return x; };
  // con la regla, los tipos suben despacio y nadie se sorprende
  const regla = mundo(); regla.macro.pi = 0.04;
  assert.equal(suma(regla, 252), 0); assert.ok(regla.macro.i > 0.05);
  // imponer un punto más: un 5 % menos ese día, y el tipo largo, medio punto más; después, nada
  const m = correr(mundo({ 'central.modo': 'fijo' }), 5), largo = m.macro.iL;
  aplicarParametros(m, { 'central.tipoFijo': 0.04 });
  correr(m, 1); cerca(m.macro.noticiaTipo, -0.05); cerca(m.macro.iL - largo, 0.005, 1e-6);
  assert.equal(suma(m, 200), 0); cerca(m.macro.iL - largo, 0.005, 1e-6);
  // el sesgo por fases es noticia el día que empieza y el que acaba, aunque el tipo tarde en llegar
  const f = mundo({ 'central.sesgo': -0.02, 'central.faseSesgo': 1 }); cerca(suma(f, 252), 0); correr(f, 1); cerca(f.macro.noticiaTipo, 0.1); cerca(suma(f, 251), 0);
  // apagado, o con el tipo congelado, no
  assert.equal(suma(mundo({ 'central.noticias': 0, 'central.sesgo': -0.02, 'central.faseSesgo': 1 }), 300), 0);
  const c = correr(mundo({ 'central.modo': 'fijo' }), 5); aplicarParametros(c, { 'contrafactual.congelarTipo': true, 'central.tipoFijo': 0.01 });
  assert.equal(suma(c, 50), 0);
});
