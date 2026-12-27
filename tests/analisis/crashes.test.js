import { test } from 'node:test';
import assert from 'node:assert/strict';
import { detectarCrashes, fasesBajistas, caidasDesdeMaximo, caidaMaxima, desplomes, detectarCaidas } from '../../js/motor/analisis/crashes.js';
import { explicarCrash, descomponer, vendedores, detonante, estado } from '../../js/motor/analisis/explicar.js';
import { episodios, analizarBurbujas, subidasBruscas } from '../../js/motor/analisis/burbujas.js';
import { exp } from '../../js/motor/mates.js';
import { poligonal, paseo, entrada, cte } from './series.js';

const cerca = (x, y, tol, que = '') => assert.ok(Math.abs(x - y) <= tol, `${que}: ${x}, se esperaba ${y} ± ${tol}`);
/** Sube a 100 en el día 300, cae a 65 en 30 sesiones y se recupera despacio. */
const CAIDA = poligonal([0, 80], [300, 100], [330, 65], [600, 105], [900, 120]);

test('un crash sembrado: fechas, profundidad y recuperación', () => {
  const l = detectarCrashes(CAIDA);
  assert.equal(l.length, 1);
  const [c] = l;
  assert.deepEqual([c.pico, c.suelo, c.duracion, c.abierto], [300, 330, 30, false]); cerca(c.caida, -0.35, 1e-12);
  assert.equal(c.apertura, 318, '100 − 18·35/30 = 79'); assert.equal(c.recuperacion, 567, 'vuelve a 100'); assert.ok(CAIDA[c.cierre] >= 82.5 && CAIDA[c.cierre - 1] < 82.5);
});
test('caer un 20 % justo cuenta; un 19,9 %, no; y en 43 sesiones, tampoco', () => {
  assert.equal(detectarCrashes(poligonal([0, 100], [42, 80], [100, 100])).length, 1);
  assert.equal(detectarCrashes(poligonal([0, 100], [42, 80.1], [100, 100])).length, 0);
  assert.equal(detectarCrashes(poligonal([0, 100], [43, 80], [100, 100])).length, 0);
  const lenta = poligonal([0, 100], [400, 60], [800, 110]);
  assert.equal(detectarCrashes(lenta).length, 0); assert.deepEqual(fasesBajistas(lenta).map((x) => [x.pico, x.suelo]), [[0, 400]]);
});
test('una caída en dos escalones es un solo crash; recuperarse y volver a caer son dos', () => {
  const uno = detectarCrashes(poligonal([0, 100], [20, 75], [40, 80], [60, 60], [300, 120]));
  assert.equal(uno.length, 1); assert.equal(uno[0].suelo, 60); cerca(uno[0].caida, -0.4, 1e-12);
  const dos = detectarCrashes(poligonal([0, 100], [20, 70], [60, 95], [80, 70], [300, 120]));
  assert.deepEqual(dos.map((c) => [c.pico, c.suelo]), [[0, 20], [60, 80]]);
  assert.equal(detectarCrashes(poligonal([0, 100], [10, 60], [20, 80.5], [300, 81])).length, 1, 'al cerrarse en plena remontada no se vuelve a abrir por el pico viejo');
});
test('tras 126 sesiones sin mínimos se cierra, y uno a medias queda abierto', () => {
  const [c] = detectarCrashes(poligonal([0, 100], [20, 70], [400, 72]));
  assert.equal(c.cierre, 146); assert.equal(c.recuperacion, null); assert.equal(c.abierto, false);
  assert.equal(detectarCrashes(poligonal([0, 100], [20, 70]))[0].abierto, true);
});
test('fases, hundimientos, caída máxima y desplomes', () => {
  const p = poligonal([0, 100], [100, 45], [200, 90], [300, 60], [500, 110], [600, 85], [700, 120]);
  assert.deepEqual(fasesBajistas(p).map((x) => [x.pico, x.suelo]), [[0, 100], [200, 300], [500, 600]]);
  assert.deepEqual(caidasDesdeMaximo(p, 0.5).map((x) => [x.pico, x.suelo]), [[0, 100]], 'desde el máximo histórico es una sola'); assert.equal(caidasDesdeMaximo(p, 0.2).length, 2);
  const m = caidaMaxima(p); cerca(m.caida, -0.55, 1e-12); assert.equal(m.suelo, 100);
  assert.deepEqual(desplomes([100, 93, 100, 93.1]).map((x) => x.dia), [1]);
  assert.equal(caidaMaxima([1, 2, 3]).caida, 0);
});
test('sectores: solo cuenta lo que no es un crash de toda la bolsa', () => {
  const quieta = cte(901, 100), c = detectarCaidas(entrada(CAIDA, { sectores: { salud: CAIDA, energia: poligonal([0, 100], [700, 100], [720, 70], [900, 100]) } }));
  assert.equal(c.crashes.length, 1); assert.deepEqual(c.sectoriales.map((x) => x.sector), ['energia']);
  assert.deepEqual(detectarCaidas(entrada(quieta, { sectores: { salud: CAIDA } })).sectoriales.map((x) => x.sector), ['salud']);
});
test('huecos sin dato no rompen el detector', () => {
  const p = CAIDA.slice(); p[310] = NaN; p[0] = NaN;
  assert.deepEqual(detectarCrashes(p).map((c) => [c.pico, c.suelo]), [[300, 330]]);
});

const [CRASH] = detectarCrashes(CAIDA), n = CAIDA.length, cap = Float64Array.from(CAIDA, (x) => x * 1e6);
test('φ: 1 si el valor cae lo mismo que el precio, 0 si no cambia, y el reparto suma', () => {
  const f = (valorR, valorN = valorR) => descomponer(entrada(CAIDA, { valorR, valorN }), 300, 330);
  cerca(f(cap).phi, 1, 1e-9); assert.equal(f(cap).clase, 'economica'); cerca(f(cte(n, 1e8)).phi, 0, 1e-9); assert.equal(f(cte(n, 1e8)).clase, 'del mercado');
  const raiz = f(Float64Array.from(CAIDA, (x) => Math.sqrt(x) * 1e7)); cerca(raiz.phi, 0.5, 1e-9);
  const t = f(cap, cte(n, 1e8)); cerca(t.tipos, t.total, 1e-9, 'todo por los tipos'); cerca(t.beneficios, 0, 1e-9);
  cerca(raiz.beneficios + raiz.tipos + raiz.animo, raiz.total, 1e-12);
  // Una ampliación sube a la vez la capitalización y el valor: no es ánimo ni beneficio.
  const salto = (v) => v.map((x, k) => (k > 310 ? x * 1.5 : x)), e = entrada(CAIDA, { capitalizacion: salto(cap), valorR: salto(cap), valorN: salto(cap) });
  cerca(descomponer(e, 300, 330).phi, 1, 1e-9);
});
/** Al principio vende momentum por señal; al final, margen. Los fondos se cuentan aparte. */
function conVentas(mas = {}) {
  const v = (a, b, x) => cte(n, 0).map((_, k) => (k >= a && k <= b ? x : 0));
  return entrada(CAIDA, { grupos: ['momentum', 'apalancado', 'per', 'fondos'], estrategias: [], compras: { momentum: { SENAL: v(301, 310, 20) }, apalancado: {}, per: { SENAL: v(301, 330, 90) }, fondos: {} },
    ventas: { momentum: { SENAL: v(301, 310, 100) }, apalancado: { MARGEN: v(321, 330, 100) }, per: { SENAL: v(301, 330, 10) }, fondos: { FONDO: v(301, 330, 1000) } }, ...mas });
}
test('las noticias sobre la prima se cuentan aparte: no son la propia bolsa, y pueden ser el detonante', () => {
  const plano = cte(n, 1e8), baja = cte(n, 0).map((_, k) => (k >= 301 ? -0.2 : 0)), d = descomponer(entrada(CAIDA, { valorR: plano, valorN: plano, valorPrima: baja }), 300, 330);
  cerca(d.prima, -0.2, 1e-12); cerca(d.beneficios + d.tipos + d.animo, d.total, 1e-12); assert.equal(d.clase, 'del mercado');
  const x = explicarCrash({ ...conVentas(), valorR: plano, valorN: plano, valorPrima: baja }, CRASH), texto = x.frases.join(' ');
  assert.equal(x.detonante.tipo, 'prima'); cerca(x.detonante.valor, 1 - Math.exp(-0.2), 1e-9);
  assert.ok(/se pidiera más a la bolsa/.test(texto) && !/la caída salió de la propia bolsa/.test(texto));
  assert.ok(/la caída salió de la propia bolsa/.test(explicarCrash({ ...conVentas(), valorR: plano, valorN: plano }, CRASH).frases.join(' ')));
});
test('quién vendió y por qué, en tres tramos', () => {
  const x = explicarCrash(conVentas(), CRASH);
  assert.deepEqual(x.tramos.map((t) => [t.desde, t.hasta]), [[301, 310], [311, 320], [321, 330]]);
  assert.equal(x.tramos[0].porMotivo[0].clave, 'SENAL'); assert.equal(x.tramos[2].porMotivo[0].clave, 'MARGEN'); assert.equal(x.tramos[1].porGrupo.length, 0, 'per compra más de lo que vende');
  cerca(x.ventas.total, 800 + 1000, 1e-9, 'neto, sin los fondos'); cerca(x.ventas.forzadas, 1000 / (1000 + 1000 + 300), 1e-12);
  for (const l of [x.ventas.porMotivo, x.ventas.porGrupo, x.ventas.porFamilia]) cerca(l.reduce((s, y) => s + y.parte, 0), 1, 1e-12);
  assert.match(x.frases.join(' '), /llamadas de margen/); assert.match(x.frases.at(-1), /no demuestra/); assert.ok(!/NaN|undefined|null/.test(x.frases.join(' ')), x.frases.join('\n'));
  assert.equal(vendedores(entrada(CAIDA), 301, 330).total, 0);
});
test('detonante: encuentra lo sembrado y no inventa nada si no lo hay', () => {
  assert.equal(detonante(entrada(CAIDA), 300).tipo, 'ninguno');
  const tipo = cte(n, 0.02).map((_, k) => (k >= 296 ? 0.03 : 0.02)), t = detonante(entrada(CAIDA, { tipo }), 300); assert.equal(t.tipo, 'tipos'); cerca(t.valor, 0.01, 1e-12);
  assert.equal(detonante(entrada(CAIDA, { tipo: cte(n, 0).map((_, k) => 0.0001 * k) }), 300).tipo, 'ninguno', 'si los tipos suben siempre, no es una noticia');
  const q = (dia) => detonante(entrada(CAIDA, { desde: 1000, sucesos: [{ dia, tipo: 'quiebra', valor: 3e6 }] }), 300).tipo;
  assert.deepEqual([1301, 1290, 1289, 1302].map(q), ['quiebra', 'quiebra', 'ninguno', 'ninguno'], 'de 10 sesiones antes a 1 después');
  const cae = cte(n, 1e8).map((x, k) => (k >= 301 ? 0.8 * x : x)), e = detonante(entrada(CAIDA, { valorR: cae, valorN: cae }), 300); assert.equal(e.tipo, 'economia'); cerca(e.valor, 0.2, 1e-9);
});
test('estado previo: valor y percentil respecto a los días anteriores', () => {
  const e = entrada(CAIDA, { creditoMargen: cap.map((x, k) => x * k * 1e-5) }), a = estado(e, 299);
  cerca(a.credito.valor, 0.00299, 1e-9); assert.equal(a.credito.percentil, 1); assert.equal(a.per.percentil, 0, 'constante: ningún día más bajo'); assert.equal(estado(e, 100).credito.percentil, null);
});

test('burbujas: un episodio sembrado, que estalla', () => {
  const B = poligonal([0, 0], [100, 0], [300, 0.6], [400, 0.6], [450, 0.05], [1000, 0]), l = episodios(B);
  assert.equal(l.length, 1); assert.ok(l[0].inicio === 184 && l[0].estalla === true, JSON.stringify(l)); cerca(l[0].B, 0.6, 1e-12); assert.ok(l[0].fin > 440 && l[0].fin < 450);
  assert.equal(episodios(poligonal([0, 0], [100, 0.6], [900, 0], [1200, 0]))[0].estalla, false, 'se desinfla despacio');
  assert.equal(episodios(poligonal([0, 0], [100, 0.6], [200, 0.6]))[0].estalla, null, 'aún no se sabe'); assert.equal(episodios(poligonal([0, 0], [100, 0.6], [200, 0.6]))[0].fin, null);
  assert.equal(episodios(poligonal([0, 0], [100, 0.2], [130, 0.3], [160, 0.2], [400, 0])).length, 0, 'menos de 63 sesiones'); assert.equal(episodios(cte(2000, 0.5)).length, 0, 'siempre cara: no viene de lo normal');
});
test('burbujas: B y T no se confunden, y b0 común deja ver una bolsa siempre cara', () => {
  const g = cte(1000, 100), base = entrada(g), p = (f, op) => analizarBurbujas({ ...base, ...f }, op).medidas;
  const x = p({ valorR: cte(1000, 1.5e8), capitalizacion: cte(1000, 1.5e8) }, { b0: 0 }); cerca(x.burbujaMedia, 0, 1e-12); cerca(x.efectoTipos, 0.405465, 1e-5);
  cerca(p({ capitalizacion: cte(1000, 1.5e8) }, { b0: 0 }).burbujaMedia, 0.405465, 1e-5); cerca(p({ capitalizacion: cte(1000, 1.5e8) }).burbujaMedia, 0, 1e-12);
  assert.equal(analizarBurbujas(base).b0Propio, true);
  assert.equal(subidasBruscas(Float64Array.from({ length: 1500 }, (_, t) => (t < 700 ? 100 : 100 * exp(Math.min(1, (t - 700) / 400))))).length, 1);
});
test('un paseo al azar también tiene crashes: el detector no los inventa ni los esconde', () => {
  let k = 0;
  for (let s = 1; s <= 20; s++) for (const c of detectarCrashes(paseo(s, 10081))) { k++; assert.ok(c.caida <= -0.2 && c.pico < c.apertura && c.apertura <= c.suelo && c.suelo <= c.cierre && c.aperturaEn <= 42); }
  assert.ok(k > 0 && k < 60, `${k} en 800 años`);
});
