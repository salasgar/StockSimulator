// Lo que pone en marcha a la bolsa: la prima exigida, las rachas, las diferencias de opinión y la memoria de las noticias. Cada una, suelta y ya conectada.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crearMundo, avanzarDia, clonar, cuadre, aplicarParametros } from '../../js/motor/motor.js';
import { lectura, opinar, precioDeHoy, recordarNoticia, falta, cotizacion } from '../../js/motor/mercado/opinion.js';
import { pasoEconomia } from '../../js/motor/economia/ciclo.js';
import { pasoEmpresas } from '../../js/motor/economia/empresas.js';
import { prepararExposicion } from '../../js/motor/mercado/exposicion.js';
import { pasoDecisiones } from '../../js/motor/mercado/decisiones.js';
import { contexto, cargarYo, crearSalida, limpiarSalida } from '../../js/motor/contexto.js';
import { vaciarLibro } from '../../js/motor/libro.js';
import { K, FUND, FUND_N, GEN, GEN_N } from '../../js/motor/contratos.js';

const P = { 'mundo.inversores': 100, 'mundo.casillas': 150, 'mundo.empresas': 16, 'mundo.casillasEmpresas': 18, 'empresas.splits': false };
const correr = (m, dias) => { for (let d = 0; d < dias; d++) avanzarDia(m); return m; };
const decidir = (m) => { vaciarLibro(m.libro); pasoDecisiones(m); return m.mercado.noticia; };
const cerca = (a, b, tol, que) => assert.ok(Math.abs(a - b) <= tol, `${que}: ${a} frente a ${b}`);
const POR_PUNTO = 1 / (Math.log(2) / 6 + 0.04);
const vivos = (m) => [...m.vivo.keys()].filter((i) => m.vivo[i]);

test('la prima exigida: baja el valor de todas según su beta y no toca los beneficios', () => {
  const m = correr(crearMundo({ ...P, 'empresas.noticias': false }, 1), 5);
  pasoEconomia(m);
  const c = m.macro, x = c.noticiaPrima;
  assert.ok(x !== 0 && c.prima !== 0);
  cerca(c.valorPrima, -c.prima * POR_PUNTO, 1e-12, 'un punto de prima, un 6,4 % de precio');
  const beneficio = m.fund[2 * FUND_N + FUND.BENEF_ESP];
  decidir(m); decidir(m);
  for (const j of [1, 2, 6]) cerca(m.mercado.noticia[j], m.beta[j] * x, 1e-9, `empresa ${j}`);
  assert.equal(m.fund[2 * FUND_N + FUND.BENEF_ESP], beneficio);
  // quien ya ve la bolsa rebajada tanto como toca no la encuentra ni cara ni barata
  c.valorPrima = 0; prepararExposicion(m); const antes = m.tmp.exposicion.renta;
  c.valorPrima = -0.2; for (let j = 0; j < m.M; j++) m.precio[j] *= Math.exp(-0.2);
  prepararExposicion(m); cerca(m.tmp.exposicion.renta, antes, 1e-12, 'renta percibida');
  c.valorPrima = -c.prima * POR_PUNTO;
  let suma = 0;
  const n = 252 * 400;
  for (let d = 0; d < n; d++) { m.dia++; pasoEconomia(m); suma += c.noticiaPrima ** 2; }
  cerca(Math.sqrt(suma / n * 252), m.p['economia.prima'] * POR_PUNTO, 0.01, 'agitación anual que trae');
});

test('apagar la prima a media simulación, o cambiar su memoria, no da un golpe; y no cambia las rachas', () => {
  const m = correr(crearMundo(P, 1), 5);
  m.macro.prima = -0.05; m.macro.valorPrima = 0.3;
  const sin = clonar(m), otra = clonar(m);
  aplicarParametros(sin, { 'economia.prima': 0 }); aplicarParametros(otra, { 'economia.prima': 0, 'economia.primaMemoria': 3 });
  pasoEconomia(sin); pasoEconomia(otra);
  assert.ok(sin.macro.noticiaPrima < 0 && sin.macro.noticiaPrima > -0.001 && otra.macro.noticiaPrima > -0.001);
  const nunca = crearMundo({ ...P, 'economia.prima': 0 }, 1), siempre = crearMundo(P, 1);
  for (let d = 0; d < 300; d++) { nunca.dia++; siempre.dia++; pasoEconomia(nunca); pasoEconomia(siempre); assert.equal(nunca.macro.racha, siempre.macro.racha); }
  assert.ok(nunca.macro.prima === 0 && Math.abs(nunca.macro.valorPrima) === 0 && siempre.macro.prima !== 0);
});

test('rachas: el tamaño medio de las noticias no cambia, las épocas duran lo que se pide y las malas noticias traen más', () => {
  const serie = (mas) => {
    const m = crearMundo({ ...P, ...mas }, 3), c = m.macro, r = [], x = [];
    for (let d = 0; d < 252 * 300; d++) { m.dia++; pasoEconomia(m); r.push(c.racha); x.push(c.noticiaPrima); }
    return { r, x };
  };
  const { r, x } = serie({}), n = r.length, ln = r.map(Math.log), media = ln.reduce((a, b) => a + b, 0) / n;
  const cov = (h) => { let s = 0; for (let t = 0; t + h < n; t++) s += (ln[t] - media) * (ln[t + h] - media); return s / (n - h); };
  cerca(r.reduce((a, b) => a + b * b, 0) / n, 1, 0.12, 'media de los cuadrados');
  cerca(cov(50) / cov(0), 0.5, 0.1, 'a las 50 sesiones, la mitad');
  let suben = 0, malas = 0;
  for (let t = 0; t + 1 < n; t++) if (x[t] < -0.015) { malas++; if (r[t + 1] > r[t]) suben++; }
  assert.ok(malas > 500 && suben / malas > 0.7, `${suben} de ${malas}`);
  assert.ok(serie({ 'economia.rachas': 0 }).r.every((y) => y === 1), 'apagadas');
});

test('la racha de hoy es la misma para la prima y para los beneficios', () => {
  const uno = correr(crearMundo(P, 1), 5), dos = clonar(uno);
  dos.macro.rachaLn += 1;
  for (const m of [uno, dos]) { pasoEconomia(m); pasoEmpresas(m); }
  const X = (m, j) => m.fund[j * FUND_N + FUND.X], dif = (j) => (X(dos, j) - X(uno, j)) / uno.beta[j];
  assert.ok(dos.macro.racha > 2 * uno.macro.racha && Math.abs(dif(1)) > 1e-6);
  for (const j of [2, 5, 6]) cerca(dif(j), dif(1), 1e-9, 'solo cambia la noticia común, según la beta');
  cerca((dos.macro.noticiaPrima - uno.macro.noticiaPrima) / (dos.macro.racha - uno.macro.racha), -uno.p['economia.prima'] / Math.sqrt(252) * uno.macro.mala * POR_PUNTO, 1e-9, 'prima');
});

test('diferencias de opinión: la lectura media es la noticia, y quien la lee mejor que el mercado compra y quien peor, vende', () => {
  const m = correr(crearMundo(P, 1), 5), v = vivos(m);
  m.mercado.noticia.fill(0); m.mercado.reciente.fill(0); m.mercado.pendiente.fill(0); m.mercado.noticia[3] = 0.04;
  const l = v.map((i) => lectura(m, i, 3)), media = l.reduce((a, b) => a + b, 0) / l.length;
  cerca(media, 0.04, 0.008, 'media'); cerca(Math.sqrt(l.reduce((a, b) => a + (b - media) ** 2, 0) / l.length), 0.02, 0.005, 'dispersión');
  assert.ok(v.every((i) => lectura(m, i, 4) === 0), 'sin noticia no hay opinión');
  assert.equal(lectura(m, v[0], 3), l[0], 'la misma si se pregunta dos veces');
  let compran = 0, venden = 0;
  contexto(m);
  for (const [k, i] of v.entries()) {
    const yo = cargarYo(m, i), s = limpiarSalida(crearSalida(m.A));
    if (!(yo.acciones[3] > 0) || !(yo.patrimonio > yo.reserva)) continue;
    s.peso[3] = yo.acciones[3] * m.precio[3] / (yo.patrimonio - yo.reserva);
    const w = s.peso[3];
    opinar(m, i, yo, s, 3);
    assert.ok(l[k] > 0.04 ? s.peso[3] > w : s.peso[3] < w); if (l[k] > 0.04) compran++; else venden++;
    s.peso[3] = w / 10; opinar(m, i, yo, s, 3); assert.ok(l[k] > 0.04 ? s.peso[3] <= w / 5 + 1e-12 : s.peso[3] <= w / 10, 'nunca más del doble de lo que pide su estrategia');
    s.peso[3] = 0; opinar(m, i, yo, s, 3); assert.equal(s.peso[3], 0, 'si su estrategia la vende, la vende');
    cerca(precioDeHoy(m, i, 3, true) / m.precio[3], Math.exp(l[k]), 1e-9, 'su límite es lo que él cree');
  }
  assert.ok(compran > 5 && venden > 5);
});

test('memoria: falta lo que la noticia decía y el precio no ha hecho; lo que el precio haga sin noticias no cuenta', () => {
  const m = correr(crearMundo(P, 1), 5), k = m.mercado, olvido = 2 ** (-1 / m.p['atencion.memoria']);
  const empezar = () => { k.reciente[3] = 0; k.pendiente[3] = 0; };
  empezar(); recordarNoticia(m, 3, 0, -0.1, true); assert.equal(Math.abs(falta(m, 3)), 0, 'cae sin noticias: nadie sabe por qué, nadie compra');
  empezar(); recordarNoticia(m, 3, 0.04, 0.01, true); cerca(falta(m, 3), 0.03, 1e-12, 'se quedó corto');
  recordarNoticia(m, 3, 0, 0, true); cerca(falta(m, 3), 0.03 * olvido, 1e-12, 'se olvida poco a poco');
  recordarNoticia(m, 3, 0, 0.2, true); assert.equal(falta(m, 3), 0, 'se pasó: ya no falta nada');
  empezar(); recordarNoticia(m, 3, -0.04, -0.04, true); recordarNoticia(m, 3, 0, 0.1, true); cerca(falta(m, 3), -0.04 * olvido, 1e-12, 'como mucho, la noticia');
  recordarNoticia(m, 3, 0, 0, false); assert.equal(falta(m, 3), 0, 'empresa nueva');
  aplicarParametros(m, { 'atencion.memoria': 0 }); recordarNoticia(m, 3, 0.04, 0, true); assert.equal(falta(m, 3), 0, 'apagada');
});

test('la memoria se lleva día a día con las noticias y los precios de verdad', () => {
  const m = correr(crearMundo(P, 2), 30), olvido = 2 ** (-1 / m.p['atencion.memoria']), mia = m.mercado.pendiente.slice();
  let grande = 0;
  for (let d = 0; d < 20; d++) {
    const noticia = m.mercado.noticia.slice(), r = m.tmp.rentab.slice(), id = m.idEmp.slice();
    avanzarDia(m);
    for (let j = 0; j < 16; j++) if (m.viva[j] && m.idEmp[j] === id[j]) { mia[j] = mia[j] * olvido + noticia[j] - r[j]; cerca(m.mercado.pendiente[j], mia[j], 1e-6, `empresa ${j}`); grande = Math.max(grande, Math.abs(mia[j])); }
  }
  assert.ok(grande > 0.005); assert.ok(cuadre(m).ok);
});

/** Nadie tiene revisión y no hay encargos: solo opera quien se fija en la empresa 3, que hoy tiene una noticia. */
function soloAtentos(mas) {
  const m = correr(crearMundo({ ...P, 'mundo.inversores': 500, 'mundo.casillas': 600, 'atencion.fuerza': 5, 'atencion.propias': 1, 'mundo.llegada': 0, 'empresas.noticias': false, 'economia.prima': 0, ...mas }, 1), 60);
  decidir(m); m.dia++;
  m.mercado.curso.n = 0; m.proxima.fill(m.dia + 100);
  for (const i of vivos(m)) { m.genes[i * GEN_N + GEN.atencion] = 1; m.genes[i * GEN_N + GEN.banda] = 0; }
  m.mercado.reciente.fill(0); m.mercado.pendiente.fill(0);
  m.fund[3 * FUND_N + FUND.BENEF_ESP] *= 1.1;
  decidir(m);
  const l = m.libro, r = [];
  for (let o = l.cabeza[3]; o >= 0; o = l.sig[o]) if (l.t[o] >= K && l.t[o] < K + m.N) r.push({ i: l.t[o] - K, cant: l.cant[o], base: l.pLim[o] / m.precio[3] / (1 + Math.sign(l.cant[o]) * l.delta[o]) });
  return { m, r };
}
test('conectado: el día de la noticia unos compran y otros venden, cada uno al precio que él cree', () => {
  const { m, r } = soloAtentos({});
  let compran = 0, venden = 0;
  for (const { i, cant, base } of r) {
    cerca(base, Math.exp(lectura(m, i, 3) + falta(m, 3)), 1e-6, 'límite');
    if (lectura(m, i, 3) + falta(m, 3) > cotizacion(m, 3) + 0.01 && cant > 0) compran++;
    if (lectura(m, i, 3) + falta(m, 3) < cotizacion(m, 3) - 0.01 && cant < 0) venden++;
  }
  assert.ok(compran >= 5 && venden >= 5, `${compran} compran y ${venden} venden de ${r.length}`);
  const sin = soloAtentos({ 'atencion.dispersion': 0, 'atencion.memoria': 0 });
  for (const { base } of sin.r) cerca(base, Math.exp(cotizacion(sin.m, 3)), 1e-6, 'sin opiniones, todos a la cotización');
});
test('conectado: quien pone una orden hoy parte de la cotización de hoy, y sin el mando, del cierre de ayer', () => {
  const mira = (mas) => {
    const m = correr(crearMundo({ ...P, 'mundo.llegada': 0, 'empresas.noticias': false, 'economia.prima': 0, ...mas }, 1), 40);
    decidir(m); m.dia++; m.mercado.curso.n = 0; m.proxima.fill(m.dia);
    for (const i of vivos(m)) { m.genes[i * GEN_N + GEN.atencion] = 0; m.genes[i * GEN_N + GEN.banda] = 0; }
    m.fund[3 * FUND_N + FUND.BENEF_ESP] *= 1.1;
    decidir(m);
    const l = m.libro, r = [];
    for (let o = l.cabeza[3]; o >= 0; o = l.sig[o]) if (l.t[o] >= K && l.t[o] < K + m.N) r.push(l.pLim[o] / m.precio[3] / (1 + Math.sign(l.cant[o]) * l.delta[o]));
    assert.ok(r.length > 5); return r;
  };
  for (const b of mira({})) cerca(b, 1.1, 1e-6, 'hoy');
  for (const b of mira({ 'ejecucion.cotizacion': false })) cerca(b, 1, 1e-6, 'ayer');
  for (const b of mira({ 'creador.activo': false })) cerca(b, 1, 1e-6, 'sin creador nadie cotiza');
});
