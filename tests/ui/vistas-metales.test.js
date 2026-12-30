// Las frases y cuentas de la vista Oro y plata.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { aBase100, alineada, sumaFinal, fraseRef, fraseMetal, enElCrash, custodiaDe, conMetales } from '../../js/ui/vistas/metales/textos.js';
import { conOroYPlata } from '../../js/ui/vistas/metales/arranque.js';

test('una serie en base 100 empieza en 100 y salta los huecos', () => {
  assert.deepEqual(aBase100([0, 50, 100, 25]).map((v) => (Number.isNaN(v) ? 'x' : v)), ['x', 100, 200, 50]);
  assert.deepEqual(aBase100([]), []);
});

test('alinear una serie con otra toma el último valor conocido y deja en blanco lo anterior', () => {
  const r = alineada([2, 3, 4, 6], [3, 5], [10, 20]);
  assert.ok(Number.isNaN(r[0]));
  assert.deepEqual(r.slice(1), [10, 10, 20]);
});

test('la suma del último año ignora lo que no es número', () => {
  assert.equal(sumaFinal([1, 2, 3, NaN, 4], 3), 7);
  assert.equal(sumaFinal([5, 6], 10), 11);
});

test('guardar una onza de oro a 1 500 € con un 0,12 % cuesta 1,80 € al año', () => {
  assert.ok(Math.abs(custodiaDe(1500, 0.0012) - 1.8) < 1e-9);
});

test('el precio de fuera se explica con su diferencia', () => {
  assert.match(fraseRef(1100, 1000), /10\s%\spor encima del de fuera/);
  assert.match(fraseRef(900, 1000), /10\s%\spor debajo del de fuera/);
  assert.match(fraseRef(1005, 1000), /casi el de fuera/);
  assert.equal(fraseRef(0, 1000), '');
});

test('el metal de la ficha: onzas, valor, parte de lo suyo y custodia', () => {
  const f = fraseMetal({ cual: 'oro', onzas: 40, valor: 60000, parte: 0.08, custodiaMes: 6 });
  assert.match(f, /^Tiene 40 onzas de oro, .*60\.?000.*: un 8\s%\sde lo suyo; paga 6,00.* al mes por guardarlas\.$/);
  assert.match(fraseMetal({ cual: 'plata', onzas: 1, valor: 20, parte: NaN, custodiaMes: 0 }), /^Tiene 1 onza de plata, 20,00.*\.$/);
});

test('en un crash, lo de fuera y lo de dentro se multiplican para dar lo que hizo el metal', () => {
  const x = enElCrash({ rend: 0.2, fuera: Math.log(1.1), dentro: Math.log(1.2 / 1.1) });
  assert.ok(Math.abs((1 + x.fuera) * (1 + x.dentro) - 1.2) < 1e-12);
  assert.equal(enElCrash(null), null);
});

test('«Empezar con oro y plata» conserva la semilla y las reglas y solo enciende los metales', () => {
  const c = conOroYPlata('#semilla=3&p=mundo.empresas:12&int=504:mercado.comision:0.002&vista=metales', 7, ['oro-fijo']);
  assert.equal(c.semilla, 3); assert.equal(c.composicion, null);
  assert.deepEqual(c.propios, { 'mundo.empresas': '12', 'mercado.comision': '0.002', 'metales.activo': true });
  const d = conOroYPlata('#comp=mono:1&vista=metales', 7, ['oro-fijo']);
  assert.equal(d.semilla, 7); assert.deepEqual(d.composicion, { mono: 1, 'oro-fijo': 1 });
  assert.deepEqual(conMetales({ composicion: { mono: 1, 'oro-fijo': 3 }, propios: {} }, 1, ['oro-fijo']).composicion, { mono: 1, 'oro-fijo': 3 });
});
