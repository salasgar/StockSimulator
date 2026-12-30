// Las seis estrategias de oro y plata: un caso a mano por cada una. Se parte de un mercado con metales y se ponen a mano sus señales.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crearMundo, avanzarDia, serializar, restaurar, cuadre, ESTRATEGIAS, composicionPorDefecto } from '../../js/motor/motor.js';
import { prepararEstrategias, cargarYo, crearSalida, limpiarSalida } from '../../js/motor/contexto.js';
import { IND, IND_N } from '../../js/motor/contratos.js';

const SEIS = ['oro-fijo', 'permanente', 'refugio', 'oro-plata', 'metales-tendencia', 'tipos-reales'];
const MUNDO = { 'metales.activo': true, 'evolucion.rodaje': 1, 'mundo.inversores': 200, 'mundo.casillas': 400,
  'mundo.composicion': Object.fromEntries([...SEIS, 'mono', 'indexado'].map((id) => [id, 1])) };
const cerca = (x, y, margen = 1e-9) => assert.ok(Math.abs(x - y) <= margen, `${x} no es ${y}`);

let guardado = null;
function caso(id, genes = [], opciones = {}) {
  if (!guardado) { const m = crearMundo(MUNDO, 7); while (m.dia < 300) avanzarDia(m); guardado = serializar(m); }
  const m = restaurar(guardado.slice(0)), e = ESTRATEGIAS.find((x) => x.id === id);
  let i = 0;
  while (!(m.vivo[i] && m.plantel[m.estr[i]] === id)) i++;
  const ctx = prepararEstrategias(m), yo = cargarYo(m, i), s = crearSalida(m.A);
  yo.acciones.fill(0); yo.peso.fill(0); yo.mem.fill(0);
  genes.forEach((v, k) => { yo.g[k] = v; });
  const poner = (k, a, x) => { m.ind[a * IND_N + k] = x; };
  const pesos = () => { e.decidir(ctx, yo, limpiarSalida(s)); return Object.fromEntries([...s.peso].map((w, a) => [a, w]).filter(([, w]) => w !== 0)); };
  return { m, e, ctx, yo, s, poner, pesos, F: ctx.FONDO_INDICE, ORO: ctx.ORO, PLATA: ctx.PLATA };
}

test('solo se siembran con los metales encendidos', () => {
  const sin = composicionPorDefecto(false), con = composicionPorDefecto({ metales: true });
  for (const id of SEIS) { assert.ok(!(id in sin), id); assert.equal(con[id], 1, id); }
  assert.equal(ESTRATEGIAS.filter((e) => e.metales).length, SEIS.length);
  for (const id of SEIS) { const e = ESTRATEGIAS.find((x) => x.id === id); assert.ok(e.porDefecto === false && e.matizable === false && e.fijaExposicion && !e.apalanca && e.tolerancia, id); }
});

test('siempre algo de oro: fondo 1 − parte y oro parte', () => {
  const c = caso('oro-fijo', [0.2, 0.05]);
  const p = c.pesos();
  cerca(p[c.F], 0.8); cerca(p[c.ORO], 0.2); assert.equal(Object.keys(p).length, 2);
  assert.equal(c.e.tolerancia(c.yo), 0.05);
  assert.match(c.e.explicar(c.ctx, c.yo, c.ORO), /20 % de su dinero en oro/);
});

test('cartera permanente: 25 % fondo, 25 % oro y el resto en efectivo', () => {
  const c = caso('permanente', [0.1]);
  const p = c.pesos();
  cerca(p[c.F], 0.25); cerca(p[c.ORO], 0.25); assert.equal(Object.keys(p).length, 2);
  assert.equal(c.e.tolerancia(c.yo), 0.1);
  assert.match(c.e.explicar(c.ctx, c.yo, c.ORO), /cuatro partes/);
});

test('refugio: entra con la caída o con los nervios y sale solo cuando se calma', () => {
  const c = caso('refugio', [0.15, 2, 0.6]);
  const f = (caida, v21, v252) => { c.poner(IND.CAIDA252, c.F, caida); c.poner(IND.VOL21, c.F, v21); c.poner(IND.VOL252, c.F, v252); };
  f(0.05, 0.01, 0.01);
  let p = c.pesos(); cerca(p[c.F], 1); assert.equal(c.yo.mem[0], 0);
  f(0.2, 0.01, 0.01);
  p = c.pesos(); cerca(p[c.F], 0.4); cerca(p[c.ORO], 0.6); assert.equal(c.yo.mem[0], 1);
  f(0.1, 0.01, 0.01);   // caída entre la mitad y el umbral: se queda
  p = c.pesos(); cerca(p[c.ORO], 0.6);
  f(0.05, 0.02, 0.01);  // calmado por caída, pero nervios 2 ≥ 1: se queda
  p = c.pesos(); cerca(p[c.ORO], 0.6);
  f(0.05, 0.009, 0.01);
  p = c.pesos(); cerca(p[c.F], 1); assert.equal(c.yo.mem[0], 0);
  f(0.01, 0.03, 0.01);  // nervios 3 > 2: entra sin caída
  p = c.pesos(); cerca(p[c.ORO], 0.6);
  assert.match(c.e.explicar(c.ctx, c.yo, c.ORO), /miedo/);
});

test('oro/plata: peso continuo según la z de la relación', () => {
  const c = caso('oro-plata', [0.4, 252, 1]);
  const { m, ORO, PLATA, F } = c, n = 300;
  const o = m.hist.cierre, H = 1300, ko = ORO * 2 * H + m.hist.k, kp = PLATA * 2 * H + m.hist.k;
  // relación constante = 50 salvo hoy: z enorme, así que toda la plata o todo el oro según el signo
  for (let q = 0; q < n; q++) for (const b of [0, H]) { o[ko + b - q] = 5000; o[kp + b - q] = 100; }
  for (let q = 0; q < n; q++) { const x = q % 2 ? 1 : -1; for (const b of [0, H]) { o[ko + b - q] = 5000 * (1 + 0.01 * x); } }
  for (const b of [0, H]) o[ko + b] = 5000 * 1.5;       // oro caro hoy frente a la plata
  let p = c.pesos();
  cerca(p[F], 0.6); cerca(p[PLATA], 0.4); assert.ok(p[ORO] === undefined, 'todo el metal en la plata');
  for (const b of [0, H]) o[ko + b] = 5000 * 0.5;       // oro barato
  p = c.pesos();
  cerca(p[ORO], 0.4); assert.ok(p[PLATA] === undefined);
  for (const b of [0, H]) o[ko + b] = 5000 * (1 + 0.01);  // dentro de lo normal: casi a partes iguales
  p = c.pesos();
  assert.ok(Math.abs(p[ORO] - p[PLATA]) < 0.4 && p[ORO] > 0 && p[PLATA] > 0);
  cerca(p[ORO] + p[PLATA], 0.4);
  assert.match(c.e.explicar(c.ctx, c.yo, PLATA), /relación oro\/plata/);
});

test('oro/plata con un solo metal: todo en él', () => {
  const m = crearMundo({ ...MUNDO, 'metales.oro': false, 'mundo.composicion': { 'oro-plata': 1, mono: 1 } }, 3);
  while (m.dia < 40) avanzarDia(m);
  const e = ESTRATEGIAS.find((x) => x.id === 'oro-plata');
  let i = 0; while (!(m.vivo[i] && m.plantel[m.estr[i]] === 'oro-plata')) i++;
  const ctx = prepararEstrategias(m), yo = cargarYo(m, i), s = crearSalida(m.A);
  yo.g[0] = 0.3; yo.g[1] = 252; yo.g[2] = 1;
  assert.equal(ctx.ORO, -1);
  e.decidir(ctx, yo, limpiarSalida(s));
  cerca(s.peso[ctx.PLATA], 0.3); cerca(s.peso[ctx.FONDO_INDICE], 0.7);
});

test('con el oro apagado, la parte de oro queda en efectivo: el fondo no cambia (refugio y tipos reales)', () => {
  const m = crearMundo({ ...MUNDO, 'metales.oro': false }, 3);
  while (m.dia < 40) avanzarDia(m);
  const ctx = prepararEstrategias(m), s = crearSalida(m.A);
  assert.equal(ctx.ORO, -1);
  const yoDe = (id) => { let i = 0; while (!(m.vivo[i] && m.plantel[m.estr[i]] === id)) i++; return cargarYo(m, i); };
  const refugio = ESTRATEGIAS.find((x) => x.id === 'refugio'), r = yoDe('refugio');
  r.g[0] = 0.1; r.g[1] = 2; r.g[2] = 0.6; r.mem[0] = 1;
  m.ind[ctx.FONDO_INDICE * IND_N + IND.CAIDA252] = 0.08;
  refugio.decidir(ctx, r, limpiarSalida(s));
  cerca(s.peso[ctx.FONDO_INDICE], 0.4); assert.equal(r.mem[0], 1);
  const tipos = ESTRATEGIAS.find((x) => x.id === 'tipos-reales'), t = yoDe('tipos-reales');
  t.g[0] = 0.4; t.g[1] = 1; t.g[2] = 0.01;        // umbral muy alto: quiere todo su oro
  tipos.decidir(ctx, t, limpiarSalida(s));
  cerca(s.peso[ctx.FONDO_INDICE], 0.6);
});

test('persigue a los metales: reparte entre los que suben; el fondo, fijo', () => {
  const c = caso('metales-tendencia', [63, 0.5]);
  const { m, ORO, PLATA, F } = c, H = 1300, mover = (a, factor) => { const k = a * 2 * H + m.hist.k; for (const b of [0, H]) { m.hist.cierre[k + b] = m.hist.cierre[k + b - 63] * factor; } };
  mover(ORO, 1.2); mover(PLATA, 1.1);
  let p = c.pesos(); cerca(p[F], 0.5); cerca(p[ORO], 0.25); cerca(p[PLATA], 0.25);
  mover(PLATA, 0.9);
  p = c.pesos(); cerca(p[F], 0.5); cerca(p[ORO], 0.5); assert.ok(p[PLATA] === undefined);
  mover(ORO, 0.8);
  p = c.pesos(); cerca(p[F], 0.5); assert.equal(Object.keys(p).length, 1, 'ninguno sube: esa parte en efectivo');
});

test('tipos reales: más oro cuanto más bajo el tipo real', () => {
  const c = caso('tipos-reales', [0.4, 0.02, 0.01]);
  const { m, ORO, F } = c;
  m.macro.iL = 0.04; m.macro.pi = 0.01;       // rr = 3 % ≥ umbral
  let p = c.pesos(); cerca(p[F], 1); assert.ok(p[ORO] === undefined);
  m.macro.iL = 0.025; m.macro.pi = 0.01;      // rr = 1,5 %: medio camino
  p = c.pesos(); cerca(p[ORO], 0.2); cerca(p[F], 0.8);
  m.macro.iL = 0.0; m.macro.pi = 0.02;        // rr = −2 %: tope
  p = c.pesos(); cerca(p[ORO], 0.4); cerca(p[F], 0.6);
  assert.match(c.e.explicar(c.ctx, c.yo, ORO), /oro/);
});

test('con las seis, el dinero y el metal cuadran 3 años', () => {
  const m = crearMundo({ ...MUNDO, 'mundo.composicion': composicionPorDefecto({ metales: true }) }, 11);
  for (let d = 0; d < 756; d++) { avanzarDia(m); if (d % 63 === 0) assert.ok(cuadre(m).ok, `día ${m.dia}`); }
  assert.ok(cuadre(m).ok);
});
