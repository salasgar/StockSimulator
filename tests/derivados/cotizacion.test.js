// Lo que vale cada contrato: la fórmula, la paridad, y que ninguna combinación gane siempre.
import './estrategias.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalAcumulada, prima, valorar, sonrisa, aPlazo, estrenarVolatilidad, actualizarVolatilidad, medirContrato, asustar, PENDIENTE_MAX } from '../../js/motor/derivados/cotizacion.js';
import { ventana } from '../../js/motor/mundo.js';
import { DER } from '../../js/motor/contratos.js';
import { ajustarPorSplit } from '../../js/motor/mundo.js';
import { mundoAbierto } from './comunes.js';

const casi = (a, b, e, t) => assert.ok(Math.abs(a - b) <= e, `${t || ''} ${a} ≠ ${b}`);

test('la normal acumulada y Black 76 dan los valores de los libros', () => {
  for (const [x, p] of [[0, 0.5], [1, 0.841344746068543], [-1.96, 0.024997895148220], [3, 0.998650101968370], [-8, 6.22096057427178e-16]]) casi(normalAcumulada(x), p, 1e-13 * Math.max(p, 1e-3), `N(${x})`);
  // Hull: F = 20, K = 20, i = 9 %, σ = 25 %, 4 meses: la opción de venta vale 1,12
  casi(prima(DER.VENTA, 20, 20, 0.25, 4 / 12, Math.exp(-0.09 * 4 / 12)), 1.12, 0.005);
  casi(prima(DER.COMPRA, 100, 80, 0.2, 0, 1), 20, 0); casi(prima(DER.VENTA, 100, 80, 0.2, 0, 1), 0, 0);
});

test('paridad: compra − venta = lo que vale el futuro a ese precio, al céntimo, en todos los contratos', () => {
  const m = mundoAbierto(), d = m.deriv;
  let pares = 0;
  for (const x of [-0.5, 0, 0.8]) for (let c = 0; c < d.u.length; c++) {
    if (d.u[c] < 0 || d.tipo[c] !== DER.COMPRA) continue;
    let v = -1;
    for (let k = 0; k < d.u.length; k++) if (d.u[k] === d.u[c] && d.tipo[k] === DER.VENTA && d.K[k] === d.K[c] && d.vence[k] === d.vence[c]) v = k;
    assert.ok(v >= 0);
    const u = d.u[c], quedan = d.vence[c] - m.dia, F = aPlazo(m, u, d.S[u], d.vence[c], quedan), df = Math.exp(-m.macro.i * quedan / 252);
    d.x[u] = x; d.xA[u] = x / 10; d.c[u] = x / 25;
    casi(valorar(m, c, d.S[u], quedan) - valorar(m, v, d.S[u], quedan), d.mult[c] * df * (aPlazo(m, u, d.S[u], d.vence[c], quedan) - d.K[c]), 1.01, `contrato ${c}`);
    assert.ok(F > 0); pares++;
  }
  assert.ok(pares >= 20, `solo ${pares} pares`);
});

test('sin arbitraje entre precios pactados: ni verticales ni mariposas, con ninguna demanda', () => {
  const m = mundoAbierto(), d = m.deriv, S = d.S[0], Ks = [0.8, 0.9, 0.95, 1, 1.05, 1.1].map((k) => Math.round(k * S)), c = d.u.findIndex((u, k) => u === 0 && d.tipo[k] === DER.COMPRA);
  let n = 0;
  d.mult[c] = 1000;                                       // para que el céntimo del redondeo no cuente
  for (const b of [0.08, 0.2, 0.5, 0.8]) for (const x of [-0.7, -0.2, 0, 0.4, 1]) for (const xA of [-0.2, 0, 0.2]) for (const xB of [-0.3, 0, 0.3]) for (const coste of [-0.04, 0.04]) {
    d.b[0] = b; d.x[0] = x; d.xA[0] = xA; d.xB[0] = xB; d.c[0] = coste;
    const precios = [5, 21, 42, 62].map((quedan) => Ks.map((K) => { d.K[c] = K; d.vence[c] = m.dia + quedan; return valorar(m, c, S, quedan); }));
    precios.forEach((v, t) => {
      const df = Math.exp(-m.macro.i * [5, 21, 42, 62][t] / 252);
      for (let k = 1; k < Ks.length; k++) {
        const baja = v[k - 1] - v[k], ancho = d.mult[c] * df * (Ks[k] - Ks[k - 1]);
        assert.ok(baja >= -1.01 && baja <= ancho + 1.01, `vertical: b ${b}, x ${x}, alas ${xA} ${xB}: ${v[k - 1]} → ${v[k]}`);
        if (k > 1) {                                      // la mariposa, con la horquilla de fábrica: comprar las alas y vender el centro no puede salir gratis
          const a = (Ks[k] - Ks[k - 1]) / (Ks[k] - Ks[k - 2]), cuesta = a * v[k - 2] * 1.05 + (1 - a) * v[k] * 1.05 - v[k - 1] * 0.95;
          assert.ok(cuesta >= -1.01, `mariposa: b ${b}, x ${x}, alas ${xA} ${xB}, K ${Ks[k - 1]}: ${cuesta}`);
        }
        n++;
      }
    });
  }
  assert.ok(n > 5000);
});

test('la pendiente de la sonrisa no pasa de su tope, por mucho que compren', () => {
  const m = mundoAbierto(), d = m.deriv;
  d.xA[0] = 5; d.xB[0] = -5;
  casi(sonrisa(m, 0, -2), 2 * PENDIENTE_MAX, 1e-12); casi(sonrisa(m, 0, 2), -2 * PENDIENTE_MAX, 1e-12);
});

test('un split no mueve la volatilidad que se espera, ni la mañana en que ocurre', () => {
  const m = mundoAbierto(), d = m.deriv, u = d.activo.findIndex((a, k) => k > 0 && a >= 0), j = d.activo[u];
  const gemelo = mundoAbierto();
  ajustarPorSplit(m, j, 10); d.S[u] /= 10;
  for (const x of [m, gemelo]) actualizarVolatilidad(x, u);
  casi(d.b[u] / gemelo.deriv.b[u], 1, 0.01);
  for (const x of [m, gemelo]) estrenarVolatilidad(x, u);
  casi(d.b[u] / gemelo.deriv.b[u], 1, 0.01);
  assert.ok(ventana(m, j, 1)[0] < 1.01 * ventana(gemelo, j, 1)[0] / 9);
});

test('griegas: lo que dicen es lo que cambia el valor', () => {
  const m = mundoAbierto(), d = m.deriv;
  for (let c = 0; c < d.u.length; c++) {
    const u = d.u[c];
    if (u < 0 || d.tipo[c] === DER.FUTURO) continue;
    const q = d.vence[c] - m.dia, S = d.S[u], h = 0.0005;
    if (q < 10) continue;
    medirContrato(m, c, q); asustar(m, c, q);
    d.mult[c] *= 1000;
    const dx = d.x[u];
    // la delta es la de Black, a volatilidad fija: con la sonrisa, el valor cambia un poco distinto
    casi((valorar(m, c, S * (1 + h), q) - valorar(m, c, S * (1 - h), q)) / (2 * h) / 1000, d.dn[c], 0.09 * d.mult[c] / 1000 * S, `delta ${c}`);
    d.x[u] = dx + 0.01; const mas = valorar(m, c, S, q); d.x[u] = dx - 0.01; const menos = valorar(m, c, S, q); d.x[u] = dx;
    casi((mas - menos) / 0.02 / 1000, d.vega[c], 0.02 * d.vega[c] + 5, `vega ${c}`);
    d.mult[c] /= 1000;
    assert.ok(d.wAb[c] >= 0 && d.wAr[c] >= 0);
  }
});
