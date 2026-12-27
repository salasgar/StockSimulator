// Estrategias 1 a 13 del catálogo, cada una con un caso resuelto a mano: un mercado de juguete de 4 empresas escrito aquí
// mismo, un inversor y lo que tiene que querer comprar (peso > 0), vender (0) o no tocar (NaN).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ESTRATEGIAS } from '../../js/motor/motor.js';
import { IND, IND_N, MEM_N, MOTIVO, GENES_COMUNES } from '../../js/motor/contratos.js';
import { crearSalida, limpiarSalida } from '../../js/motor/contexto.js';

const M = 4, A = 6, FONDO = 4, x = NaN;
const E = Object.fromEntries(ESTRATEGIAS.map((e) => [e.id, e]));

/** ctx de juguete. datos: { PER: [a, b, c, d] }. sorteos: lo que devolverán uniforme() y entero(), en orden. */
function mercado(datos = {}, { sorteos = [], ...mas } = {}) {
  const ind = new Float64Array(A * IND_N).fill(NaN);
  for (const [k, v] of Object.entries(datos)) v.forEach((y, a) => { ind[a * IND_N + IND[k]] = y; });
  const sacar = () => { assert.ok(sorteos.length, 'sorteo de más'); return sorteos.shift(); };
  return {
    dia: 100, M, A, FONDO_INDICE: FONDO, FONDO_EQUI: 5, vivas: M, viva: [1, 1, 1, 1], precio: [1000, 1000, 1000, 1000, 1000, 1000],
    nombre: ['Alfa', 'Beta', 'Gamma', 'Delta', 'Índice', 'Iguales'], macro: { i: 0.03, iNeutral: 0.03 },
    puntos: new Float64Array(A), lista: new Int32Array(A), uniforme: sacar, entero: sacar, dato: (a, k) => ind[a * IND_N + k],
    z: (k) => [0, 1, 2, 3, 4, 5].map((a) => ind[a * IND_N + k] || 0),
    ...mas,
  };
}

/** Inversor de juguete con 100 000 céntimos: acciones { activo: cuántas }, a 1000 céntimos, sin colchón. */
function inversor(g = [], acciones = {}, { n = 2, reserva = 0, patrimonio = 100000 } = {}) {
  const yo = { patrimonio, reserva, caja: patrimonio, edad: 0, g, gc: Object.fromEntries(GENES_COMUNES.map((q) => [q.clave, 0])), mem: new Float32Array(MEM_N),
    acciones: new Float64Array(A), peso: new Float64Array(A), coste: new Float64Array(A), maxCompra: new Float64Array(A) };
  yo.gc.n = n;
  for (const [a, q] of Object.entries(acciones)) {
    yo.acciones[a] = q; yo.peso[a] = q * 1000 / patrimonio; yo.coste[a] = 1000; yo.maxCompra[a] = 1000; yo.caja -= q * 1000;
  }
  return yo;
}

function decide(id, ctx, yo) {
  const s = limpiarSalida(crearSalida(A));
  E[id].decidir(ctx, yo, s);
  return s;
}
function quiere(salida, pesos) {
  pesos.forEach((w, a) => {
    const y = salida.peso[a];
    assert.ok(w !== w ? y !== y : Math.abs(y - w) < 1e-9, `activo ${a}: peso ${y}, se esperaba ${w}`);
  });
}

test('mono: cambia una empresa por otra distinta, al azar', () => {
  // tiene Alfa y Beta; rotación 1: sale la primera (Alfa); el sorteo vuelve a sacar Alfa, que no vale, y después Delta
  const yo = inversor([1], { 0: 10, 1: 10 });
  quiere(decide('mono', mercado({}, { sorteos: [0.5, 0, 0, 3] }), yo), [0, 0.5, 0, 0.5, 0, 0]);
});

test('comprar y mantener: monta su cartera una vez y luego solo reinvierte en la que menos pesa', () => {
  // pesos en el índice 0,4 0,3 0,2 0,1; sorteos 0,5 → Beta (0,4 < 0,5 ≤ 0,7); 0,1 sobre lo que queda (0,7) → Alfa
  const ctx = mercado({ PESO: [0.4, 0.3, 0.2, 0.1] }, { sorteos: [0.5, 0.1] });
  const yo = inversor([], { 2: 10, 3: 10 });
  quiere(decide('comprar-mantener', ctx, yo), [0.5, 0.5, 0, 0, x, x]);
  const despues = inversor([], { 0: 40, 1: 30 });
  despues.mem.set(yo.mem);
  quiere(decide('comprar-mantener', ctx, despues), [x, 1, x, x, x, x]);
});

test('indexado: todo al fondo índice', () => {
  quiere(decide('indexado', mercado(), inversor([], { 0: 10 })), [0, 0, 0, 0, 1, 0]);
});

test('aportación periódica: cada mes una parte igual del plan, y lo nuevo abre otro', () => {
  // 100 000 en efectivo, 4 meses → 25 000 al mes
  const yo = inversor([4]);
  quiere(decide('aportacion', mercado(), yo), [x, x, x, x, 0.25, x]);
  // un mes después: ya tiene 25 participaciones y 75 000 en efectivo → otras 25 000
  const mes = inversor([4], { 4: 25 });
  mes.mem.set(yo.mem);
  quiere(decide('aportacion', mercado({}, { dia: 121 }), mes), [x, x, x, x, 0.5, x]);
  // antes de que pase un mes no hace nada
  quiere(decide('aportacion', mercado({}, { dia: 130 }), mes), [x, x, x, x, x, x]);
  // al mes siguiente llegan 8000 de más (plan nuevo de 2000 al mes): compra 25 000 + 2000 sobre las 50 000 que ya tiene
  const rico = inversor([4], { 4: 50 }, { patrimonio: 108000 });
  rico.mem.set(mes.mem);
  quiere(decide('aportacion', mercado({}, { dia: 142 }), rico), [x, x, x, x, (50000 + 27000) / 108000, x]);
});

test('60/40: pide siempre su reparto, dice cuánto puede desviarse, y sube si el tipo está bajo', () => {
  const genes = [0.6, 0.05, 0];
  assert.equal(ESTRATEGIAS.find((e) => e.id === 'sesenta-cuarenta').tolerancia(inversor(genes)), 0.05);     // la aplica la ejecución: tests/mercado/ordenes.test.js
  quiere(decide('sesenta-cuarenta', mercado(), inversor(genes, { 4: 70 })), [0, 0, 0, 0, 0.6, 0]);
  // tipo 2 puntos bajo el neutral y busca 0,05 por punto: quiere 0,7
  const bajo = mercado({}, { macro: { i: 0.01, iNeutral: 0.03 } });
  quiere(decide('sesenta-cuarenta', bajo, inversor([0.6, 0.05, 0.05], { 4: 60 })), [0, 0, 0, 0, 0.7, 0]);
});

test('FOMO: con la bolsa disparada compra lo que más sube, y vende lo que cae', () => {
  const r = [0.3, 0.1, 0.2, -0.1, 0.2, 0];
  const ctx = mercado({ VOL252: [0.01, 0.01, 0.01, 0.01, 0.01, 0.01] }, { sorteos: [0], rentabilidad: (a) => r[a] });
  const yo = inversor([25, 1, 0.1], { 3: 10 });
  yo.maxCompra[3] = 1200;                               // Delta: de 1200 a 1000, un 17 % menos (miedo 10 %)
  const s = decide('fomo', ctx, yo);
  quiere(s, [0.5, x, 0.5, 0, x, x]);
  assert.equal(s.motivo[3], MOTIVO.STOP);
  // si el sorteo no sale, no compra nada
  const quieto = inversor([25, 1, 0.1], { 1: 10 });
  quiere(decide('fomo', mercado({ VOL252: [0.01, 0.01, 0.01, 0.01, 0.01] }, { sorteos: [0.99], rentabilidad: () => 0.01 }), quieto), [x, x, x, x, x, x]);
});

test('momentum: las que más subieron, y mantiene las que sigan arriba', () => {
  const r = [0.1, 0.4, 0.3, 0.2];
  const ctx = mercado({}, { rentabilidad: (a) => r[a] });
  quiere(decide('momentum', ctx, inversor([252], {}, { n: 1 })), [0, 1, 0, 0, 0, 0]);
  quiere(decide('momentum', ctx, inversor([252], { 2: 10 }, { n: 1 })), [0, 0, 1, 0, 0, 0]);   // 2.ª de 2n: se queda
});

test('medias móviles: tiene las suyas que van al alza; la parte de las otras, en efectivo', () => {
  const corta = [110, 101, 120, 90], media = (a, h) => (h === 20 ? corta[a] : 100);
  const yo = inversor([20, 200, 0.02], { 2: 10 });
  yo.mem[0] = 0b0011;                                   // sigue a Alfa y Beta
  quiere(decide('medias-moviles', mercado({}, { media }), yo), [0.5, 0, 0, 0, 0, 0]);
});

test('PER: compra las baratas, aguanta hasta el PER de venta', () => {
  const ctx = mercado({ PER: [8, 25, 15, Infinity] });
  // compra por debajo de 10, vende por encima de 20. Gamma (15) es suya: la guarda; Beta (25) y Delta (pérdidas) se venden
  const yo = inversor([10, 2], { 1: 10, 2: 10, 3: 10 });
  yo.mem[0] = 0b1110;
  quiere(decide('per', ctx, yo), [0.5, 0, 0.5, 0, 0, 0]);
  // lo heredado que no compraría hoy, fuera
  quiere(decide('per', ctx, inversor([10, 2], { 2: 10 })), [1, 0, 0, 0, 0, 0]);     // solo una cumple: el dinero no se queda parado
});

test('esperar la caída: compra lo desplomado y vende al ganar su objetivo', () => {
  const ctx = mercado({ CAIDA252: [0.5, 0.4, 0.05, 0.35] }, { precio: [1000, 1000, 1300, 1000, 1000, 1000] });
  quiere(decide('esperar-caida', ctx, inversor([0.3, 0.2])), [0.5, 0.5, 0, 0, 0, 0]);
  const yo = inversor([0.3, 0.2], { 2: 10 });            // Gamma la compró a 1000 y vale 1300: ganó más del 20 %
  yo.mem[0] = 0b0100;
  quiere(decide('esperar-caida', ctx, yo), [0.5, 0.5, 0, 0, 0, 0]);
  const espera = inversor([0.3, 0.5], { 2: 10 });        // busca un 50 %: la guarda sin tocarla
  espera.mem[0] = 0b0100;
  quiere(decide('esperar-caida', ctx, espera), [0.5, 0, x, 0, 0, 0]);
});

test('valor intrínseco: fórmula de Graham, compra con margen y vende al superarla', () => {
  // BPA = BPA10 = 100, g5 = 0, Y = 3 + 1,4 = 4,4 → vale 100 · 8,5 · 4,4 / 4,4 = 850 céntimos
  const ctx = mercado({ BPA: [100, 100, 100, -10], BPA10: [100, 100, 100, -10], G5: [0, 0, 0, 0] }, { precio: [600, 800, 900, 500, 1000, 1000] });
  const yo = inversor([0.2, 5, 1.4], { 1: 10, 2: 10, 3: 10 });
  yo.mem[0] = 0b1110;
  // Alfa a 600 < 0,8 · 850: compra. Beta a 800: la guarda. Gamma a 900 y Delta (pérdidas): vende
  quiere(decide('valor-intrinseco', ctx, yo), [0.5, 0.5, 0, 0, 0, 0]);
});

test('growth: las que más crecen a precio razonable; vende las que dejan de crecer', () => {
  // PEG = PER / (100 · g5): Alfa 20/20 = 1; Beta 90/30 = 3 (cara); Gamma 10/10 = 1; Delta crece un 1 %
  const ctx = mercado({ PER: [20, 90, 10, 10], G5: [0.2, 0.3, 0.1, 0.01] });
  const yo = inversor([2, 0.05], { 3: 10 });
  yo.mem[0] = 0b1000;
  quiere(decide('growth', ctx, yo), [0.5, 0, 0.5, 0, 0, 0]);
});

test('dividendos: el mayor dividendo entre los que no lo recortan; vende si lo recortan', () => {
  // Alfa: 8 %, pero reparte el 90 %. Beta: 5 %, 6 años. Gamma: 6 %, solo 2 años. Delta: recortado
  const ctx = mercado({ DIV: [0.08, 0.05, 0.06, 0.07], DPA: [90, 50, 60, 70], BPA: [100, 100, 100, 100], ANOS_SIN_RECORTE: [9, 6, 2, 0] });
  const yo = inversor([5, 0.8], { 3: 10 });
  yo.mem[0] = 0b1000;
  quiere(decide('dividendos', ctx, yo), [0, 1, 0, 0, 0, 0]);
});
