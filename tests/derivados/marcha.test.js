// El mercado en marcha: cuadra cada día pase lo que pase, no toca la bolsa si nadie opera, y se guarda y se carga sin que se note.
import { composicion } from './estrategias.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crearMundo, avanzarDia, aplicarParametros, serializar, restaurar, huella } from '../../js/motor/motor.js';
import { K, MOTIVO, SUCESO } from '../../js/motor/contratos.js';
import { FASE, mesa } from '../../js/motor/mundo.js';
import { PEQUENO, cuadra } from './comunes.js';

const correr = (m, dias, cadaDia) => { for (let k = 0; k < dias; k++) { avanzarDia(m); cuadra(m, `día ${m.dia - 1}`); if (cadaDia) cadaDia(m); } return m; };

test('encendido y sin que nadie opere: los mismos precios que apagado, día a día', () => {
  for (const semilla of [1, 2]) {
    const p = { 'mundo.inversores': 300, 'mundo.casillas': 700, 'evolucion.rodaje': 1, 'moda.F': 1 }, a = crearMundo(p, semilla), b = crearMundo({ ...p, 'derivados.activo': true, 'derivados.peso': 0, 'derivados.desde': 1 }, semilla);
    for (let k = 0; k < 5 * 252; k++) {
      avanzarDia(a); avanzarDia(b);
      if (k % 21 === 0 || k > 1240) { assert.deepEqual(b.precio, a.precio, `día ${k}`); assert.equal(b.vivos, a.vivos); }
    }
    assert.equal(b.deriv.fase, FASE.ABIERTO); assert.ok(b.deriv.u.filter((u) => u >= 0).length > 60);
    assert.deepEqual(b.saldo.slice(K, K + a.N), a.saldo.slice(K, K + a.N));
    cuadra(b);
  }
});

test('cuadra cada día con gente que pide de todo, también con crédito para todos y sin topes', () => {
  const casos = [
    [3, composicion(2, 6), {}],
    [4, composicion(3, 12), { 'banco.margen': 'todos', 'banco.apalancamiento': 5, 'banco.topeCreditoBolsa': 0.3, 'banco.topeCreditoCapital': 5, 'derivados.maxVeces': 20, 'derivados.topeDelta': 0.1, 'derivados.topeGamma': 1, 'derivados.topePendiente': 2, 'derivados.garantiaIndice': 0.02, 'derivados.garantiaEmpresa': 0.05 }],
    [5, composicion(3, 12), { 'derivados.capital': 0.002, 'derivados.aguante': 5, 'derivados.topeDelta': 0.1, 'derivados.topeGamma': 1, 'derivados.topePendiente': 2, 'derivados.cobertura': 'no' }],
  ];
  const visto = { quiebras: 0, impagos: 0, corto: 0, ruinas: 0, partos: 0, splits: 0 };
  for (const [semilla, compo, mas] of casos) {
    const m = crearMundo({ ...PEQUENO, ...mas, 'mundo.composicion': compo }, semilla), t = mesa(m) * m.A;
    correr(m, 10 * 252, () => {
      for (let j = 0; j < m.M; j++) if (m.pos[t + j] < 0) { visto.corto++; assert.ok(-m.pos[t + j] <= 0.03 * m.emitidas[j], `corto de ${m.pos[t + j]} sobre ${m.emitidas[j]}`); }
      for (const s of m.sucesos) { if (s.tipo === SUCESO.RUINA) visto.ruinas++; if (s.tipo === SUCESO.NACIMIENTO) visto.partos++; if (s.tipo === SUCESO.SPLIT) visto.splits++; }
    });
    visto.quiebras += m.deriv.quiebras; visto.impagos += m.deriv.cuantosImpagos;
    for (const v of [m.deriv.b, m.deriv.x, m.deriv.w, m.deriv.valor, m.deriv.bloqueo]) for (const x of v) assert.ok(Number.isFinite(x));
  }
  for (const c of Object.keys(visto)) assert.ok(visto[c] > 0, `en estas simulaciones tendría que haber habido: ${c}`);
});

test('lo que ganan unos lo pierden otros: clientes, mesa y cámara suman cero, salvo intereses e impagos', () => {
  const m = correr(crearMundo({ ...PEQUENO, 'mundo.composicion': composicion(3, 6), 'derivados.cobertura': 'no', 'derivados.garantiaIndice': 0.02, 'derivados.garantiaEmpresa': 0.05 }, 12), 400), d = m.deriv, t = mesa(m), suma = (v) => v.reduce((a, b) => a + b, 0);
  const foto = () => ({ todo: d.capital + d.fondo + suma(d.resultado) + suma(d.debe) + d.perdido - d.puesto + d.devuelto, devuelto: d.devuelto });
  let antes = foto(), dias = 0;
  correr(m, 500, () => {
    const hoy = foto(), s = m.saldo[t], r = (s > 0 ? m.macro.i : m.macro.i + 0.0025) / 252;
    // si hoy se ha arruinado un cliente, sus contratos se cierran después de cobrar los intereses: el saldo de ahora ya no es el que los dio
    if (hoy.devuelto === antes.devuelto && !m.sucesos.some((x) => x.tipo === SUCESO.RUINA)) { dias++; const interes = s * r / (1 + r); assert.ok(Math.abs(hoy.todo - antes.todo - interes) < 2, `día ${m.dia - 1}: ${hoy.todo - antes.todo} frente a ${interes}`); }
    antes = hoy;
  });
  assert.ok(dias > 100, `solo ${dias} días`);
});

test('guardar y cargar con contratos vivos: sigue igual', () => {
  const m = correr(crearMundo({ ...PEQUENO, 'mundo.composicion': composicion(2, 4) }, 6), 420), n = restaurar(serializar(m));
  assert.ok(m.deriv.cuantos.some((x) => x > 0) && m.deriv.pedidos.some((x) => x > 0));
  for (const x of [m, n]) for (let k = 0; k < 300; k++) avanzarDia(x);
  assert.equal(huella(n), huella(m)); cuadra(n);
});

test('cambiar en marcha cómo se cubre la mesa: fuera de la bolsa no pone ni una orden, y al volver lo deshace', () => {
  const m = correr(crearMundo({ ...PEQUENO, 'mundo.composicion': composicion(4) }, 7), 500), deLaMesa = () => { let n = 0; for (let o = 0; o < m.libro.n; o++) if (m.libro.motivo[o] === MOTIVO.COBERTURA) n++; return n; };
  aplicarParametros(m, { 'derivados.cobertura': 'fuera' });
  let hay = 0;
  correr(m, 200, () => { assert.equal(deLaMesa(), 0); if (m.deriv.fuera.some((x) => x !== 0)) hay++; });
  assert.ok(hay > 100);
  aplicarParametros(m, { 'derivados.cobertura': 'subasta' });
  let ordenes = 0;
  correr(m, 200, () => { ordenes += deLaMesa(); });
  assert.ok(ordenes > 50); assert.ok(m.deriv.fuera.every((x) => x === 0));
});

test('apagar un contrato en marcha: no salen nuevos y los que hay vencen', () => {
  const m = correr(crearMundo({ ...PEQUENO, 'mundo.composicion': composicion(2) }, 8), 420);
  aplicarParametros(m, { 'derivados.opciones': false, 'derivados.opcionesEmpresas': false, 'derivados.futurosEmpresas': false });
  correr(m, 63);
  const d = m.deriv;
  for (let c = 0; c < d.u.length; c++) if (d.u[c] >= 0) assert.ok(d.u[c] === 0 && d.tipo[c] === 0);
});
