// Los cuatro fallos que tenía el modelo 4 entre lo que decide una estrategia y lo que acaba haciendo: que no vuelvan.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crearMundo, avanzarDia, cuadre, clonar } from '../../js/motor/motor.js';
import { abrirEjecucion, porComprar, pesosAEncargos, enviarEncargos, anotarEjecuciones } from '../../js/motor/mercado/ejecucion.js';
import { opinar } from '../../js/motor/mercado/opinion.js';
import { contexto, cargarYo, crearSalida, limpiarSalida } from '../../js/motor/contexto.js';
import { pasoInstitucional } from '../../js/motor/mercado/institucional.js';
import { pasoSubastas } from '../../js/motor/mercado/subasta.js';
import { pasoCierre } from '../../js/motor/mercado/cierre.js';
import { anadirOrden, vaciarLibro } from '../../js/motor/libro.js';
import { estrategiaDe } from '../../js/motor/mundo.js';
import { K, CTA, COMUNES_N, GEN, GEN_N } from '../../js/motor/contratos.js';

const P = { 'mundo.inversores': 100, 'mundo.casillas': 150, 'mundo.empresas': 16, 'mundo.casillasEmpresas': 18 };
/** El inversor 0 de una bolsa donde todos siguen la misma estrategia, sin encargos y con el dinero que se diga en efectivo. */
function preparar(id, extra) {
  const m = crearMundo({ ...P, 'mundo.composicion': { [id]: 1 }, ...extra }, 1);
  vaciarLibro(m.libro); m.mercado.curso.n = 0;
  m.genes[GEN.banda] = 0.3; m.genes[GEN.colchon] = 1;
  abrirEjecucion(m); contexto(m);
  return { m, salida: Object.assign(limpiarSalida(crearSalida(m.A)), { moda: 0 }) };
}
const otroDia = (m, salida) => { m.dia++; vaciarLibro(m.libro); abrirEjecucion(m); Object.assign(limpiarSalida(salida), { moda: 0 }); };
const compras = (m) => { vaciarLibro(m.libro); enviarEncargos(m); return Array.from({ length: m.libro.n }, (_, o) => o).filter((o) => m.libro.cant[o] > 0); };

test('compras a medias: quien al revisar dice «no lo toco» sigue comprando lo que le faltaba; si dice que lo vende, no', () => {
  for (const id of ['stop-loss', 'fomo']) for (const [dice, quedan] of [[NaN, 1], [0, 0]]) {
    const { m, salida } = preparar(id, { 'ejecucion.parteVolumen': 0.01 }), j = 3;
    salida.peso[j] = 0.3;
    pesosAEncargos(m, 0, cargarYo(m, 0), salida);
    const [o] = compras(m), pedido = m.mercado.curso.resto[0];
    m.libro.ejec[o] = m.libro.cant[o]; m.pos[K * m.A + j] += m.libro.cant[o]; m.pos[CTA.CREADOR * m.A + j] -= m.libro.cant[o];
    anotarEjecuciones(m);
    otroDia(m, salida);
    const falta = porComprar(m, 0, j);
    assert.ok(falta > 0 && falta < pedido, `${id}: ${falta} de ${pedido}`);
    salida.peso[j] = dice;
    pesosAEncargos(m, 0, cargarYo(m, 0), salida);
    assert.equal(compras(m).length, quedan, `${id}, ${dice}`);
  }
});

test('compras a medias: fijarse en la empresa por una noticia tampoco las cancela', () => {
  const { m, salida } = preparar('stop-loss'), j = 3, yo = cargarYo(m, 0), tiene = yo.acciones[j] * m.precio[j], inv = yo.patrimonio - yo.reserva;
  // sin noticia que discutir, no toca nada
  salida.peso[j] = 0.3; pesosAEncargos(m, 0, yo, salida); compras(m); anotarEjecuciones(m); otroDia(m, salida);
  opinar(m, 0, yo, salida, j, porComprar(m, 0, j));
  pesosAEncargos(m, 0, cargarYo(m, 0), salida, j);
  assert.equal(compras(m).length, 1);
  // con una un poco mala, quiere algo menos de lo que iba a tener, no lo poco que ha comprado
  otroDia(m, salida);
  m.p['atencion.dispersion'] = 0; m.mercado.noticia[j] = 0; m.mercado.reciente[j] = m.mercado.pendiente[j] = -0.01;
  opinar(m, 0, yo, salida, j, tiene);
  assert.ok(Math.abs(salida.peso[j] / (2 * tiene / inv) - 0.8) < 1e-9, `${salida.peso[j]} de ${2 * tiene / inv}`);
});

test('el fondo índice invierte el mismo día lo que le entra, y vende el mismo día para pagar lo que sale', () => {
  const m0 = crearMundo({ ...P, 'mundo.composicion': { momentum: 1 } }, 4), { M, A } = m0, t = CTA.FONDO_INDICE;
  for (let d = 0; d < 60; d++) avanzarDia(m0);
  let partes = 0;
    /** Lo que el fondo compra (o vende, < 0) ese día en acciones si el inversor 0 le pide `cant` participaciones. */
  const dia = (cant) => {
    const m = clonar(m0);
    vaciarLibro(m.libro);
    const antes = m.pos.slice(t * A, t * A + M), n = m.emitidas[M];
    m.pos[K * A + M] += 1000; m.pos[CTA.REAL * A + M] -= 1000;
    if (cant) anadirOrden(m, K, M, cant, m.precio[M], 0.02, 1);
    pasoInstitucional(m); pasoSubastas(m); pasoCierre(m);
    assert.deepEqual(cuadre(m).errores, []);
    assert.ok(m.saldo[t] >= 0); if (cant >= 0) assert.equal(m.emitidas[M] - n, cant); else partes = m.emitidas[M] - n;
    return antes.reduce((v, q, j) => v + (m.pos[t * A + j] - q) * m.precio[j], 0);
  };
  const pide = 200, nada = dia(0), dinero = pide * m0.precio[M];
  assert.ok(m0.saldo[K] > dinero);
  const entra = (dia(pide) - nada) / dinero, sale = (nada - dia(-pide)) / dinero;
  assert.ok(entra > 0.25 && entra < 1.1, `invierte ${entra} de lo que entra`);     // el resto, los días siguientes: sus órdenes también se ejecutan a trozos
  assert.ok(sale > 0.25 && sale < 1.1, `vende ${sale} de lo que sale`);
});

test('60/40, apalancado y aportación siguen su regla de reajuste, no la tolerancia común', () => {
  for (const [id, genes, desvio, ordena] of [['sesenta-cuarenta', [0.6, 0.05, 0], 0.04, 0], ['sesenta-cuarenta', [0.6, 0.05, 0], 0.06, 1], ['apalancado', [2, 0.1], 0.09, 0], ['apalancado', [2, 0.1], 0.11, 1], ['aportacion', [60], 0.01, 1]]) {
    const { m, salida } = preparar(id), { M } = m, yo = cargarYo(m, 0);
    genes.forEach((x, k) => { yo.g[k] = m.genes[COMUNES_N + k] = x; });
    yo.acciones.fill(0); yo.peso.fill(0);
    // la tolerancia común (0,3 de una posición) lo dejaría todo como está
    const quiere = genes[0] < 5 ? genes[0] : 0.5, inv = yo.patrimonio - yo.reserva;
    yo.acciones[M] = Math.round((quiere - desvio) * inv / m.precio[M]);
    if (id === 'aportacion') salida.peso[M] = quiere; else estrategiaDe(m, m.estr[0]).decidir(contexto(m), yo, salida);
    pesosAEncargos(m, 0, yo, salida);
    assert.equal(m.mercado.curso.n, ordena, `${id}, desvío ${desvio}`);
  }
});

test('aportación: de verdad mete cada mes su parte en el fondo', () => {
  const m = crearMundo({ ...P, 'mundo.composicion': { aportacion: 1, momentum: 3 } }, 2), { A, M } = m;
  const suya = (i) => m.vivo[i] && estrategiaDe(m, m.estr[i]).id === 'aportacion';
  for (let d = 0; d < 300; d++) avanzarDia(m);
  let i = 0;
  while (!suya(i)) i++;
  m.genes[i * GEN_N + GEN.banda] = 0.5;
  let meses = 0;
  for (let k = 0; k < 6; k++) { const n = m.pos[(K + i) * A + M]; for (let d = 0; d < 21; d++) avanzarDia(m); if (m.pos[(K + i) * A + M] > n) meses++; }
  assert.ok(meses >= 5, `${meses} meses de 6`);
});
