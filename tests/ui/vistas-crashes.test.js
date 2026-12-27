import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crearSimulador } from '../../js/trabajador/simulador.js';
import { detectarCaidas } from '../../js/motor/analisis/crashes.js';
import { explicarCrash } from '../../js/motor/analisis/explicar.js';
import { hechosEstilizados } from '../../js/motor/analisis/hechos.js';
import { listaCaidas, ganadoresPerdedores, cascada, ventanaContrafactual, mecanismosPosibles, MECANISMOS } from '../../js/ui/vistas/crashes/calculos.js';
import { primerDia, bandaDe } from '../../js/ui/vistas/crashes/comun.js';
import { darFormato, textoRango, estadoHecho, resumenHechos } from '../../js/ui/vistas/crashes/realismo-calculos.js';
import { medidasDe, filasDe, diferenciasDe, semillasDe, avisosDe, buscarEnIndice } from '../../js/ui/vistas/experimentos/analisis.js';
import crashes from '../../js/ui/vistas/crashes.js';
import realismo from '../../js/ui/vistas/realismo.js';
import experimentos from '../../js/ui/vistas/experimentos.js';

test('las tres vistas cumplen el contrato sin tocar el DOM al cargarlas', () => {
  for (const [v, orden] of [[crashes, 7], [realismo, 8], [experimentos, 9]]) {
    assert.equal(v.orden, orden); assert.ok(v.id && v.nombre && v.icono);
    assert.equal(v.estilos, 'css/vistas-crashes.css'); assert.equal(typeof v.montar, 'function'); assert.equal(typeof v.desmontar, 'function');
  }
});

test('cuentas de crashes con datos sintéticos', () => {
  const caidas = { crashes: [{ pico: 10, suelo: 30, caida: -0.3 }], bajistas: [{ pico: 5, suelo: 40, caida: -0.35 }], correcciones: [], sectoriales: [{ sector: 'energia', pico: 20, suelo: 25, caida: -0.25 }] };
  const l = listaCaidas(caidas, 100, ['crash', 'bajista', 'sector']);
  assert.deepEqual(l.map((x) => x.tipo), ['bajista', 'crash', 'sector']);
  assert.equal(l[1].picoAbs, 110); assert.equal(l[1].suelo, 130); assert.equal(l[1].sueloPos, 30);
  assert.equal(listaCaidas(caidas, 0, ['crash']).length, 1);
  const g = ganadoresPerdedores([{ id: 1, simbolo: 'A', nombre: 'A', sector: 's', cierre: [10, 5] }, { id: 2, simbolo: 'B', nombre: 'B', sector: 't', cierre: [10, 12] }, { id: 3, simbolo: 'C', nombre: 'C', sector: 't', cierre: [0, 1] }], 1);
  assert.equal(g.total, 2); assert.equal(g.mejores[0].simbolo, 'B'); assert.equal(g.peores[0].simbolo, 'A'); assert.equal(g.sectores.length, 2);
  const c = cascada({ beneficios: -0.1, tipos: -0.05, animo: -0.1 });
  assert.ok(Math.abs(c.reduce((s, x) => s + x.valor, 0) + 25) < 1e-9);
  assert.equal(ventanaContrafactual({ picoAbs: 300, suelo: 340 }, 1000).desdeDia, 174);
  assert.equal(ventanaContrafactual({ picoAbs: 300, suelo: 340 }, 1000).hastaDia, 361);
  assert.equal(ventanaContrafactual({ picoAbs: 300, suelo: 340 }, 350).hastaDia, 349);
  assert.equal(ventanaContrafactual({ picoAbs: 300, suelo: 340 }, 190), null);
  assert.equal(mecanismosPosibles({ 'contrafactual.anularStops': false }).length, 1);
  assert.equal(mecanismosPosibles({}).length, 0); assert.equal(MECANISMOS.length, 5);
  assert.equal(primerDia(100, 5), 0); assert.equal(primerDia(10 * 252, 5), 5 * 252);
  const b = bandaDe([Float32Array.of(1, 5), Float32Array.of(3, 1), Float32Array.of(2, 2)]);
  assert.deepEqual([...b.inf], [1, 1]); assert.deepEqual([...b.sup], [3, 5]); assert.deepEqual([...b.y], [2, 2]);
});

test('textos y semáforo del realismo', () => {
  assert.equal(darFormato('', NaN), 'sin medir');
  assert.match(darFormato('%1', 0.171), /17/);
  assert.equal(textoRango('', [0.15, null]).includes('o más'), true);
  assert.equal(textoRango('', [null, 0]).includes('o menos'), true);
  assert.equal(estadoHecho({ cumple: null }).texto, 'sin medir');
  assert.deepEqual(resumenHechos([{ cumple: true, calibra: true }, { cumple: false, calibra: true }, { cumple: null, calibra: false }, { cumple: true, calibra: false }]), { medidos: 3, cumplen: 2, calibran: 2, cumplenCalibran: 1 });
});

test('experimentos: lectura de una ficha de muestra, sin inventar certezas', () => {
  const res = { principal: 'x', brazos: [
    { id: 'control', nombre: 'Normal', n: 3, medidas: { x: { media: 2, mediana: 2, bajo: 1, alto: 3, valores: [1, 2, 3] }, y: { media: 1, mediana: 1, bajo: 0, alto: 2 } } },
    { id: 'sin', nombre: 'Sin', n: 3, medidas: { x: { media: 4, mediana: 4, bajo: 3, alto: 5, valores: [3, 4, 5] }, y: { media: 1, mediana: 1, bajo: 0, alto: 2 } } }],
  diferencias: [{ brazo: 'sin', contra: 'control', n: 3, medidas: { x: { media: 2, bajo: 1.5, alto: 2.5, p: 0.01 }, y: { media: 0.1, bajo: -1, alto: 1 } } }], faltan: [], codigoDistinto: true };
  assert.deepEqual(medidasDe(res), ['x', 'y']);
  assert.equal(filasDe(res, 'x').length, 2);
  const d = diferenciasDe(res, 'x')[0], d2 = diferenciasDe(res, 'y')[0];
  assert.ok(d.claro && /sube/.test(d.veredicto)); assert.ok(!d2.claro && /suerte/.test(d2.veredicto));
  const s = semillasDe(res, 'x'); assert.equal(s.x.length, 3); assert.equal(s.filas.length, 2); assert.equal(semillasDe(res, 'y'), null);
  assert.equal(avisosDe(res).length, 1); assert.equal(avisosDe(null).length, 1);
  assert.equal(buscarEnIndice([{ id: '03', carpeta: '03-tipos' }], '03-tipos').id, '03'); assert.equal(buscarEnIndice([], '03'), null);
});

test('con una simulación de verdad se explican las caídas y se miden los hechos', async () => {
  const pendientes = new Map();
  const s = crearSimulador({ enviar: (m) => pendientes.get(m.id)?.(m), programar: (fn) => setImmediate(fn) });
  let n = 0;
  const pedir = (m) => new Promise((r) => { const id = ++n; pendientes.set(id, r); s.recibir({ ...m, id }); });
  await pedir({ tipo: 'crear', parametros: { 'mundo.inversores': 200, 'mundo.empresas': 10, 'evolucion.rodaje': 1 }, semilla: 3 });
  await pedir({ tipo: 'paso', dias: 4 * 252 });
  const e = (await pedir({ tipo: 'consultar', consulta: { lista: 'entrada', desde: 252, empresas: true } })).datos;
  const caidas = detectarCaidas(e);
  listaCaidas(caidas, e.desde);
  const pico = Math.floor(e.dias / 3), suelo = pico + 60, c = { pico, suelo, caida: e.global[suelo] / e.global[pico] - 1, duracion: 60 };
  const x = explicarCrash(e, c, {});
  assert.ok(x.frases.length >= 2 && x.frases.at(-1).includes('no demuestra'));
  assert.equal(cascada(x.descomposicion).length, 3);
  const { hechos } = hechosEstilizados(e);
  assert.equal(hechos.length, 17);
  assert.ok(hechos.every((q) => [true, false, null].includes(q.cumple)));
  const g = ganadoresPerdedores(e.empresas);
  assert.ok(g.total > 0);
});
