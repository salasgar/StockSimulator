// Pruebas de lo que no necesita navegador: formato en español, escalas, reducción de puntos, mapa de mercado y árbol.
// Lo que pinta se prueba en tests/navegador/graficas.humo.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as F from '../../js/ui/formato.js';
import {
  escalaLineal, escalaLog, marcasTiempo, reducirMinMax, indiceCercano, tramoVisible, contarHistograma, formatear,
  pasoRedondo,
} from '../../js/ui/graficas/escalas.js';
import { cuadricular } from '../../js/ui/graficas/mapa.js';
import { disponerArbol } from '../../js/ui/graficas/arbol.js';

const D = ' ';

test('números con punto de miles, coma decimal y signo menos', () => {
  assert.equal(F.numero(1234.5), '1.235');   // automático: sin decimales a partir de 100
  assert.equal(F.numero(12.345), '12,3');
  assert.equal(F.numero(1234.5, 2), '1.234,50');
  assert.equal(F.numero(1234567), '1.234.567');
  assert.equal(F.numero(-0.5), '−0,5');
  assert.equal(F.numero(0), '0');
  assert.equal(F.numero(-0.0000001, 2), '0,00');
  assert.equal(F.numero(3, 0, { signo: true }), '+3');
  assert.equal(F.numero(NaN), '—');
  assert.equal(F.numero(Infinity), '∞');
  assert.equal(F.numero(0.000012), '1,2·10⁻⁵');
});

test('compacto, euros, dinero en céntimos, porcentajes y puntos', () => {
  assert.equal(F.compacto(12345), '12.345');
  assert.equal(F.compacto(123456), `123${D}mil`);
  assert.equal(F.compacto(1234567), `1,23${D}M`);
  assert.equal(F.compacto(2.5e9), `2,5${D}mil M`);
  assert.equal(F.compacto(3e12), `3${D}B`);
  assert.equal(F.euros(1234.5), `1.234,50${D}€`);
  assert.equal(F.euros(2.5e6, { compacto: true }), `2,5${D}M€`);
  assert.equal(F.dinero(123456), `1.234,56${D}€`);
  assert.equal(F.porcentaje(0.125), `12,5${D}%`);
  assert.equal(F.porcentaje(-0.031, { signo: true }), `−3,1${D}%`);
  assert.equal(F.porcentaje(0.031, { signo: true }), `+3,1${D}%`);
  assert.equal(F.porcentaje(2.5), `250${D}%`);
  assert.equal(F.puntos(0.015), `1,5${D}p.${D}p.`);
  assert.equal(F.veces(15.24), '15,2×');
});

test('fechas simuladas: 252 sesiones al año, 21 al mes', () => {
  assert.deepEqual(F.partesFecha(0), { anio: 1, mes: 0, dia: 1, sesionMes: 0, sesionAnio: 0 });
  assert.equal(F.fecha(0), '1 de enero del año 1');
  assert.equal(F.fecha(252), '1 de enero del año 2');
  assert.equal(F.fecha(22 * 252 + 2 * 21 + 9), '14 de marzo del año 23');
  assert.equal(F.fechaCorta(21), '1 feb. año 1');
  assert.equal(F.mesAnio(251), 'dic. año 1');
  assert.equal(F.anio(5000), 'año 20');
  // Todo día cae dentro de su mes y crece dentro del mes.
  for (let s = 0; s < 252; s++) {
    const p = F.partesFecha(s);
    assert.ok(p.dia >= 1 && p.dia <= 31);
    if (p.sesionMes) assert.ok(p.dia > F.partesFecha(s - 1).dia);
  }
  assert.equal(F.duracion(1), '1 sesión');
  assert.equal(F.duracion(42), '2 meses');
  assert.equal(F.duracion(252 + 63), '1 año y 3 meses');
  assert.equal(F.duracion(504), '2 años');
});

test('escala lineal: marcas redondas que cubren los datos', () => {
  const e = escalaLineal(3.2, 97.1, 5);
  assert.ok(e.min <= 3.2 && e.max >= 97.1);
  assert.deepEqual(e.marcas, [0, 20, 40, 60, 80, 100]);
  const c = escalaLineal(5, 9, 4, { cero: true });
  assert.equal(c.min, 0);
  const plano = escalaLineal(7, 7, 5);
  assert.ok(plano.max > plano.min);
  assert.equal(pasoRedondo(0, 1, 4), 0.25);
  for (const m of escalaLineal(0.1, 0.3, 5).marcas) assert.equal(String(m).length <= 4, true);   // sin 0,30000000004
});

test('escala logarítmica: potencias de 10 con varias décadas, marcas lineales con menos de una', () => {
  const e = escalaLog(1, 10000, 6);
  assert.ok(e.marcas.includes(10) && e.marcas.includes(1000));
  assert.ok(e.marcas.every(m => m > 0));
  const corta = escalaLog(95, 140, 5);
  assert.ok(corta.marcas.length >= 2 && corta.marcas.every(m => m >= corta.min && m <= corta.max));
});

test('marcas de tiempo: años, meses o días según el tramo, sin pasarse del objetivo', () => {
  const largo = marcasTiempo(0, 252 * 40, 6);
  assert.ok(largo.length <= 6 && largo.every(m => /^año \d+$/.test(m.texto)));
  const anio = marcasTiempo(252 * 3, 252 * 4, 6);
  assert.ok(anio.some(m => m.texto === 'año 4' && m.mayor));
  assert.ok(anio.some(m => /\./.test(m.texto)));   // «abr.», «jul.»…
  const semanas = marcasTiempo(100, 130, 8);
  assert.ok(semanas.length >= 2 && semanas.length <= 8);
});

test('reducción mínimo-máximo: conserva picos y el primer y último punto, y acota los puntos por píxel', () => {
  const n = 50000;
  const xs = Float64Array.from({ length: n }, (_, i) => i);
  const ys = Float64Array.from({ length: n }, (_, i) => Math.sin(i / 50));
  ys[12345] = 99; ys[23456] = -99; ys[30000] = NaN;
  const ancho = 500;
  const idx = reducirMinMax(xs, ys, 0, n - 1, x => (x / n) * ancho);
  assert.ok(idx.length <= 4 * (ancho + 2) + 3, `${idx.length} índices`);
  const set = new Set(idx);
  assert.ok(set.has(12345) && set.has(23456) && set.has(30000) && set.has(0) && set.has(n - 1));
  for (let k = 1; k < idx.length; k++) assert.ok(idx[k] > idx[k - 1], 'en orden');
  // Con pocos puntos por columna, no se pierde ninguno.
  assert.equal(reducirMinMax(xs, ys, 0, 99, x => x).length, 100);
});

test('búsquedas en el eje X', () => {
  const xs = [0, 5, 10, 15, 20];
  assert.equal(indiceCercano(xs, 7), 1);
  assert.equal(indiceCercano(xs, 8), 2);
  assert.equal(indiceCercano(xs, -3), 0);
  assert.equal(indiceCercano(xs, 99), 4);
  assert.equal(indiceCercano([], 1), -1);
  assert.deepEqual(tramoVisible(xs, 6, 14), [1, 3]);
});

test('histograma: cuenta todo y da media y desviación', () => {
  const v = [1, 2, 2, 3, 3, 3, 4, 4, 5, NaN];
  const h = contarHistograma(v, 5);
  assert.equal(h.n, 9);
  assert.equal([...h.cuentas].reduce((a, b) => a + b, 0), 9);
  assert.equal(h.media, 3);
  assert.ok(Math.abs(h.desv - Math.sqrt(1.5)) < 1e-12);
  assert.equal(h.bordes.length, 6);
});

test('formato de las etiquetas de los ejes según el panel', () => {
  assert.equal(formatear(0.05, 'porcentaje', 0.025), `5,0${D}%`);
  assert.equal(formatear(0.05, 'variacion', 0.05), `+5${D}%`);
  assert.equal(formatear(500000, 'dinero', 50000), `5.000${D}€`);
  assert.equal(formatear(123456, 'dinero'), `1.234,56${D}€`);
  assert.equal(formatear(2.5e6, 'numero'), `2,5${D}M`);
  assert.equal(formatear(1500, 'numero', 500), '1.500');
  assert.equal(formatear(NaN, 'dinero'), '—');
  assert.equal(formatear(3, v => `[${v}]`), '[3]');
});

test('mapa de mercado: áreas proporcionales, dentro del rectángulo y sin solaparse', () => {
  const valores = [500, 300, 120, 80, 60, 30, 10, 0, 5];
  const r = { x: 10, y: 20, w: 300, h: 200 };
  const cs = cuadricular(valores, r);
  const total = valores.reduce((a, b) => a + b, 0);
  cs.forEach((c, i) => {
    assert.ok(Math.abs(c.w * c.h - (valores[i] / total) * r.w * r.h) < 1e-6, `área ${i}`);
    assert.ok(c.x >= r.x - 1e-9 && c.y >= r.y - 1e-9 && c.x + c.w <= r.x + r.w + 1e-6 && c.y + c.h <= r.y + r.h + 1e-6);
  });
  for (let i = 0; i < cs.length; i++) for (let j = i + 1; j < cs.length; j++) {
    const a = cs[i], b = cs[j];
    const solape = Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
    assert.ok(solape < 1e-6, `${i} y ${j} se solapan`);
  }
  // Los grandes salen razonablemente cuadrados.
  assert.ok(Math.max(cs[0].w / cs[0].h, cs[0].h / cs[0].w) < 3);
});

test('árbol: preorden con las hijas bajo su madre y ramas extinguidas plegadas', () => {
  const nodos = [
    { id: 1, padre: null, nace: 0, muere: null },
    { id: 2, padre: 1, nace: 50, muere: 80 },      // muerta, con descendencia muerta: se pliega
    { id: 3, padre: 2, nace: 60, muere: 70 },
    { id: 4, padre: 1, nace: 100, muere: null },
    { id: 5, padre: 4, nace: 120, muere: null },
    { id: 6, padre: null, nace: 0, muere: 30 },
  ];
  const { items, filas } = disponerArbol(nodos);
  assert.deepEqual(items.map(i => i.nodo.id), [1, 2, 4, 5, 6]);
  assert.equal(filas, 5);
  assert.equal(items[1].plegados, 1);
  assert.equal(items[3].filaPadre, 2);
  const todo = disponerArbol(nodos, { plegar: false });
  assert.deepEqual(todo.items.map(i => i.nodo.id), [1, 2, 3, 4, 5, 6]);
  // Miles de generaciones no revientan la pila.
  const cadena = Array.from({ length: 20000 }, (_, i) => ({ id: i, padre: i ? i - 1 : null, nace: i, muere: null }));
  assert.equal(disponerArbol(cadena).filas, 20000);
});
