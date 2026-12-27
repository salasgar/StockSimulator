import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FLUJO } from '../../js/motor/contratos.js';
import { pasoModa } from '../../js/motor/moda/moda.js';
import { mundo, diaDeModa, azarDePrueba, mediaEntus } from './ayuda.js';

const DIAS = 252 * 100;

test('con F = 1 y rentabilidades al azar, |entusiasmo medio| no pasa de 0,5 más de 3 años seguidos (3 semillas, 100 años)', () => {
  for (const s of [1, 2, 3]) {
    const m = mundo(s), r = azarDePrueba(s), ultimos = new Float64Array(m.M * 5);
    let racha = 0, peor = 0, max = 0;
    for (let d = 0; d < DIAS; d++) {
      diaDeModa(m, r, ultimos);
      if (d % 5) continue;
      const e = Math.abs(mediaEntus(m));
      racha = e > 0.5 ? racha + 5 : 0; peor = Math.max(peor, racha); max = Math.max(max, e);
    }
    assert.ok(peor <= 3 * 252, `semilla ${s}: ${peor} sesiones seguidas con |ē| > 0,5`);
    assert.ok(max > 0.02, 'la moda se mueve');
    for (let i = 0; i < m.N; i++) if (m.vivo[i]) assert.ok(m.entus[i] >= -1 && m.entus[i] <= 1);
  }
});

test('con F = 0 no hace nada ni gasta sorteos', () => {
  const m = mundo(4, { 'moda.F': 0 }), r = azarDePrueba(4), ultimos = new Float64Array(m.M * 5);
  const antes = m.azar.slice(FLUJO.MODA * 4, FLUJO.MODA * 4 + 4);
  for (let d = 0; d < 300; d++) diaDeModa(m, r, ultimos);
  assert.deepEqual(m.azar.slice(FLUJO.MODA * 4, FLUJO.MODA * 4 + 4), antes);
  assert.ok(m.entus.every((x) => x === 0)); assert.ok(m.moda.calor.every((x) => x === 0));
});

test('el calor es una puntuación típica entre las empresas y los fondos no tienen', () => {
  const m = mundo(5), r = azarDePrueba(5), ultimos = new Float64Array(m.M * 5);
  for (let d = 0; d < 30; d++) diaDeModa(m, r, ultimos);
  let s = 0, n = 0;
  for (let j = 0; j < m.M; j++) if (m.viva[j]) { s += m.moda.calor[j]; n++; assert.ok(Math.abs(m.moda.calor[j]) <= 3); }
  assert.ok(Math.abs(s / n) < 1e-5);
  assert.equal(m.moda.calor[m.M], 0); assert.equal(m.moda.calor[m.M + 1], 0);
});

test('famosos: los de mayor rentabilidad del año; y el contrafactual «sin FOMO» la detiene', () => {
  const m = mundo(6), r = azarDePrueba(6), ultimos = new Float64Array(m.M * 5);
  for (let d = 0; d < 400; d++) diaDeModa(m, r, ultimos);
  const d = m.moda, foto = d.rAnio.slice();                   // el día 400 se eligen con las rentabilidades de antes de actualizar
  diaDeModa(m, r, ultimos);
  const n = d.nFamosos, famosos = new Set(d.famCasilla.subarray(0, n));
  assert.equal(n, Math.round(0.02 * m.vivos));
  let menor = Infinity;
  for (const c of famosos) menor = Math.min(menor, foto[c]);
  for (let i = 0; i < m.N; i++) if (m.vivo[i] && !famosos.has(i)) assert.ok(foto[i] <= menor, 'nadie fuera de la lista gana a un famoso');
  m.p['contrafactual.pararFomo'] = true;
  const e = m.entus.slice();
  pasoModa(m); m.dia++; pasoModa(m);
  assert.deepEqual(m.entus, e);
});
