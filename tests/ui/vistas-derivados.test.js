// Las frases y cuentas de la vista Derivados.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fraseContrato, unidadesDe, cuentaOpcion, ejemploSeguro, enUnMes } from '../../js/ui/vistas/derivados/textos.js';
import { conDerivados } from '../../js/ui/vistas/derivados/arranque.js';

const venta = { tipo: 'venta', posicion: 12, precioPactado: 95, tamano: 100, compra: 200, vence: 300, u: 0, simbolo: 'IDX' };

test('cada contrato se cuenta según lo que es y el lado en que se está', () => {
  assert.match(fraseContrato(venta), /comprado 12 opciones de venta sobre el fondo índice: cobra .* por debajo de 95,00/);
  assert.match(fraseContrato({ ...venta, posicion: -1 }), /vendido 1 opción de venta .* tendrá que pagar .* por debajo/);
  assert.match(fraseContrato({ ...venta, tipo: 'compra' }), /opciones de compra .* por encima/);
  assert.match(fraseContrato({ ...venta, tipo: 'futuro', u: 2, simbolo: 'ABC' }), /12 futuros comprados sobre ABC: gana si sube/);
  assert.match(fraseContrato({ ...venta, tipo: 'futuro', posicion: -1 }), /1 futuro vendido .* gana si baja/);
  assert.match(unidadesDe({ ...venta, posicion: -12 }), /^1\.?200 participaciones$/);
});

test('el ejemplo del seguro: lo que cuesta, lo que cobra y desde dónde se gana', () => {
  assert.deepEqual(cuentaOpcion(venta), { paga: 2, empata: 93 });
  assert.deepEqual(cuentaOpcion({ ...venta, tipo: 'compra', precioPactado: 105 }), { paga: 2, empata: 107 });
  assert.deepEqual(ejemploSeguro(venta, 100), { paga: 2, malo: 80, cobra: 15, gana: 13 });
  assert.ok(Math.abs(enUnMes(0.18) - 0.052) < 0.001);
});

test('«Empezar con derivados» conserva la semilla y las reglas y solo enciende el mercado', () => {
  const c = conDerivados('#semilla=3&p=mundo.empresas:12&int=504:mercado.comision:0.002&vista=derivados', 7, ['loteria']);
  assert.equal(c.semilla, 3); assert.equal(c.composicion, null);
  assert.deepEqual(c.propios, { 'mundo.empresas': '12', 'mercado.comision': '0.002', 'derivados.activo': true });
  const d = conDerivados('#comp=mono:1&vista=derivados', 7, ['loteria']);
  assert.equal(d.semilla, 7); assert.deepEqual(d.composicion, { mono: 1, loteria: 1 });
});
