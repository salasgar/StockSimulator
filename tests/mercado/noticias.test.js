// Las noticias llegan al precio: al creador, a quien ya tiene órdenes puestas y a quien se fija en la empresa. Y cómo empieza el mundo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crearMundo, avanzarDia, cuadre, serializar, restaurar, clonar, aplicarParametros } from '../../js/motor/motor.js';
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

test('una orden puesta sigue a la cotización de la noticia; si no se ve la cotización, solo tanto como atento esté su dueño', () => {
  for (const [ve, atencion] of [[true, 0], [true, 1], [false, 0], [false, 0.5], [false, 1]]) {
    const m = crearMundo({ ...P, 'ejecucion.parteVolumen': 0.01, 'atencion.dispersion': 0, 'atencion.memoria': 0, 'ejecucion.cotizacion': ve }, 1);
    vaciarLibro(m.libro); m.mercado.curso.n = 0; m.mercado.noticia.fill(0);
    m.genes[GEN.atencion] = atencion; m.genes[GEN.colchon] = 6; m.genes[GEN.banda] = 0.1;
    abrirEjecucion(m); contexto(m);
    const salida = limpiarSalida(crearSalida(m.A)); salida.moda = 0; salida.peso[3] = 0;
    pesosAEncargos(m, 0, cargarYo(m, 0), salida); enviarEncargos(m);
    const antes = m.mercado.curso.limite[0];
    m.dia++; vaciarLibro(m.libro); abrirEjecucion(m); m.mercado.noticia[3] = 0.1;
    enviarEncargos(m);
    cerca(Math.log(m.mercado.curso.limite[0] / antes), (ve ? 1 : atencion) * 0.1, 1e-9, `ve la cotización: ${ve}; atención ${atencion}`);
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

test('una bajada de tipos por sorpresa sube la bolsa el mismo día, y con el mando a 0, no', () => {
  for (const [mando, min, max] of [[1, 0.02, 0.08], [0, -0.01, 0.01]]) {
    const m = correr(crearMundo({ 'mundo.inversores': 300, 'mundo.casillas': 600, 'central.noticias': mando, 'central.modo': 'fijo', 'central.tipoFijo': 0.03 }, 3), 300), baja = clonar(m);
    aplicarParametros(baja, { 'central.tipoFijo': 0.02 });
    avanzarDia(m); avanzarDia(baja);
    const sube = Math.log(baja.mercado.indGlobal / m.mercado.indGlobal);
    assert.ok(sube >= min && sube <= max, `mando ${mando}: ${sube}`);
  }
});
