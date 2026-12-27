// Las nueve estrategias de derivados: un caso a mano por cada una. Se parte de un mercado abierto, se ponen a mano sus señales y lo que tiene, y se mira qué pide.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crearMundo, avanzarDia, serializar, restaurar, cuadre, ESTRATEGIAS, composicionPorDefecto } from '../../js/motor/motor.js';
import { prepararEstrategias, cargarYo, crearSalida, limpiarSalida } from '../../js/motor/contexto.js';
import { DER, IND, IND_N, HIST_DIAS as H } from '../../js/motor/contratos.js';
import { nInversores } from '../../js/motor/mundo.js';

const NUEVE = ['arbitraje', 'asegurado', 'aseguradora', 'bajista', 'calls-cubiertas', 'loteria', 'seguro-dinamico', 'tendencia-futuros', 'valor-cubierto'];
const MUNDO = { 'derivados.activo': true, 'derivados.desde': 1, 'evolucion.rodaje': 1, 'mundo.inversores': 200, 'mundo.casillas': 400,
  'mundo.composicion': Object.fromEntries([...NUEVE, 'mono', 'indexado'].map((id) => [id, 1])) };
/** Lo que mueve su dinero en los casos: diez millones de euros, para que salgan muchos contratos. */
const RICO = 1e9;

let guardado = null;
/** Un inversor de la estrategia `id` en un mercado abierto, sin nada, sin memoria, con estos genes y la tolerancia a cero. */
function caso(id, genes = []) {
  if (!guardado) {
    const m = crearMundo(MUNDO, 7);
    while (m.dia < 340) avanzarDia(m);
    guardado = serializar(m);
  }
  const m = restaurar(guardado.slice(0)), e = ESTRATEGIAS.find((x) => x.id === id), M = m.M;
  let i = 0;
  while (!(m.vivo[i] && m.plantel[m.estr[i]] === id)) i++;
  const ctx = prepararEstrategias(m), yo = cargarYo(m, i), d = ctx.deriv, s = crearSalida(m.A);
  assert.ok(d, 'el mercado está abierto');
  yo.acciones.fill(0); yo.peso.fill(0); yo.mem.fill(0); yo.contratos.n = 0; yo.gc.banda = 0; yo.gc.n = 2;
  yo.patrimonio = RICO;
  genes.forEach((v, k) => { yo.g[k] = v; });
  const fondo = (parte) => { yo.acciones[M] = parte * RICO / m.precio[M]; yo.peso[M] = parte; };
  const tener = (c, n) => { const t = yo.contratos; t.c[t.n] = c; t.pos[t.n++] = n; };
  const decidir = () => { e.decidir(ctx, yo, limpiarSalida(s)); return s; };
  /** { contrato: posición que pide }. */
  const pide = () => { decidir(); const r = {}; for (let k = 0; k < s.nc; k++) r[s.cc[k]] = s.cq[k] + 0; return r; };
  const poner = (k, a, x) => { m.ind[a * IND_N + k] = x; };
  const contratos = (parte, c) => Math.trunc(parte * RICO / d.nocional(c));
  const futuro = () => { const c = d.buscar(0, DER.FUTURO, 0); assert.ok(c >= 0, 'hay futuro del índice'); return c; };
  /** Los pesos distintos de cero. */
  const pesos = () => Object.fromEntries([...s.peso].map((w, a) => [a, w]).filter(([, w]) => w !== 0));
  return { m, e, ctx, yo, d, s, M, fondo, tener, decidir, pide, poner, contratos, futuro, pesos };
}
const cerca = (x, y, margen = 1e-9) => assert.ok(Math.abs(x - y) <= margen, `${x} no es ${y}`);

test('solo se siembran con los derivados encendidos', () => {
  const sin = composicionPorDefecto(false), con = composicionPorDefecto(true, 1);
  for (const id of NUEVE) { assert.ok(!(id in sin), id); assert.equal(con[id], 1, id); }
  assert.equal(ESTRATEGIAS.filter((e) => e.derivados).length, NUEVE.length);
});

test('lotería: todo en el fondo y compra de la empresa que más ha subido; una apuesta cada vez', () => {
  const c = caso('loteria', [0.01, 0.05, 21]);
  const con = [];
  for (let j = 0; j < c.M; j++) { c.poner(IND.R21, j, 0); const u = c.d.de(j); if (u > 0 && c.d.buscar(u, DER.COMPRA, 21, 1.05) >= 0) con.push(j); }
  assert.ok(con.length > 1, 'hay empresas con opciones');
  c.poner(IND.R21, con[1], 0.4);
  const k = c.d.buscar(c.d.de(con[1]), DER.COMPRA, 21, 1.05);
  assert.deepEqual(c.pide(), { [k]: Math.trunc(0.01 * RICO / c.d.prima(k, 1)) });
  assert.deepEqual(c.pesos(), { [c.M]: 1 });
  c.tener(k, 3);
  c.poner(IND.R21, con[0], 0.9);
  assert.deepEqual(c.pide(), {}, 'con una viva no compra otra ni la vende');
});

test('calls cubiertas: 85 % en el fondo y vende opciones de compra sobre la parte que dice', () => {
  const c = caso('calls-cubiertas', [0.6, 0.05]);
  c.fondo(0.85);
  const k = c.d.buscar(0, DER.COMPRA, 21, 1.05), n = c.contratos(0.6 * 0.85, k);
  assert.ok(n > 1);
  assert.deepEqual(c.pide(), { [k]: -n });
  cerca(c.s.peso[c.M], 0.85);
  c.tener(k, -n);
  assert.deepEqual(c.pide(), { [k]: -n }, 'la conserva hasta que vence');
});

test('asegurado: compra opciones de venta por su fondo y las cambia cuando les quedan menos de 10 sesiones', () => {
  const c = caso('asegurado', [1, 0.1]);
  c.fondo(1);
  const k = c.d.buscar(0, DER.VENTA, 62, 0.9) >= 0 ? c.d.buscar(0, DER.VENTA, 62, 0.9) : c.d.buscar(0, DER.VENTA, 50, 0.9);
  assert.deepEqual(c.pide(), { [k]: c.contratos(1, k) });
  assert.deepEqual(c.pesos(), { [c.M]: 1 });
  c.tener(k, 5);
  assert.deepEqual(c.pide(), { [k]: c.contratos(1, k) }, 'completa el que tiene');
  c.yo.contratos.n = 0;
  const viejo = [...Array(c.d.n).keys()].find((q) => q !== k && c.d.subyacente(q) === 0 && c.d.tipo(q) === DER.VENTA);
  c.m.deriv.vence[viejo] = c.m.dia + 3;                         // le quedan 4 sesiones
  c.tener(viejo, 5);
  assert.deepEqual(c.pide(), { [viejo]: 0, [k]: c.contratos(1, k) }, 'vende el viejo y compra otro');
});

test('aseguradora: en efectivo, vende opciones de venta y no por debajo de la volatilidad que exige', () => {
  const c = caso('aseguradora', [1, 0.05, 1.2]);
  const k = c.d.buscar(0, DER.VENTA, 21, 0.95), n = c.contratos(1, k);
  assert.deepEqual(c.pide(), { [k]: -n });
  cerca(c.s.cl[0], 1.2 * c.d.real(0));
  assert.deepEqual(c.pesos(), {});
  c.tener(k, -(n + 40));                                        // ha perdido patrimonio: no recompra, lo deja vencer
  assert.deepEqual(c.pide(), { [k]: -(n + 40) });
});

test('seguro de cartera: en máximos, sin futuros; según cae, vende más', () => {
  const c = caso('seguro-dinamico', [0.02, 0.12]);
  c.fondo(0.85);
  const f = c.futuro();
  c.poner(IND.CAIDA252, c.M, 0);
  assert.deepEqual(c.pide(), { [f]: 0 });
  cerca(c.s.peso[c.M], 0.85);
  c.poner(IND.CAIDA252, c.M, 0.07);                             // a mitad de camino: cubre la mitad
  assert.deepEqual(c.pide(), { [f]: -c.contratos(0.5 * 0.85, f) });
  c.poner(IND.CAIDA252, c.M, 0.3);
  assert.deepEqual(c.pide(), { [f]: -c.contratos(0.85, f) });
  c.tener(f, -c.contratos(0.85, f));
  c.poner(IND.CAIDA252, c.M, 0);                                // se recupera: recompra
  assert.deepEqual(c.pide(), { [f]: 0 });
});

test('valor cubierto: las dos de PER más bajo con el 85 %, y vende futuros por la parte que dice de lo que tiene', () => {
  const c = caso('valor-cubierto', [0.8, 1]);
  for (let j = 0; j < c.M; j++) c.poner(IND.PER, j, 20);
  c.poner(IND.PER, 3, 5); c.poner(IND.PER, 5, 8); c.poner(IND.PER, 7, Infinity);
  const j = 1;                                                  // tiene una heredada que no es de las baratas
  c.yo.acciones[j] = 0.5 * RICO / c.m.precio[j];
  const f = c.futuro();
  assert.deepEqual(c.pide(), { [f]: -c.contratos(0.8 * 0.5, f) });
  assert.deepEqual(c.pesos(), { 3: 0.425, 5: 0.425 });
});

test('arbitraje: futuro caro, fondo y futuros vendidos; barato, efectivo y futuros comprados; la exposición, la mitad', () => {
  const c = caso('arbitraje', [0.01]);
  const ventaja = (x) => { c.m.deriv.c[0] = x - (c.m.macro.i - c.m.macro.iDeposito); };
  const f = c.futuro();
  ventaja(0);
  assert.deepEqual(c.pide(), { [f]: 0 });
  cerca(c.s.peso[c.M], 0.5);
  ventaja(0.02);
  assert.deepEqual(c.pide(), { [f]: -c.contratos(0.35, f) });
  cerca(c.s.peso[c.M], 0.85);
  c.tener(f, -c.contratos(0.2, f));                             // la mesa solo le ha dado una parte: el fondo se ajusta
  c.decidir();
  cerca(c.s.peso[c.M], 0.5 + c.contratos(0.2, f) * c.d.nocional(f) / RICO);
  c.yo.contratos.n = 0;
  ventaja(-0.02);
  assert.deepEqual(c.pide(), { [f]: c.contratos(0.5, f) });
  cerca(c.s.peso[c.M], 0);
});

test('bajista: vende el futuro de la carísima, cierra si sube su tope y descansa', () => {
  const c = caso('bajista', [0.3, 1, 2, 0.2]);
  for (let j = 0; j < c.M; j++) c.poner(IND.PER, j, 10);
  const j = [...Array(c.M).keys()].find((x) => { const u = c.d.de(x); return u > 0 && c.d.buscar(u, DER.FUTURO, 40) >= 0; });
  assert.ok(j !== undefined, 'hay una empresa con futuro');
  const u = c.d.de(j), f = c.d.buscar(u, DER.FUTURO, 40), n = c.contratos(0.3, f);
  assert.deepEqual(c.pide(), {}, 'ninguna está cara');
  c.poner(IND.PER, j, 25);
  assert.ok(n > 0);
  assert.deepEqual(c.pide(), { [f]: -n });
  assert.deepEqual(c.pesos(), {});
  c.tener(f, -n);
  assert.equal(c.e.vigilar(c.ctx, c.yo), false);
  c.m.deriv.S[u] *= 1.25;                                       // sube más de su tope
  assert.equal(c.e.vigilar(c.ctx, c.yo), true);
  assert.deepEqual(c.pide(), { [f]: 0 });
  c.yo.contratos.n = 0;
  assert.deepEqual(c.pide(), {}, 'no vuelve a entrar enseguida');
});

test('bajista: sin futuros de empresas, compra opciones de venta', () => {
  const c = caso('bajista', [0.3, 1, 2, 0.2]);
  for (let k = 0; k < c.d.n; k++) if (c.d.subyacente(k) > 0 && c.d.tipo(k) === DER.FUTURO) c.m.deriv.u[k] = -1;
  const j = [...Array(c.M).keys()].find((x) => { const u = c.d.de(x); return u > 0 && c.d.buscar(u, DER.VENTA, 40) >= 0; });
  for (let q = 0; q < c.M; q++) c.poner(IND.PER, q, 10);
  c.poner(IND.PER, j, 25);
  const k = c.d.buscar(c.d.de(j), DER.VENTA, 40, 1);
  assert.deepEqual(c.pide(), { [k]: c.contratos(0.3, k) });
});

test('tendencia: compra futuros si viene subiendo y los vende si viene bajando, con menos cuanto más se mueve', () => {
  const c = caso('tendencia-futuros', [63, 0.1]);
  const historia = (hace) => {                                  // hace: cierre de hace 63 sesiones; ayer, 1000
    for (let q = 0; q < H; q++) { const x = c.M * 2 * H + c.m.hist.k + H - q; c.m.hist.cierre[x] = c.m.hist.cierre[x - H] = q < 63 ? 1000 : hace; }
  };
  const f = c.futuro(), n = () => c.contratos(Math.min(2, 0.1 / c.d.real(0)), f);
  historia(900);
  assert.deepEqual(c.pide(), { [f]: n() });
  assert.deepEqual(c.pesos(), {});
  historia(1100);
  assert.deepEqual(c.pide(), { [f]: -n() });
  c.poner(IND.VOL21, c.M, 0.001 / 16);                          // casi quieta: tope de 2 veces
  assert.deepEqual(c.pide(), { [f]: -c.contratos(2, f) });
});

test('sin mercado hacen solo su parte de contado y no piden contratos', () => {
  const m = crearMundo({ 'mundo.inversores': 90, 'mundo.casillas': 90, 'mundo.composicion': Object.fromEntries(NUEVE.map((id) => [id, 1])) }, 3);
  for (let k = 0; k < 90; k++) avanzarDia(m);
  const ctx = prepararEstrategias(m), s = crearSalida(m.A), fondo = { loteria: 1, 'calls-cubiertas': 0.85, asegurado: 1, aseguradora: 0, 'seguro-dinamico': 0.85, arbitraje: 0.5, bajista: 0, 'tendencia-futuros': 0 };
  assert.equal(ctx.deriv, null);
  for (let i = 0; i < m.N; i++) {
    if (!m.vivo[i]) continue;
    const e = ESTRATEGIAS.find((x) => x.id === m.plantel[m.estr[i]]);
    e.decidir(ctx, cargarYo(m, i), limpiarSalida(s));
    assert.equal(s.nc, 0, e.id);
    const suma = s.peso.reduce((a, w) => a + w, 0);
    if (e.id === 'valor-cubierto') { cerca(suma, 0.85); assert.equal(s.peso[m.M], 0); }
    else { assert.equal(s.peso[m.M], fondo[e.id], e.id); cerca(suma, fondo[e.id]); }
  }
});

// «bajista» no está en la lista: necesita que una de las cuatro mayores esté carísima, y en tan poco tiempo puede no pasar
test('en marcha, con todo encendido, llegan a tener contratos y las cuentas cuadran', () => {
  const m = crearMundo(MUNDO, 7), faltan = new Set(NUEVE.filter((id) => id !== 'bajista'));
  while (m.dia < 900) {
    avanzarDia(m);
    for (let i = 0; i < nInversores(m); i++) if (m.vivo[i] && m.deriv.cuantos[i] > 0) faltan.delete(m.plantel[m.estr[i]]);
    if (m.dia % 63 === 0) assert.deepEqual(cuadre(m).errores, []);
  }
  assert.deepEqual([...faltan], []);
});
