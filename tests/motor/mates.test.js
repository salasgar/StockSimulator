import { test } from 'node:test';
import assert from 'node:assert/strict';
import { exp, ln, pot, tanh, tan, normalInversa } from '../../js/motor/mates.js';
import { Azar, mezcla } from '../../js/motor/azar.js';

const ulp = (x) => { const a = new Float64Array([Math.abs(x)]), b = new BigInt64Array(a.buffer); b[0] += 1n; return a[0] - Math.abs(x); };
const cerca = (a, b, n, que) => assert.ok(Object.is(a, b) || a === b || Math.abs(a - b) <= n * ulp(b), `${que}: ${a} frente a ${b}`);

test('exp y ln coinciden con Math salvo el último bit', () => {
  const r = new Azar().sembrar(1);
  for (let k = 0; k < 20000; k++) {
    const x = (r.uniforme() - 0.5) * (k % 2 ? 4 : 1400);
    cerca(exp(x), Math.exp(x), 1, `exp(${x})`);
    const y = Math.exp((r.uniforme() - 0.5) * (k % 2 ? 1 : 1400));
    cerca(ln(y), Math.log(y), 1, `ln(${y})`);
  }
  for (const x of [0, -0, 1, -1, 709.7, 709.79, -745, -746, -720, Infinity, -Infinity, NaN]) cerca(exp(x), Math.exp(x), 1, `exp(${x})`) ;
});

test('casos especiales de ln, pot, tanh y tan', () => {
  assert.equal(ln(0), -Infinity); assert.ok(Number.isNaN(ln(-1))); assert.equal(ln(1), 0); assert.equal(ln(Infinity), Infinity);
  cerca(ln(5e-324), Math.log(5e-324), 1, 'ln subnormal');
  assert.equal(pot(3, 2), 9); assert.equal(pot(0, 2.5), 0); assert.equal(pot(7, 0), 1);
  assert.ok(Math.abs(pot(2, 10.5) / Math.pow(2, 10.5) - 1) < 1e-14); assert.ok(Math.abs(pot(-2, 3) + 8) < 1e-14);
  for (let x = -5; x <= 5; x += 0.01) assert.ok(Math.abs(tanh(x) - Math.tanh(x)) < 1e-11, `tanh(${x})`);
  for (let x = -1.57; x <= 1.57; x += 0.01) assert.ok(Math.abs(tan(x) - Math.tan(x)) <= 1e-9 * (1 + Math.abs(Math.tan(x))), `tan(${x})`);
  assert.ok(Number.isNaN(tan(1.6)));
});

test('normal, uniforme y t de Student tienen la media, la varianza y las colas que deben', () => {
  assert.equal(normalInversa(0.5), 0);
  assert.ok(Math.abs(normalInversa(0.975) - 1.959963984540054) < 1e-8);
  assert.ok(Math.abs(normalInversa(0.001) + 3.090232306167813) < 1e-8);
  const r = new Azar().sembrar(7, 3), n = 200000;
  const s = { n: [0, 0, 0], t: [0, 0, 0], u: 0 };
  for (let k = 0; k < n; k++) {
    const u = r.uniforme(); assert.ok(u > 0 && u < 1); s.u += u;
    for (const [c, x] of [['n', r.normal()], ['t', r.student(6)]]) { s[c][0] += x; s[c][1] += x * x; s[c][2] += x ** 4; }
  }
  assert.ok(Math.abs(s.u / n - 0.5) < 0.005);
  for (const c of ['n', 't']) { assert.ok(Math.abs(s[c][0] / n) < 0.01, c); assert.ok(Math.abs(s[c][1] / n - 1) < 0.03, `${c} ${s[c][1] / n}`); }
  assert.ok(Math.abs(s.n[2] / n - 3) < 0.15); assert.ok(s.t[2] / n > 4, 'la t de 6 grados tiene colas gordas');
});

test('mezcla: semillas vecinas dan secuencias distintas', () => {
  const v = new Set();
  for (let a = 0; a < 50; a++) for (let b = 0; b < 50; b++) v.add(mezcla(1, a, b));
  assert.equal(v.size, 2500);
});
