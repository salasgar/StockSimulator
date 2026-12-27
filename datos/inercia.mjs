// ¿Tiene inercia el índice? Cuánto se mueve la bolsa medida día a día, mes a mes y año a año, en la simulada y en la real, con las mismas cuentas.
// No es uno de los 17 hechos. La autocorrelación mensual se añadió a la calibración en la versión 5 del modelo; lo demás solo se mira. Escribe datos/inercia.json.
//   node datos/inercia.mjs <carpeta con F-F_Research_Data_Factors_daily.csv>      (de dónde sale: datos/medir-real.mjs)
//   node datos/inercia.mjs      sin carpeta, solo vuelve a medir el simulador: lo de la bolsa real se queda como estaba
// · volatilidad a q días: desviación típica de lo que gana la bolsa en q días seguidos (en logaritmo, todas las ventanas), pasada a un año.
//   En una serie sin inercia ni rebote sale lo mismo a cualquier plazo.
// · autocorrelación mensual: cuánto se parece un mes (21 sesiones) al anterior.
// · crashes por siglo: caídas del 20 % o más en 42 sesiones o menos, con la función del programa. Todo con dividendos.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { crearMundo, avanzarDia } from '../js/motor/motor.js';
import { detectarCrashes } from '../js/motor/analisis/crashes.js';
import { acumular, autocorrelacion, mediana } from '../js/motor/analisis/estadistica.js';

const AQUI = dirname(fileURLToPath(import.meta.url)), ANIO = 252, R = (x) => Number(x.toFixed(4));
/** r: rentabilidades diarias en logaritmo. */
function medir(r) {
  const n = r.length, m = r.reduce((a, b) => a + b, 0) / n, c = [0];
  for (const x of r) c.push(c.at(-1) + x - m);
  const vol = (q) => { let s = 0; for (let i = 0; i + q <= n; i++) s += (c[i + q] - c[i]) ** 2; return Math.sqrt(s / (n - q + 1) / q * n / (n - q + 1) * ANIO); };
  const meses = Array.from({ length: Math.floor(n / 21) }, (_, k) => c[21 * k + 21] - c[21 * k]), h = n >> 1;
  return { volDia: R(vol(1)), volMes: R(vol(21)), volTrimestre: R(vol(63)), volAnio: R(vol(ANIO)), acfMes: R(autocorrelacion(meses, 1)), acfDia: R(autocorrelacion(r, 1)),
    acfDiaPrimeraMitad: R(autocorrelacion(r.slice(0, h), 1)), acfDiaSegundaMitad: R(autocorrelacion(r.slice(h), 1)), crashesSiglo: R(detectarCrashes(acumular(r.map((x) => Math.exp(x) - 1))).length / (n / ANIO) * 100) };
}
const juntar = (l) => ({ mediana: Object.fromEntries(Object.keys(l[0].m).map((k) => [k, R(mediana(l.map((x) => x.m[k])))])), minimo: Object.fromEntries(Object.keys(l[0].m).map((k) => [k, Math.min(...l.map((x) => x.m[k]))])),
  maximo: Object.fromEntries(Object.keys(l[0].m).map((k) => [k, Math.max(...l.map((x) => x.m[k]))])), cada: Object.fromEntries(l.map((x) => [x.id, x.m])) });
function simulada(cambios) {
  return juntar([401, 402, 403, 404, 405, 406, 407, 408].map((s) => {
    const m = crearMundo(cambios, s), t = [];
    for (let d = 0; d < 45 * ANIO; d++) { avanzarDia(m); if (d >= 5 * ANIO - 1) t.push(m.mercado.indTotal); }
    return { id: s, m: medir(t.slice(1).map((x, i) => Math.log(x / t[i]))) };
  }));
}
const medirReal = (carpeta) => {
  const l = readFileSync(join(carpeta, 'F-F_Research_Data_Factors_daily.csv'), 'utf8').split('\n').map((x) => x.split(',')).filter((x) => /^\d{8}$/.test(x[0].trim()));
  const real = l.map((x) => [+x[0], Math.log(1 + (+x[1] + +x[4]) / 100)]), tramo = (a, b) => ({ id: `${a}-${b}`, m: medir(real.filter((x) => x[0] >= a * 1e4 && x[0] < (b + 1) * 1e4).map((x) => x[1])) });
  return { ventanas: juntar([1927, 1937, 1947, 1957, 1967, 1977, 1987].map((a) => tramo(a, a + 39))), todo: medir(real.map((x) => x[1])) };
};
const r = { titulo: 'La inercia del índice: cuánto se mueve la bolsa según el plazo con que se mida', como: 'node datos/inercia.mjs <carpeta>',
  fuente: 'Bolsa de EE. UU.: Kenneth R. French, Data Library, factores diarios (CRSP), con dividendos; ventanas de 40 años, que se solapan. Simulador: semillas 401 a 408, 40 años tras 5 de rodaje.',
  real: process.argv[2] ? medirReal(process.argv[2]) : JSON.parse(readFileSync(join(AQUI, 'inercia.json'), 'utf8')).real,
  simulador: simulada({}), sinNoticiasDeFuera: simulada({ 'economia.prima': 0, 'economia.rachas': 0 }) };
writeFileSync(join(AQUI, 'inercia.json'), JSON.stringify(r, null, 1) + '\n');
for (const [k, x] of Object.entries({ real: r.real.ventanas, simulador: r.simulador, 'sin prima ni rachas': r.sinNoticiasDeFuera })) for (const c of ['minimo', 'mediana', 'maximo']) console.log(k.padEnd(20), c.padEnd(8), JSON.stringify(x[c]));
console.log('1926-2026', JSON.stringify(r.real.todo));
