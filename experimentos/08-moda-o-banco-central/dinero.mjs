// El análisis de la segunda parte (dinero.json): la moda medida en dinero, y de qué depende la respuesta. Escrito antes de tener resultados.
//   node experimentos/08-moda-o-banco-central/dinero.mjs [--semillas 601-610]        escribe dinero-resultados.json
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { escribirAtomico } from '../../laboratorio/comun.mjs';
import { efecto, leer, media, mediana, opciones, R } from '../07-por-que-hay-crashes/comun.mjs';
import { crearVeredicto, mas, medir, tot } from './medir.mjs';

const AQUI = fileURLToPath(new URL('.', import.meta.url)), op = opciones(process.argv.slice(2)), d = await leer(op.experimento || join(AQUI, 'dinero.json'), op), { inf, bur, S, celda, def } = d, veredicto = crearVeredicto(inf);
const ref = celda.get('F1-M0-A1'), normal = { r: mediana(ref.map((x) => mediana(x.extra.semanal.carestia))), n: mediana(ref.map((x) => mediana(tot(x)))) };
const valores = new Map([...celda].map(([id, l]) => { const propia = mediana(l.map((x) => mediana(tot(x)))), f = l.map((x) => medir(x, normal, propia, bur)); return [id, Object.fromEntries(Object.keys(f[0]).map((k) => [k, f.map((x) => x[k])]))]; }));
const MEDIDAS = { burbujaMedia: 0.03, carestiaMedia: 0.03, oscilacion: 0.03, crashesSiglo: 3, nivelMedio: 0.03, efectoTipos: 0.03 }, DECIDEN = ['burbujaMedia', 'carestiaMedia', 'oscilacion', 'crashesSiglo'];
const limpio = (e) => { const { valores: _, ...x } = e; return x; }, prom = (l) => l[0].map((_, s) => media(l.map((v) => v[s])));
const de = (k, a, b) => mas(valores.get(`${a}-A1`)[k], valores.get(`${b}-A1`)[k], -1), ver = (k, a, b) => limpio(efecto(inf, de(k, a, b)));
/** f0m0, f0m2, f1m0, f1m2: las cuatro esquinas (sin moda o con ella; banco central normal, o dinero barato y rescate). */
const esquinas = (k, a, b, c, e) => { const x = veredicto(prom([de(k, c, a), de(k, e, b)]), prom([de(k, b, a), de(k, e, c)]), mas(de(k, e, c), de(k, b, a), -1), MEDIDAS[k]); for (const q of ['moda', 'bancoCentral', 'interaccion']) x[q] = limpio(x[q]); return x; };
const CASOS = {
  gente: ['F0-M0', 'F0-M2', 'F2-M0', 'F2-M2'], dinero: ['F0-M0', 'F0-M2', 'd.F2-M0', 'd.F2-M2'],
  'gente, moda 0,35': ['F0-M0', 'F0-M2', 'm35.F2-M0', 'm35.F2-M2'], 'dinero, moda 0,35': ['F0-M0', 'F0-M2', 'm35.d.F2-M0', 'm35.d.F2-M2'],
  'gente, tipos a la mitad': ['F0-M0', 'n05.F0-M2', 'F2-M0', 'n05.F2-M2'], 'dinero, tipos a la mitad': ['F0-M0', 'n05.F0-M2', 'd.F2-M0', 'n05.d.F2-M2'],
};
const A = { normal: { conTiposDeHoy: R(normal.r), conTipoNeutral: R(normal.n) }, casos: {}, general: {}, depende: {}, dosis: {}, control: {}, partes: {}, mandos: {} };
for (const [c, q] of Object.entries(CASOS)) {
  A.casos[c] = Object.fromEntries(Object.keys(MEDIDAS).map((k) => [k, esquinas(k, ...q)]));
  const v = DECIDEN.slice(0, 3).map((k) => A.casos[c][k].veredicto);
  A.general[c] = { burbujas: v.every((x) => x === v[0]) ? v[0] : 'depende de qué se llame burbuja', crashes: A.casos[c].crashesSiglo.veredicto };
}
for (const c of ['gente', 'dinero']) for (const [n, z] of [['exposicion.moda', 'moda 0,35'], ['la reacción a los tipos', 'tipos a la mitad']]) {
  const cambian = DECIDEN.filter((k) => A.casos[c][k].veredicto !== A.casos[`${c}, ${z}`][k].veredicto);
  A.depende[`${c}: ${n}`] = { depende: cambian.length > 0, cambian };
}
for (const k of Object.keys(MEDIDAS)) {
  A.dosis[k] = Object.fromEntries(['F2', 'F3', 'd.F1', 'd.F2', 'd.F3', 'm35.F2', 'm35.F3', 'm35.d.F2'].map((f) => [f, ver(k, `${f}-M0`, 'F0-M0')]));
  A.dosis[k].bancoConModa = Object.fromEntries(['F2', 'F3', 'd.F1', 'd.F2', 'd.F3'].map((f) => [f, ver(k, `${f}-M2`, `${f}-M0`)]));
  A.dosis[k].bancoSinModa = ver(k, 'F0-M2', 'F0-M0');
  A.control[k] = { dineroEnManosDelAzar: ver(k, 'd.mono-M0', 'F0-M0'), modaMenosControl: ver(k, 'd.F2-M0', 'd.mono-M0') };
  A.partes[k] = { soloEstrategia: ver(k, 'd.Fe-M0', 'F0-M0'), contagio: ver(k, 'd.F2-M0', 'd.Fe-M0'), tenerElDinero: ver(k, 'd.F2-M0', 'F2-M0'), tenerElDineroMucha: ver(k, 'd.F3-M0', 'F3-M0') };
}
for (const b of def.brazos) {
  const l = celda.get(b.id), v = valores.get(b.id), x = l[0].extra.dinero;
  A.mandos[b.id] = { nombre: b.nombre, parteDelDinero: R(media(v.cuotaFomo)), tipoMedio: R(media(v.tipoMedio)), crashesSiglo: R(media(v.crashesSiglo)), volIndice: R(media(v.volIndice)), burbujaMedia: R(media(v.burbujaMedia)), carestiaMedia: R(media(v.carestiaMedia)), oscilacion: R(media(v.oscilacion)), nivelMedio: R(media(v.nivelMedio)),
    ...(x ? { antesDeCambiar: R(media(l.map((y) => y.extra.dinero.antes))), despues: R(media(l.map((y) => y.extra.dinero.despues))), cambiosAlMes: R(media(l.map((y) => y.extra.dinero.cambiosAlMes)), 1) } : {}) };
}
const texto = JSON.stringify({ formato: 1, id: def.id, titulo: def.titulo, version: def.version, codigo: d.motor.codigo, modelo: d.modelo, anios: def.anios, calentamiento: def.calentamiento, semillas: S, analisis: A,
  valores: Object.fromEntries([...valores].map(([id, v]) => [id, Object.fromEntries(DECIDEN.map((k) => [k, v[k].map((x) => R(x, 3))]))])) });
escribirAtomico(join(d.carpeta, 'dinero-resultados.json'), texto + '\n');
console.log(`dinero-resultados.json: ${Buffer.byteLength(texto)} bytes`);
if (process.argv.includes('--ver')) console.log(JSON.stringify(A, (k, v) => (v && typeof v === 'object' && 'aFavor' in v ? `${v.media} [${v.bajo}; ${v.alto}] ${v.aFavor}/${v.n}` : v), 1));
