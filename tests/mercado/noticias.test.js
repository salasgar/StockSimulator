// Las noticias llegan al precio: al creador, a quien ya tiene órdenes puestas y a quien se fija en la empresa. Y cómo empieza el mundo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crearMundo, avanzarDia, cuadre, serializar, restaurar } from '../../js/motor/motor.js';
import { lectura, opinar, precioDeHoy, recordarNoticia } from '../../js/motor/mercado/opinion.js';
import { pasoEconomia } from '../../js/motor/economia/ciclo.js';
import { prepararExposicion } from '../../js/motor/mercado/exposicion.js';
import { pasoDecisiones } from '../../js/motor/mercado/decisiones.js';
import { abrirCreador } from '../../js/motor/mercado/creador.js';
import { pesosAEncargos, abrirEjecucion, enviarEncargos } from '../../js/motor/mercado/ejecucion.js';
import { contexto, cargarYo, crearSalida, limpiarSalida } from '../../js/motor/contexto.js';
import { vaciarLibro } from '../../js/motor/libro.js';
import { ajustarPorSplit } from '../../js/motor/mundo.js';
import { K, FUND, FUND_N, GEN } from '../../js/motor/contratos.js';

const P = { 'mundo.inversores': 100, 'mundo.casillas': 150, 'mundo.empresas': 16, 'mundo.casillasEmpresas': 18 };
const correr = (m, dias) => { for (let d = 0; d < dias; d++) avanzarDia(m); return m; };
const decidir = (m) => { vaciarLibro(m.libro); pasoDecisiones(m); return m.mercado.noticia; };
const cerca = (a, b, tol, que) => assert.ok(Math.abs(a - b) <= tol, `${que}: ${a} frente a ${b}`);

test('noticia = lo que cambia el beneficio esperado por acción; se digiere a trozos, y ni un split ni ampliar capital lo son', () => {
  const m = correr(crearMundo({ ...P, 'economia.prima': 0 }, 1), 5), f = (j) => j * FUND_N + FUND.BENEF_ESP;
  decidir(m);
  assert.ok(decidir(m).every((x) => Math.abs(x) < 1e-12), 'si nada cambia, no hay noticia');
  m.fund[f(2)] *= 1.1; m.fund[f(3)] *= 0.5;
  const n = decidir(m).slice();
  cerca(n[2], Math.log(1.1), 1e-9, 'buena'); cerca(n[3], -0.2, 1e-9, 'muy mala: hoy, un trozo');
  cerca(n[4], 0, 1e-12, 'las demás');
  let suma = n[3];
  for (let d = 0; d < 6; d++) suma += decidir(m)[3];
  cerca(suma, Math.log(0.5), 1e-9, 'el resto, en los días siguientes');
  for (let c = 0; c < K + m.N; c++) m.pos[c * m.A + 5] *= 2;
  m.emitidas[5] *= 2; ajustarPorSplit(m, 5, 2);
  cerca(decidir(m)[5], 0, 1e-3, 'split (el precio se redondea a céntimos)');
});

test('el creador mueve su cotización con la noticia, y con el mando a 0 no', () => {
  for (const [mando, efecto] of [[1, 0.1], [0.5, 0.05], [0, 0]]) {
    const m = correr(crearMundo({ ...P, 'creador.noticias': mando }, 1), 5);
    m.mercado.noticia.fill(0);
    m.creador.desvio[2] = 0;
    const sin = abrirCreador(m).ref[2];
    m.mercado.noticia[2] = 0.1;
    cerca(abrirCreador(m).ref[2] - sin, efecto, 1e-9, `mando ${mando}`);
  }
});

test('quien tiene una orden puesta cambia su límite con la noticia tanto como atento esté', () => {
  for (const atencion of [0, 0.5, 1]) {
    const m = crearMundo({ ...P, 'ejecucion.parteVolumen': 0.01, 'atencion.dispersion': 0 }, 1);
    vaciarLibro(m.libro); m.mercado.curso.n = 0; m.mercado.noticia.fill(0);
    m.genes[GEN.atencion] = atencion; m.genes[GEN.colchon] = 6; m.genes[GEN.banda] = 0.1;
    abrirEjecucion(m); contexto(m);
    const salida = limpiarSalida(crearSalida(m.A)); salida.moda = 0; salida.peso[3] = 0;
    pesosAEncargos(m, 0, cargarYo(m, 0), salida); enviarEncargos(m);
    const antes = m.mercado.curso.limite[0];
    m.dia++; vaciarLibro(m.libro); abrirEjecucion(m); m.mercado.noticia[3] = 0.1;
    enviarEncargos(m);
    cerca(Math.log(m.mercado.curso.limite[0] / antes), atencion * 0.1, 1e-9, `atención ${atencion}`);
  }
});

test('las primeras decisiones se reparten por el plazo de llegada, y hasta la suya nadie hace nada', () => {
  const p = { ...P, 'mundo.llegada': 1, 'empresas.splits': false, 'empresas.quiebras': false }, m = crearMundo(p, 1);
  const vivos = Array.from({ length: m.N }, (_, i) => i).filter((i) => m.vivo[i]), primera = m.proxima.slice(), pos = m.pos.slice();
  const dias = vivos.map((i) => primera[i]).sort((a, b) => a - b), mitad = dias[dias.length >> 1];
  assert.ok(dias.at(-1) > 200 && dias.at(-1) < 252 && mitad > 80 && mitad < 170, 'repartidas por igual en un año');
  correr(m, 60);
  const esperan = vivos.filter((i) => primera[i] >= 60);
  assert.ok(esperan.length > 40);
  for (const i of esperan) for (let a = 0; a < m.A; a++) assert.equal(m.pos[(K + i) * m.A + a], pos[(K + i) * m.A + a], `inversor ${i}`);
  const copia = restaurar(serializar(m));
  correr(m, 40); correr(copia, 40);
  assert.deepEqual([...copia.precio], [...m.precio], 'quién espera se guarda'); assert.ok(cuadre(copia).ok);
  assert.ok(crearMundo({ ...P, 'mundo.llegada': 0 }, 1).mercado.espera.every((x) => x === -1), 'con 0 no espera nadie');
});

test('una simulación guardada con otra versión del motor no se continúa: le faltarían datos', () => {
  const m = crearMundo(P, 1); m.version--;
  assert.throws(() => restaurar(serializar(m)), /otra versión/);
});

test('la prima exigida: baja el valor de todas según su beta, no toca los beneficios, y apagada no hace nada', () => {
  const m = correr(crearMundo({ ...P, 'empresas.noticias': false }, 1), 5);
  pasoEconomia(m);
  const c = m.macro, x = c.noticiaPrima;
  assert.ok(x !== 0 && c.prima !== 0);
  cerca(c.valorPrima, -c.prima / (Math.log(2) / 6 + 0.04), 1e-12, 'un punto de prima, un 6,4 % de precio');
  const beneficio = m.fund[2 * FUND_N + FUND.BENEF_ESP];
  decidir(m); decidir(m);
  for (const j of [1, 2, 6]) cerca(m.mercado.noticia[j], m.beta[j] * x, 1e-9, `empresa ${j}`);
  assert.equal(m.fund[2 * FUND_N + FUND.BENEF_ESP], beneficio);
  // quien ya ve la bolsa rebajada tanto como toca no la encuentra ni cara ni barata
  c.valorPrima = 0; prepararExposicion(m); const antes = m.tmp.exposicion.renta;
  c.valorPrima = -0.2; for (let j = 0; j < m.M; j++) m.precio[j] *= Math.exp(-0.2);
  prepararExposicion(m); cerca(m.tmp.exposicion.renta, antes, 1e-12, 'renta percibida');
  const sin = correr(crearMundo({ ...P, 'economia.prima': 0 }, 1), 30);
  assert.ok(sin.macro.prima === 0 && sin.macro.valorPrima === 0 && sin.macro.noticiaPrima === 0);
  let suma = 0, n = 0;
  for (let d = 0; d < 252 * 40; d++) { m.dia++; const a = c.valorPrima; pasoEconomia(m); if (a > -0.3 && a < 0.3) { suma += (c.valorPrima - a) ** 2; n++; } }
  cerca(Math.sqrt(suma / n * 252), 0.026 / (Math.log(2) / 6 + 0.04), 0.025, 'agitación anual que trae');
});

test('diferencias de opinión: la lectura media es la noticia, y quien la lee mejor que el mercado compra y quien peor, vende', () => {
  const m = correr(crearMundo(P, 1), 5), vivos = [...m.vivo.keys()].filter((i) => m.vivo[i]);
  m.mercado.noticia.fill(0); m.mercado.falta.fill(0); m.mercado.noticia[3] = 0.04;
  const l = vivos.map((i) => lectura(m, i, 3)), media = l.reduce((a, b) => a + b, 0) / l.length;
  cerca(media, 0.04, 0.008, 'media'); cerca(Math.sqrt(l.reduce((a, b) => a + (b - media) ** 2, 0) / l.length), 0.02, 0.005, 'dispersión');
  assert.ok(vivos.every((i) => lectura(m, i, 4) === 0), 'sin noticia no hay opinión');
  assert.equal(lectura(m, vivos[0], 3), l[0], 'la misma si se pregunta dos veces');
  let compran = 0, venden = 0;
  contexto(m);
  for (const [k, i] of vivos.entries()) {
    const yo = cargarYo(m, i), s = limpiarSalida(crearSalida(m.A));
    if (!(yo.acciones[3] > 0) || !(yo.patrimonio > yo.reserva)) continue;
    const w = yo.acciones[3] * m.precio[3] / (yo.patrimonio - yo.reserva);
    opinar(m, i, yo, s, 3);
    assert.ok(l[k] > 0.04 ? s.peso[3] > w : s.peso[3] < w); if (l[k] > 0.04) compran++; else venden++;
    s.peso[3] = 0; opinar(m, i, yo, s, 3); assert.equal(s.peso[3], 0, 'si su estrategia la vende, la vende');
    cerca(precioDeHoy(m, i, 3, true) / m.precio[3], Math.exp(l[k]), 1e-9, 'su límite es lo que él cree');
  }
  assert.ok(compran > 5 && venden > 5);
  // lo que no recogió el precio ayer queda por recoger, y se olvida poco a poco
  recordarNoticia(m, 3, 0.04, 0.01, true); cerca(m.mercado.falta[3], 0.03, 1e-12, 'falta');
  recordarNoticia(m, 3, 0, 0, true); cerca(m.mercado.falta[3], 0.03 * 2 ** (-1 / m.p['atencion.memoria']), 1e-9, 'olvido');
  recordarNoticia(m, 3, 0, 0, false); assert.equal(m.mercado.falta[3], 0, 'empresa nueva');
});

test('rachas: el tamaño medio de las noticias no cambia, las épocas duran lo que se pide y las malas noticias traen más', () => {
  const serie = (mas) => {
    const m = crearMundo({ ...P, ...mas }, 3), c = m.macro, r = [], x = [];
    for (let d = 0; d < 252 * 300; d++) { m.dia++; r.push(c.racha); pasoEconomia(m); x.push(c.noticiaPrima); }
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
