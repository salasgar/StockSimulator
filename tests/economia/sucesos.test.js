// Quiebras, ampliaciones, splits, dividendos y salidas a bolsa, con las cuentas hechas a mano.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crearMundo, avanzarDia, cuadre } from '../../js/motor/motor.js';
import { K, CTA, CONCEPTO, FUND, FUND_N, SECTORES } from '../../js/motor/contratos.js';
import { cuentaEmpresa } from '../../js/motor/libro.js';
import { NOMBRES } from '../../js/motor/economia/nombres.js';
import { pasoEmpresas } from '../../js/motor/economia/empresas.js';
import { pasoSucesos } from '../../js/motor/economia/sucesos.js';
import { mundo, dia, correr, vivas, F } from './pasos.js';

const poner = (m, j, clave, x) => { m.fund[j * FUND_N + FUND[clave]] = x; };
const hoy = (m) => { m.flujo.fill(0); m.sucesos.length = 0; };
const bien = (m) => assert.deepEqual(cuadre(m).errores, []);

test('nombres: al menos 60, distintos, con símbolo de 3-4 letras, y el banco es de Finanzas', () => {
  const t = NOMBRES.flat();
  assert.ok(t.length >= 60 && NOMBRES.length === SECTORES.length);
  assert.equal(new Set(t.map((x) => x.nombre)).size, t.length); assert.equal(new Set(t.map((x) => x.simbolo)).size, t.length);
  for (const x of t) { assert.match(x.simbolo, /^[A-Z]{3,4}$/); assert.ok(x.nombre.length <= 28, x.nombre); }
  const m = mundo();
  assert.match(m.nombre[m.banco], /^Banco /);
  assert.equal(SECTORES[m.sector[m.banco]].id, 'finanzas');
});

test('el banco pesa siempre un 4 % de la bolsa al empezar, y la bolsa cotiza a PER 16', () => {
  for (const s of [1, 2, 3]) {
    const m = mundo({}, s);
    let cap = 0, E = 0;
    for (const j of vivas(m)) { cap += m.precio[j] * m.emitidas[j]; E += F(m, j, 'EN'); }
    assert.ok(Math.abs(m.precio[m.banco] * m.emitidas[m.banco] / cap - 0.04) < 0.001);
    assert.ok(Math.abs(cap / E - 16) < 0.3, `PER ${cap / E}`);
  }
});

test('resultados de un trimestre: beneficio = negocio − intereses − impuesto, y la caja lo refleja', () => {
  const m = mundo({ 'empresas.recompras': false, 'empresas.ampliaciones': false }), j = 0;      // la 0 publica el día 0
  const c = cuentaEmpresa(m, j), caja = m.saldo[c], deuda = F(m, j, 'DEUDA'), capital = F(m, j, 'K');
  hoy(m); pasoEmpresas(m);
  const x = m.sucesos.find((s) => s.casilla === j), f = m.flujo;
  assert.equal(x.valor, f[CONCEPTO.BENEFICIO] - f[CONCEPTO.INTERES_EMPRESA] - f[CONCEPTO.IMPUESTO]);
  assert.equal(f[CONCEPTO.INTERES_EMPRESA], Math.round(deuda * (m.macro.iL + 0.015) / 4));
  assert.equal(m.saldo[c], caja + x.valor - f[CONCEPTO.DIVIDENDO] - f[CONCEPTO.INVERSION] + F(m, j, 'DEUDA') - deuda);
  assert.equal(f[CONCEPTO.DIVIDENDO], m.econ.divHoy[j]);
  assert.equal(F(m, j, 'K'), capital + f[CONCEPTO.INVERSION]);
  assert.equal(F(m, j, 'VC'), F(m, j, 'K') + m.saldo[c] - F(m, j, 'DEUDA'));
  bien(m);
});

test('el banco publica lo que ha ganado de verdad, pone la cuenta a 0 y no reparte si tiene veto', () => {
  for (const veto of [0, 1]) {
    const m = mundo(), j = m.banco, caja = m.saldo[CTA.BANCO];
    m.dia = F(m, j, 'FASE'); m.banca.beneficio = 123456; m.banca.vetoDividendo = veto;
    hoy(m); pasoEmpresas(m);
    assert.equal(F(m, j, 'BENEF_TRIM'), 123456); assert.equal(m.banca.beneficio, 0);
    assert.equal(m.econ.divHoy[j] > 0, veto === 0);
    const intereses = m.flujo[CONCEPTO.INTERES_EMPRESA];      // de otra empresa que publica hoy, si la hay
    assert.equal(m.saldo[CTA.BANCO], caja + intereses - m.econ.divHoy[j]);
  }
});

test('quiebra: el accionista lo pierde todo, el banco el 55 % de la deuda y la casilla queda libre', () => {
  const m = mundo({ 'empresas.opv': false }), j = 4, deuda = F(m, j, 'DEUDA'), banco = m.saldo[CTA.BANCO];
  poner(m, j, 'VC', 0); m.econ.ampliacionQ[j] = 1000;
  hoy(m); pasoSucesos(m);
  assert.equal(m.viva[j], 0); assert.equal(m.emitidas[j], 0); assert.equal(m.econ.ampliacionQ[j], 0); assert.equal(m.econ.Vr[j], 0);
  assert.equal(m.saldo[CTA.BANCO], banco - Math.round(0.55 * deuda)); assert.equal(m.banca.perdidas, Math.round(0.55 * deuda));
  assert.equal(m.sucesos.filter((s) => s.tipo === 'quiebra').length, 1);
  bien(m);
  correr(m, 70); bien(m);
});

test('cuatro trimestres pidiendo prestado para pagar intereses también es quiebra; sin quiebras, se le perdona', () => {
  for (const activo of [true, false]) {
    const m = mundo({ 'empresas.quiebras': activo }), j = 4;
    poner(m, j, 'TRIM_MALOS', 4); poner(m, j, 'DEUDA', 2 * F(m, j, 'K'));
    hoy(m); pasoSucesos(m);
    assert.equal(m.viva[j], activo ? 0 : 1);
    if (!activo) { assert.equal(F(m, j, 'TRIM_MALOS'), 0); assert.ok(F(m, j, 'VC') > 0); }
    bien(m);
  }
});

test('una empresa anticuada acaba quebrando, y antes deja de pagar dividendo', () => {
  const m = mundo({ 'empresas.ampliaciones': false, 'empresas.giros': 0 }), j = 4, id = m.idEmp[j], ultimo = [];
  correr(m, 252 * 12, { mira: (x) => {
    if (x.viva[j] && x.idEmp[j] === id) { poner(x, j, 'R0', -0.08); if (x.econ.divHoy[j] > 0 || x.hist.publica[j] === x.dia) ultimo.push(x.econ.divHoy[j]); }
  } });
  assert.ok(!(m.viva[j] && m.idEmp[j] === id), 'ha quebrado');
  assert.equal(ultimo.at(-1), 0); assert.ok(ultimo[0] > 0);
});

test('amplía capital por necesidad y por oportunidad, y no dos veces seguidas', () => {
  const m = mundo(), a = 4, b = 5;
  m.dia = 1000;
  poner(m, a, 'DEUDA', 0.9 * F(m, a, 'K')); m.precio[b] *= 3;
  hoy(m); pasoSucesos(m);
  const s = m.sucesos.filter((x) => x.tipo === 'ampliacion');
  assert.deepEqual(s.map((x) => [x.casilla, x.motivo]), [[a, 'necesidad'], [b, 'oportunidad']]);
  assert.ok(m.econ.ampliacionQ[a] > 0 && m.econ.ampliacionQ[b] <= Math.ceil(0.05 * m.emitidas[b]) + 1);
  m.econ.ampliacionQ[a] = 0; m.dia++; hoy(m); pasoSucesos(m);
  assert.equal(m.econ.ampliacionQ[a], 0);
});

test('split de 1 a 10 por encima de 500 € y contrasplit por debajo de 2 €, con los picos pagados al céntimo', () => {
  const m = mundo({ 'empresas.opv': false, 'mundo.patrimonioInicial': 1e7 }), sube = 4, baja = 5, { A } = m;
  m.precio[sube] = 50001; m.precio[baja] = 199;
  for (let i = 0; i < 10; i++) m.pos[(K + i) * A + baja] += i;            // para que haya picos
  m.emitidas[baja] += 45;
  const antes = m.pos.slice(), saldo = m.saldo.slice(), emitidas = m.emitidas.slice();
  hoy(m); pasoSucesos(m);
  assert.equal(m.emitidas[sube], 10 * emitidas[sube]); assert.equal(m.precio[sube], 5000); assert.equal(m.precio[baja], 1990);
  for (let i = 0; i < 10; i++) {
    const f = (K + i) * A, n = antes[f + baja];
    assert.equal(m.pos[f + sube], 10 * antes[f + sube]);
    assert.equal(m.pos[f + baja], Math.floor(n / 10));
    assert.equal(m.saldo[K + i] - saldo[K + i], (n % 10) * 199);
  }
  assert.equal(m.sucesos.filter((s) => s.tipo === 'split').length, 2);
  bien(m);
});

test('salida a bolsa: todas las acciones las vende la economía real, y acaban colocadas', () => {
  const m = mundo({ 'empresas.tasaOpv': 0.2, 'empresas.quiebras': false }, 2);
  let j = -1;
  while (j < 0) { dia(m, { mira: (x) => { const s = x.sucesos.find((y) => y.tipo === 'opv'); if (s) j = s.casilla; } }); assert.ok(m.dia < 600); }
  assert.ok(m.idEmp[j] >= 40 && m.pos[CTA.REAL * m.A + j] > 0 && F(m, j, 'VC') > 0);
  assert.equal(new Set(vivas(m).map((x) => m.simbolo[x])).size, vivas(m).length);
  correr(m, 90);
  assert.equal(m.pos[CTA.REAL * m.A + j], 0);
  bien(m);
});

test('con el mercado de verdad, una salida a bolsa ni se hunde ni se dispara por escasez de acciones', () => {
  const fin = [], mundos = [];
  for (const semilla of [1, 2, 3]) {               // juntas: la mediana de 7 salidas de una sola semilla baila demasiado
    const m = crearMundo({ 'mundo.inversores': 300, 'mundo.casillas': 400, 'empresas.tasaOpv': 0.1, 'empresas.splits': false }, semilla), nuevas = [];
    for (let d = 0; d < 252 * 3; d++) {
      avanzarDia(m, { dia: () => { for (const s of m.sucesos) if (s.tipo === 'opv') nuevas.push({ j: s.casilla, id: s.empresa, dia: m.dia, p: m.precio[s.casilla], indice: m.mercado.indGlobal }); } });
      for (const x of nuevas) if (m.dia - x.dia === 126 && m.viva[x.j] && m.idEmp[x.j] === x.id) {
        fin.push({ precio: m.precio[x.j] / x.p / (m.mercado.indGlobal / x.indice), queda: m.pos[CTA.REAL * m.A + x.j] / m.emitidas[x.j] });
      }
    }
    mundos.push(m);
  }
  assert.ok(fin.length >= 4, `${fin.length} salidas`);
  const medio = (v) => v.sort((a, b) => a - b)[v.length >> 1], precio = medio(fin.map((x) => x.precio)), queda = medio(fin.map((x) => x.queda));
  assert.ok(precio > 0.4 && precio < 1.5, `precio frente al índice: ${precio}`);
  assert.ok(queda < 0.85, `sin colocar: ${queda}`);
  mundos.forEach(bien);
});

test('cuando se acaban los nombres se repiten con número, sin dos símbolos iguales', () => {
  const m = mundo({ 'mundo.empresas': 40, 'empresas.tasaOpv': 0.2, 'empresas.giros': 0.3 }, 1);
  correr(m, 252 * 25);
  assert.ok(m.siguienteEmp > 90, `${m.siguienteEmp}`);
  assert.equal(new Set(vivas(m).map((x) => m.simbolo[x])).size, vivas(m).length);
  assert.equal(new Set(vivas(m).map((x) => m.nombre[x])).size, vivas(m).length);
  bien(m);
});
