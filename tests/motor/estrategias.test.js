// Contrato de una estrategia (DISENO §5): se le exige a TODAS las del índice. Una nueva queda probada sin escribir nada.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { crearMundo, avanzarDia, cuadre, serializar, restaurar, huella, ESTRATEGIAS, explicar } from '../../js/motor/motor.js';
import { prepararEstrategias, cargarYo, crearSalida, limpiarSalida } from '../../js/motor/contexto.js';
import { FAMILIAS, PROPIOS_MAX, GENES_COMUNES, MOTIVO_N, IND, MEM_N } from '../../js/motor/contratos.js';
import { valorGen, unidadGen } from '../../js/motor/plantel.js';

const P = { 'mundo.inversores': 40, 'mundo.casillas': 60, 'mundo.empresas': 24, 'mundo.casillasEmpresas': 28 };
const texto = (x, campo, id) => assert.ok(typeof x === 'string' && x.trim().length > 0, `${id}: falta ${campo}`);

test('ids únicos e iguales al nombre del fichero', () => {
  const f = readdirSync(new URL('../../js/motor/estrategias/', import.meta.url)).filter((x) => x.endsWith('.js') && !['INDICE.js', 'comunes.js'].includes(x));
  assert.deepEqual(ESTRATEGIAS.map((e) => `${e.id}.js`).sort(), f.sort());
});

test('valorGen y unidadGen son inversas y no se salen del rango', () => {
  for (const g of [...GENES_COMUNES, ...ESTRATEGIAS.flatMap((e) => e.genes)]) {
    for (const u of [0, 0.001, 0.3, 0.5, 0.77, 0.999999]) {
      const v = valorGen(g, u);
      assert.ok(v >= g.min && v <= g.max && (!g.entero || Number.isInteger(v)), `${g.clave}: ${v}`);
      if (g.entero) assert.equal(valorGen(g, unidadGen(g, v)), v, g.clave);
      else if (g.max > g.min) assert.ok(Math.abs(unidadGen(g, v) - u) < 1e-9, g.clave);
    }
  }
});

test('ctx no enseña lo que ninguna estrategia puede ver', () => {
  const m = crearMundo(P, 1), ctx = prepararEstrategias(m);
  for (const c of ['m', 'econ', 'Vr', 'Vn', 'genes', 'patr', 'pos', 'saldo', 'tmp']) assert.ok(!(c in ctx), c);
  for (const c of ['Vr', 'Vn']) assert.ok(!(c in ctx.macro), c);
  for (const v of Object.values(ctx)) assert.ok(v !== m && v !== m.econ.Vr && v !== m.econ.Vn && v !== m.genes);
});

for (const e of ESTRATEGIAS) {
  test(`${e.id}: textos, genes y tramo de siembra`, () => {
    for (const c of ['nombre', 'descripcion', 'representa']) texto(e[c], c, e.id);
    assert.ok(e.familia in FAMILIAS, `familia ${e.familia}`);
    assert.equal(typeof e.matizable, 'boolean'); assert.equal(typeof e.apalanca, 'boolean');
    assert.ok(Array.isArray(e.genes) && e.genes.length <= PROPIOS_MAX);
    const claves = [...GENES_COMUNES, ...e.genes].map((g) => g.clave);
    assert.equal(new Set(claves).size, claves.length, 'claves repetidas');
    for (const g of e.genes) {
      for (const c of ['clave', 'nombre', 'ayuda']) texto(g[c], `gen ${g.clave}.${c}`, e.id);
      assert.ok(g.min < g.max && ['lineal', 'log'].includes(g.escala) && typeof g.entero === 'boolean', `gen ${g.clave}`);
      if (g.escala === 'log') assert.ok(g.min > 0, `gen ${g.clave}: logarítmico desde 0`);
    }
    const [a, b] = e.periodo;
    assert.ok(a >= 1 && a <= b && b <= 252, 'periodo');
    assert.equal(typeof e.decidir, 'function'); assert.equal(typeof e.explicar, 'function');
  });

  test(`${e.id}: decide pesos válidos, sin tocar nada y sin depender de lo anterior`, () => {
    const m = crearMundo({ ...P, 'mundo.composicion': { [e.id]: 1, mono: 1 } }, 3);
    for (let d = 0; d < 90; d++) avanzarDia(m);
    const ctx = prepararEstrategias(m), s = crearSalida(m.A), otra = crearSalida(m.A);
    const mundo = () => [m.saldo, m.pos, m.precio, m.ind, m.genes, m.coste, m.viva].map((v) => v.slice());
    const antes = mundo();
    for (let i = 0; i < m.N; i++) {
      if (!m.vivo[i] || m.plantel[m.estr[i]] !== e.id) continue;
      const yo = cargarYo(m, i), memoria = yo.mem.slice();
      if (e.vigilar) assert.equal(typeof e.vigilar(ctx, yo), 'boolean');
      yo.mem.set(memoria);
      e.decidir(ctx, cargarYo(m, i), limpiarSalida(s));
      let suma = 0;
      for (let a = 0; a < m.A; a++) {
        const w = s.peso[a];
        assert.ok(w !== w || (w >= 0 && w < 10), `peso[${a}] = ${w}`);
        assert.ok(s.motivo[a] < MOTIVO_N);
        assert.ok(!(w > 0) || a >= m.M || m.viva[a], `quiere la casilla vacía ${a}`);
        if (w === w) suma += w;
      }
      assert.ok(e.apalanca ? suma <= 4 : suma <= 1 + 1e-9, `los pesos suman ${suma}`);
      assert.equal(yo.mem.length, MEM_N); assert.ok(yo.mem.every(Number.isFinite), 'memoria con NaN');
      yo.mem.set(memoria);
      e.decidir(ctx, cargarYo(m, i), limpiarSalida(otra));
      assert.deepEqual(otra, s, 'la misma situación da la misma decisión');
      for (const a of [0, 5, ctx.FONDO_INDICE]) texto(explicar(m, i, a), `explicar(${a})`, e.id);
    }
    assert.deepEqual(mundo(), antes, 'la estrategia ha tocado el mundo');
  });

  test(`${e.id}: un año en marcha cuadra, y guardar a mitad no cambia nada`, () => {
    const nuevo = () => crearMundo({ ...P, 'mundo.composicion': { [e.id]: 3, mono: 1 } }, 12);
    const m = nuevo();
    for (let d = 0; d < 252; d++) { avanzarDia(m); if (d % 7 === 0) assert.deepEqual(cuadre(m).errores, []); }
    let n = nuevo();
    for (let d = 0; d < 130; d++) avanzarDia(n);
    n = restaurar(serializar(n));
    for (let d = 130; d < 252; d++) avanzarDia(n);
    assert.equal(huella(n), huella(m), '¿ctx.comun acumula de un día a otro?');
  });
}

test('mono e indexado hacen lo que dicen', () => {
  const m = crearMundo({ ...P, 'mundo.composicion': { mono: 1, indexado: 1 } }, 2), ctx = prepararEstrategias(m), s = crearSalida(m.A);
  for (let i = 0; i < m.N; i++) {
    if (!m.vivo[i]) continue;
    const e = ESTRATEGIAS.find((x) => x.id === m.plantel[m.estr[i]]), yo = cargarYo(m, i);
    e.decidir(ctx, yo, limpiarSalida(s));
    if (e.id === 'indexado') assert.equal(s.peso[ctx.FONDO_INDICE], 1);
    else assert.equal(s.peso.filter((w) => w > 0).length, Math.min(yo.gc.n, 24));
  }
});

test('momentum elige las que más han subido', () => {
  const m = crearMundo({ ...P, 'mundo.composicion': { momentum: 1 } }, 2), ctx = prepararEstrategias(m), s = crearSalida(m.A);
  const yo = cargarYo(m, 0), e = ESTRATEGIAS.find((x) => x.id === 'momentum');
  yo.acciones.fill(0); yo.gc.n = 3; yo.g[0] = 252;
  e.decidir(ctx, yo, limpiarSalida(s));
  const orden = ctx.ranking(IND.R12_1);
  for (let k = 0; k < ctx.vivas; k++) assert.ok(Math.abs(s.peso[orden[k]] - (k < 3 ? 1 / 3 : 0)) < 1e-12);
});
