// Lo que llega a la página: el canal, la lista, la ficha del inversor y el fichero guardado.
import { composicion } from './estrategias.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { avanzarDia, crearMundo } from '../../js/motor/motor.js';
import { K, DER } from '../../js/motor/contratos.js';
import { crearRegistro } from '../../js/motor/registro/registro.js';
import { listar } from '../../js/trabajador/listas.js';
import { ficha } from '../../js/trabajador/fichas.js';
import { crearSimulador } from '../../js/trabajador/simulador.js';
import { mesa, camara } from '../../js/motor/mundo.js';
import { PEQUENO } from './comunes.js';

const m = crearMundo({ ...PEQUENO, 'mundo.composicion': composicion(3, 4) }, 12), reg = crearRegistro(m);
while (m.dia < 800) avanzarDia(m, reg);
const sim = { m, reg, inst: null }, d = m.deriv, serie = (c) => reg.serie('derivados', c), ultimo = (c) => serie(c).at(-1), cap = m.mercado.capitalizacion;
const casi = (a, b, e, t) => assert.ok(Math.abs(a - b) <= e * Math.max(1e-9, Math.abs(b)), `${t}: ${a} ≠ ${b}`);

test('el canal: cada serie dice lo que dice su nombre', () => {
  assert.equal(serie('miedo')[251], NaN); assert.ok(serie('miedo').slice(260).every((x) => x > 0.03 && x < 1.5));
  for (const k of [80, 90, 95, 100, 105, 110]) assert.ok(serie(`iv${k}`).slice(260).every((x) => x > 0.03 && x <= 2), `iv${k}`);
  casi(ultimo('capital'), d.capital / cap, 1e-6, 'capital'); casi(ultimo('fondo'), m.saldo[camara(m)] / cap, 1e-6, 'fondo');
  const p = serie('prima'), w = serie('miedo'), r = serie('real21');
  for (let k = 300; k < 800; k += 37) casi(p[k], w[k - 21] - r[k], 1e-4, `prima ${k}`);
  assert.ok(serie('abiertosFuturos').some((x) => x > 0) && serie('volumenCompra').some((x) => x > 0) && serie('volumenVenta').some((x) => x > 0));
  let s = 0;
  for (const e of m.plantel) s += ultimo(`resultado:${e}`);
  assert.ok(Number.isFinite(s) && s !== 0);
  const volumen = serie('coberturaCompra').map((x, k) => x + serie('coberturaVenta')[k]);
  assert.ok(volumen.some((x) => x > 0) && volumen.every((x) => x >= 0 && x <= 2));
});

test('las órdenes de la mesa cuentan con la economía real, sus acciones con el creador y ningún patrimonio se descuadra', () => {
  const suma = (g) => ['compras', 'ventas'].reduce((s, l) => s + reg.serie('flujos', `${l}:${g}:COBERTURA`).reduce((a, b) => a + b, 0), 0);
  for (const e of m.plantel) assert.equal(suma(e), 0, e);
  assert.ok(suma('real') > 0);
  for (let i = 0; i < m.N; i++) if (m.vivo[i]) assert.ok(reg.d.inversores.vidas.col.casilla[m.idInv[i]] === i);
  // la rentabilidad neta de cada estrategia, encadenada, es la de sus patrimonios sin lo que entra y sale: nada raro el día que hay impagos o vencimientos
  for (const e of m.plantel) assert.ok(reg.serie('estrategias', `rentNeta:${e}`).every((x) => x > -0.9 && x < 1.5), e);
});

test('la lista «derivados» y la ficha del inversor', () => {
  const l = listar(sim, { lista: 'derivados' });
  assert.ok(l.hay && l.abierto && l.miedo > 0); assert.equal(l.subyacentes[0].id, 'indice'); assert.equal(l.abreDia, null);
  assert.equal(l.contratos.length, d.u.filter((u) => u >= 0).length);
  for (const c of l.contratos) {
    assert.ok(c.quedan >= 1 && c.tamano > 0 && c.vende <= c.prima && c.prima <= c.compra, JSON.stringify(c));
    assert.equal(c.precioPactado === null, c.tipo === 'futuro'); assert.ok(['futuro', 'compra', 'venta'].includes(c.tipo));
  }
  assert.equal(l.resultados.length, m.plantel.length); casi(l.mesa.capital, d.capital / 100, 1e-12, 'capital');
  const i = d.cuantos.findIndex((x) => x > 1), f = ficha(sim, 'inversor', m.idInv[i]);
  assert.equal(f.contratos.length, d.cuantos[i]); assert.equal(f.garantia, d.bloqueo[i] / 100); assert.equal(f.debeCamara, d.debe[i] / 100);
  casi(f.patrimonio, (m.saldo[K + i] - d.debe[i]) / 100 + f.cartera.reduce((s, x) => s + x.valor, 0) + f.contratos.reduce((s, x) => s + x.valor, 0), 1e-9, 'patrimonio');
  assert.ok(f.contratos.every((c) => c.tipo !== 'futuro' || c.valor === 0)); assert.equal(DER.FUTURO, 0);
  const j = Array.from({ length: m.M }, (_, a) => a).find((a) => m.pos[mesa(m) * m.A + a] > 0), e = ficha(sim, 'empresa', m.idEmp[j]);
  assert.ok(e.accionistas.every((x) => x.inversor !== -1 && x.parte > 0));
  assert.ok(!listar(sim, { lista: 'sucesos', limite: 1e4 }).filas.some((s) => ['vencimiento', 'impago'].includes(s.tipo)));
  assert.ok(listar(sim, { lista: 'sucesos', tipos: ['vencimiento'] }).filas.length > 10); assert.equal(listar(sim, { lista: 'sucesos', tipos: ['mesa'] }).filas.at(-1).quien, 'apertura');
});

test('sin derivados, la lista lo dice y la ficha no cambia', () => {
  const n = crearMundo({ 'mundo.inversores': 60, 'mundo.casillas': 100 }, 1), r = crearRegistro(n);
  avanzarDia(n, r);
  assert.deepEqual(listar({ m: n, reg: r }, { lista: 'derivados' }), { hay: false });
  assert.equal('contratos' in ficha({ m: n, reg: r }, 'inversor', 0), false);
});

test('el fichero guardado lleva otra marca con derivados, y se cargan los dos', async () => {
  for (const activo of [false, true]) {
    const salen = [], s = crearSimulador({ enviar: (x) => salen.push(x), programar: (f) => setImmediate(f), lanzarContrafactual: () => ({}) });
    const espera = async (tipo) => { for (;;) { const k = salen.findIndex((x) => x.tipo === tipo || x.tipo === 'error'); if (k >= 0) { const x = salen.splice(k, 1)[0]; assert.notEqual(x.tipo, 'error', x.mensaje); return x; } await new Promise((r) => setImmediate(r)); } };
    await s.recibir({ tipo: 'crear', id: 1, parametros: { 'mundo.inversores': 60, 'mundo.casillas': 100, 'derivados.activo': activo, 'derivados.desde': 1, 'evolucion.rodaje': 1 }, semilla: 3 });
    const c = await espera('creado');
    assert.equal('derivados' in c.canales, activo);
    await s.recibir({ tipo: 'guardar', id: 2 });
    const { buffer } = await espera('guardado');
    await s.recibir({ tipo: 'cargar', id: 3, buffer });
    assert.equal((await espera('creado')).cargado, true);
    assert.equal('deriv' in s.sim.m, activo);
  }
});
