import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crearSimulador } from '../../js/trabajador/simulador.js';
import { detectarCaidas } from '../../js/motor/analisis/crashes.js';
import { explicarCrash } from '../../js/motor/analisis/explicar.js';
import { hechosEstilizados, HECHOS } from '../../js/motor/analisis/hechos.js';
import { listaCaidas, ganadoresPerdedores, cascada, conNombres, ventanaContrafactual, mecanismosPosibles, MECANISMOS } from '../../js/ui/vistas/crashes/calculos.js';
import { primerDia, bandaDe } from '../../js/ui/vistas/crashes/comun.js';
import { darFormato, textoRango, estadoHecho, resumenHechos, etiquetasDe, valoresDe, DE_FUERA, inercia } from '../../js/ui/vistas/crashes/realismo-calculos.js';
import { medidasDe, filasDe, diferenciasDe, semillasDe, avisosDe, buscarEnIndice, estrategiasDeBrazo } from '../../js/ui/vistas/experimentos/analisis.js';
import { medida, escribir, porGrupos, nombreEstrategia, cambiosEnPalabras } from '../../js/ui/vistas/experimentos/medidas.js';
import { bloques, trozos } from '../../js/ui/vistas/experimentos/markdown.js';
import { resumenSimulacion } from '../../js/motor/analisis/resumen.js';
import { aplanar } from '../../laboratorio/agregar.mjs';
import { PARAMETROS } from '../../js/motor/motor.js';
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
  const c = cascada({ beneficios: -0.1, tipos: -0.05, animo: -0.1, prima: -0.07 });
  assert.ok(Math.abs(c.find((x) => x.clave === 'prima').valor + 7) < 1e-9 && Math.abs(c.find((x) => x.clave === 'animo').valor + 3) < 1e-9, 'lo de fuera, aparte del ánimo');
  assert.match(conNombres('Al final, …; quien más vendió, «esperar-caida» (30 %).', [{ etiqueta: 'esperar-caida', nombre: 'Esperar la caída' }]), /«Esperar la caída»/);
  assert.ok(Math.abs(c.reduce((s, x) => s + x.valor, 0) + 25) < 1e-9);
  assert.equal(ventanaContrafactual({ picoAbs: 300, suelo: 340 }, 1000).desdeDia, 174);
  assert.equal(ventanaContrafactual({ picoAbs: 300, suelo: 340 }, 1000).hastaDia, 361);
  assert.equal(ventanaContrafactual({ picoAbs: 300, suelo: 340 }, 350).hastaDia, 349);
  assert.equal(ventanaContrafactual({ picoAbs: 300, suelo: 340 }, 190), null);
  assert.equal(mecanismosPosibles({ 'contrafactual.anularStops': false }).length, 1);
  assert.equal(mecanismosPosibles({}).length, 0); assert.equal(MECANISMOS.length, 6);
  assert.equal(mecanismosPosibles({ 'derivados.cobertura': 'subasta' })[0].valor, 'fuera'); assert.equal(mecanismosPosibles({ 'derivados.cobertura': 'no' }).length, 0);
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
  assert.deepEqual(resumenHechos([{ cumple: true, calibra: true }, { cumple: false, calibra: true }, { cumple: null, calibra: false }, { cumple: true, calibra: false }]), { medidos: 3, cumplen: 2, calibran: 2, cumplenCalibran: 1, comprueban: 1, cumplenComprueban: 1 });
  // Las etiquetas dicen lo mismo que ESPECIFICACION.md: qué se ajustó, qué se comprobó y qué viene puesto desde fuera.
  const con = (id) => HECHOS.filter((x) => etiquetasDe(x).includes(id)).map((x) => x.n);
  assert.deepEqual(con('calibra'), [1, 2, 3, 4, 5, 6, 7, 8, 9, 14, 15]); assert.deepEqual(con('comprueba'), [10, 11, 12, 13, 16, 17]);
  assert.deepEqual(con('puesto'), [6, 7, 13]); assert.deepEqual(con('ayuda'), [1, 8, 12]);
  for (const x of HECHOS) { assert.equal(DE_FUERA[x.n].sin.length, 1 + (x.tambien || []).length); assert.ok(valoresDe(x, DE_FUERA[x.n].sin).every((t) => t && !/undefined|NaN/.test(t))); }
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

test('experimentos: medidas y cambios con su nombre en español y su unidad', () => {
  const est = [{ etiqueta: 'momentum', nombre: 'Momentum' }, { etiqueta: 'mono', nombre: 'Mono' }];
  assert.match(escribir(medida('crashesDecada'), 1.25), /^1,3 por década$/); assert.match(escribir(medida('perP90'), 18.2), /18,2 veces/);
  assert.match(escribir(medida('volIndice'), 0.139), /13,9.%/); assert.match(escribir(medida('volIndice'), -0.02, { dif: true }), /^−2,0.p/);
  assert.equal(medida('estrategias.momentum.ventaja', est).nombre, 'Momentum: frente al índice, al año');
  assert.equal(nombreEstrategia('mono#3', est), 'Mono n.º 3'); assert.equal(nombreEstrategia('momentum#gemela', est), 'Momentum (gemela)');
  assert.equal(medida('loQueSea').conocida, false);
  assert.deepEqual(porGrupos(['volIndice', 'crashesDecada', 'nuevaRara']).map((g) => g.medidas.length), [1, 1, 1]);
  assert.deepEqual(cambiosEnPalabras({ 'moda.F': 0, 'banco.margen': false, 'central.sesgo': -0.02, 'evolucion.control': 'ligaMonos' }, PARAMETROS).map((t) => t.split(': ')[1]), ['0', 'Nadie', '−2 puntos', 'Liga de monos']);
  const b = { columnas: ['ventaja', 'cuotaFinal'], estrategias: { a: [[0.01, 0, 0.02], [0.5, 0, 1]], b: [[0.03, 0.01, 0.05], [0.2, 0, 1]], c: [[-0.05, -0.06, -0.04], [0.3, 0, 1]] },
    comparacion: [{ etiqueta: 'a', pHolm: 0.4 }, { etiqueta: 'b', pHolm: 0.01, superaMonos: false }, { etiqueta: 'c', pHolm: 0.01, superaMonos: false }] };
  assert.deepEqual(estrategiasDeBrazo(b).map((f) => [f.etiqueta, f.veredicto]), [['b', 'gana, pero no más que un mono con suerte'], ['a', 'puede ser suerte'], ['c', 'pierde con claridad']]);
  assert.deepEqual(estrategiasDeBrazo({}), []);
});

test('experimentos: descripcion.md se lee sin HTML', () => {
  const b = bloques('# Título\n\nUn párrafo\nen dos líneas.\n\n- uno\n- dos\n  sigue\n\n1. a\n\n| A | B |\n|---|---|\n| 1 | 2 |\n');
  assert.deepEqual(b.map((x) => x.tipo), ['titulo', 'parrafo', 'lista', 'lista', 'tabla']);
  assert.equal(b[1].texto, 'Un párrafo en dos líneas.'); assert.deepEqual(b[2].puntos, ['uno', 'dos sigue']); assert.deepEqual(b[4].filas, [['1', '2']]);
  assert.deepEqual(trozos('a **b** `c` [d](https://e.es) [f](javascript:x) 2*3*4').map((t) => t.tipo), ['texto', 'negrita', 'texto', 'codigo', 'texto', 'enlace', 'texto', 'texto', 'texto']);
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
  assert.equal(cascada(x.descomposicion).length, 4);
  const { hechos } = hechosEstilizados(e);
  assert.equal(hechos.length, 17);
  assert.ok(hechos.every((q) => [true, false, null].includes(q.cumple)));
  const g = ganadoresPerdedores(e.empresas);
  assert.ok(g.total > 0);
  const claves = Object.keys(aplanar(resumenSimulacion(e)));
  assert.ok(claves.length > 100);
  assert.deepEqual(claves.filter((k) => !medida(k, []).conocida), [], 'medidas del análisis sin nombre en español');
});

test('inercia: una serie al azar da lo mismo a cualquier plazo; una que se encadena, más cuanto más largo', () => {
  let s = 7;
  const azar = () => { s = (s * 48271) % 2147483647; return s / 2147483647 - 0.5; };
  const serie = (parte) => { const p = [100]; let r = 0; for (let i = 0; i < 252 * 60; i++) { r = parte * r + azar() * 0.02; p.push(p[i] * Math.exp(r)); } return p; };
  const a = inercia(serie(0)), b = inercia(serie(0.9));
  assert.ok(Math.abs(a.volMes / a.volDia - 1) < 0.1 && Math.abs(a.volAnio / a.volDia - 1) < 0.25 && Math.abs(a.acfMes) < 0.1);
  assert.ok(b.volMes > 1.5 * b.volDia);
  assert.ok(Number.isNaN(inercia([1, 1.1, 1.05]).volAnio) && Number.isNaN(inercia([1, 1.1, 1.05]).acfMes));
});
