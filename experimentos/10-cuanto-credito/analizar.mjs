// El análisis del experimento 10, escrito antes de tener resultados.   node experimentos/10-cuanto-credito/analizar.mjs
// Lee las salidas de experimentos/14-apalancamiento/lote.mjs; los brazos de 10-sin-ventas/ salen de otra copia del motor (sin-ventas.mjs).
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SALIDAS, cargarExperimento, congelarMotor, importarDe, leerJson, libreria, trabajos } from '../../laboratorio/comun.mjs';
import { semillasDe } from '../14-apalancamiento/lote.mjs';
import { copiaSinVentas } from '../14-apalancamiento/sin-ventas.mjs';
import { efecto, escribir, media, R } from '../07-por-que-hay-crashes/comun.mjs';

const AQUI = dirname(fileURLToPath(import.meta.url));
async function leer(ruta, motorDe) {
  const def = cargarExperimento(ruta, {});
  if (motorDe) process.env.LAB_MOTOR = motorDe; const motor = congelarMotor(SALIDAS); if (motorDe) delete process.env.LAB_MOTOR;
  const lib = await libreria(motor), celda = new Map(), faltan = [];
  for (const b of def.brazos) celda.set(b.id, trabajos({ ...def, semillas: semillasDe(def, b) }, b, motor, lib).map((t) => {
    const x = leerJson(join(SALIDAS, def.carpeta, t.archivo));
    if (x && x.huella === t.huella && x.extra) return x;
    faltan.push(t.archivo); return null;
  }));
  if (faltan.length) throw new Error(`faltan ${faltan.length} simulaciones: ${faltan.slice(0, 4).join(', ')}…`);
  return { def, motor, lib, celda };
}
const a = await leer(join(AQUI, 'experimento.json')), b = await leer(join(AQUI, '10-sin-ventas', 'experimento.json'), copiaSinVentas(SALIDAS));
for (const [k, v] of b.celda) a.celda.set(k, v);
const inf = await importarDe(a.motor.dir, 'analisis/inferencia.js'), S = a.def.semillas;
const medir = (x) => ({
  crashesSiglo: x.extra.crashes.length * 100 / x.anios, peorCaida: -x.extra.caidaMaxima, volIndice: x.resumen.medidas.volIndice,
  obligadas: (x.extra.forzadas.llamada || 0) + (x.extra.forzadas.recorte || 0), ruina: x.extra.cohorte.todos.ruina, perdidaBanco: x.extra.banco.perdidoAlAnio, bancoQuiebra: x.extra.banco.quebrado ? 1 : 0,
  credito: x.extra.credito.medio, burbujaSinFreno: x.resumen.medidas.perP90 > 100 ? 1 : 0, perP90: x.resumen.medidas.perP90,
});
const valores = new Map([...a.celda].map(([id, l]) => { const f = l.map(medir); return [id, Object.fromEntries(Object.keys(f[0]).map((k) => [k, f.map((y) => y[k])]))]; }));
const MEDIDAS = Object.keys(valores.get('L1')), NIV = ['1.25', '1.5', '2', '3', '4'];
const dif = (p, q, k) => S.map((_, s) => valores.get(p)[k][s] - valores.get(q)[k][s]).filter(Number.isFinite);

const analisis = { medias: {}, frenteANadie: {}, sinVentasFrenteAConVentas: {}, umbral: null, ventasObligadas: {} };
for (const id of valores.keys()) analisis.medias[id] = Object.fromEntries(MEDIDAS.map((k) => [k, R(media(valores.get(id)[k].filter(Number.isFinite)))]));
for (const L of ['F', ...NIV.map((n) => `L${n}`), ...NIV.map((n) => `L${n}.sv`)]) analisis.frenteANadie[L] = Object.fromEntries(MEDIDAS.map((k) => [k, efecto(inf, dif(L, 'L1', k))]));
for (const n of NIV) analisis.sinVentasFrenteAConVentas[n] = Object.fromEntries(MEDIDAS.map((k) => [k, efecto(inf, dif(`L${n}.sv`, `L${n}`, k))]));
// Umbral (criterio de la ficha): el primer nivel con más crashes que «1 vez» con todo el intervalo, sin ninguno por debajo que salga y sin ninguno por encima que baje.
const sale = NIV.map((n) => analisis.frenteANadie[`L${n}`].crashesSiglo.bajo > 0), primero = sale.indexOf(true);
if (primero < 0) analisis.umbral = 'no se ve';
else analisis.umbral = sale.slice(primero).every((x, k) => x || analisis.frenteANadie[`L${NIV[primero + k]}`].crashesSiglo.alto >= 0) ? `hay umbral: ${NIV[primero]} veces` : 'crece sin umbral claro';
const sube = NIV.map((n) => analisis.frenteANadie[`L${n}`].crashesSiglo.media);
if (primero >= 0 && sube.every((x, k) => k === 0 || x >= sube[k - 1] - 1) && sube[primero] < 0.5 * Math.max(...sube)) analisis.umbral += ' (pero los crashes suben poco a poco: crece sin umbral)';
for (const n of NIV) { const e = analisis.sinVentasFrenteAConVentas[n].crashesSiglo; analisis.ventasObligadas[n] = e.alto < 0 ? 'explican los crashes de más' : 'no los explican'; }
for (const g of [...Object.values(analisis.frenteANadie), ...Object.values(analisis.sinVentasFrenteAConVentas)]) for (const e of Object.values(g)) delete e.valores;
// Añadido al revisar: cuánto pesan las ventas que obliga el banco dentro de los crashes (parte de todo lo que venden los inversores), y el peor día de cada crash. Media de todos los crashes de cada nivel.
analisis.obligadasEnCrash = Object.fromEntries([...a.celda].map(([id, l]) => { const c = l.flatMap((x) => x.extra.crashes); return [id, { crashes: c.length, parte: R(media(c.map((y) => y.llamada + y.recorte))), peorDia: R(media(c.map((y) => y.peorDia || 0))) }]; }));
const def = { ...a.def, brazos: [...a.def.brazos, ...b.def.brazos] };
escribir({ def, S, inf, motor: a.motor, modelo: a.lib.VERSION_MODELO, carpeta: AQUI }, valores, 'L1', analisis, { brazos: MEDIDAS, diferencias: ['crashesSiglo', 'peorCaida', 'ruina'] });
console.log(JSON.stringify({ umbral: analisis.umbral, ventasObligadas: analisis.ventasObligadas, medias: analisis.medias, crashes: Object.fromEntries(Object.entries(analisis.frenteANadie).map(([k, v]) => [k, v.crashesSiglo])),
  sinVentas: Object.fromEntries(Object.entries(analisis.sinVentasFrenteAConVentas).map(([k, v]) => [k, { crashes: v.crashesSiglo, ruina: v.ruina, peorCaida: v.peorCaida }])) }, null, 1));
