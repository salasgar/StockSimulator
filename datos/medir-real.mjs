// Mide la bolsa real con las MISMAS funciones que miden la simulada. Los datos no están en el repositorio: hay que bajarlos a una carpeta.
//   node datos/medir-real.mjs <carpeta>
//  · F-F_Research_Data_Factors_daily.csv   https://mba.tuck.dartmouth.edu/pages/faculty/ken.french/data_library.html
//  · shiller.json   [[año.mes, precio, dividendo, beneficio, IPC], …], sacado de ie_data.xls, http://www.econ.yale.edu/~shiller/data.htm
//  · all_stocks_5yr.csv   https://raw.githubusercontent.com/plotly/datasets/master/all_stocks_5yr.csv
//  · trnr.json   https://api.worldbank.org/v2/country/USA;WLD/indicator/CM.MKT.TRNR?format=json&per_page=600
// El índice sin dividendos es la rentabilidad de French (Mkt-RF + RF) menos la rentabilidad por dividendo del S&P de ese mes (Shiller) / 252.
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import * as H from '../js/motor/analisis/hechos.js';
import * as E from '../js/motor/analisis/estadistica.js';

const carpeta = process.argv[2], leer = (f) => readFileSync(join(carpeta, f), 'utf8'), tres = (x) => E.redondo(x, 3);
const lineas = leer('F-F_Research_Data_Factors_daily.csv').split('\n').map((l) => l.split(',')).filter((l) => /^\d{8}$/.test(l[0].trim()));
const fecha = lineas.map((l) => +l[0]), letras = lineas.map((l) => +l[4] / 100), bolsa = lineas.map((l, i) => +l[1] / 100 + letras[i]);
const shiller = JSON.parse(leer('shiller.json')), N = fecha.length, dia = (d) => { const k = fecha.findIndex((x) => x >= d); return k < 0 ? N : k; };
const dividendo = new Map(shiller.filter((x) => x[2]).map((x) => [Math.round(x[0] * 100), x[2] / x[1]]));
let d = 0.015;
const precio = bolsa.map((x, i) => { d = dividendo.get(Math.floor(fecha[i] / 100)) ?? d; return x - d / 252; });
const ventanas = [[1926, 2027]];
for (let a = 1927; a + 40 <= 2027; a += 10) ventanas.push([a, a + 40]);
const filas = {};
for (const [a, b] of ventanas) {
  const i = dia(a * 10000 + 101), j = dia(b * 10000 + 101), corte = (x) => E.acumular(x.slice(i, j)), pe = E.ordenar(shiller.filter((x) => x[3] && x[0] >= a && x[0] < b).map((x) => x[1] / x[3]));
  const s = shiller.filter((x) => x[0] >= a && x[0] < b && x[2]), m = H.medidasPrecio(corte(precio));
  let w = 1;
  for (let k = 1; k < s.length; k++) w *= (s[k][1] + s[k][2] / 12) / s[k - 1][1];
  m.rentReal = (w * s[0][4] / s[s.length - 1][4]) ** (12 / (s.length - 1)) - 1;
  m.prima = (1 + E.anualizada(corte(bolsa))) / (1 + E.anualizada(corte(letras))) - 1;
  m.perMediano = E.cuantilDe(pe, 0.5); m.perAmplitud = E.cuantilDe(pe, 0.9) / E.cuantilDe(pe, 0.1);
  m.noCumple = H.juzgar(m).filter((h) => h.cumple === false).map((h) => h.id).join(' ') || 'ninguno';
  filas[`${a}-${b - 1}`] = m;
}
console.log('Índice de EE. UU. por ventanas; `noCumple` = los hechos que la bolsa real no cumpliría en esa ventana');
for (const [k, m] of Object.entries(filas)) console.log(k, JSON.stringify(Object.fromEntries(Object.entries(m).map(([c, v]) => [c, typeof v === 'number' ? tres(v) : v]))));

if (existsSync(join(carpeta, 'all_stocks_5yr.csv'))) {
  const l = leer('all_stocks_5yr.csv').trim().split('\n').slice(1).map((x) => x.split(',')), dias = [...new Set(l.map((x) => x[0]))].sort(), pos = new Map(dias.map((x, i) => [x, i])), todas = new Map();
  for (const x of l) {
    if (!todas.has(x[6])) todas.set(x[6], { cierre: new Float64Array(dias.length).fill(NaN), volumen: new Float64Array(dias.length).fill(NaN) });
    const z = todas.get(x[6]), i = pos.get(x[0]);
    z.cierre[i] = +x[4]; z.volumen[i] = +x[5];
  }
  const s = [...todas.values()], medio = [];
  for (let t = 1; t < dias.length; t++) medio.push(E.media(s.map((z) => z.cierre[t] / z.cierre[t - 1] - 1)));
  const m = H.medidasEmpresas(s, E.acumular(medio)), una = (f) => { const v = E.ordenar(s.map(f)); return [0.1, 0.5, 0.9].map((p) => tres(E.cuantilDe(v, p))); };
  console.log(`\n${s.length} acciones del S&P 500, ${dias[0]} a ${dias[dias.length - 1]}`, JSON.stringify(Object.fromEntries(Object.entries(m).map(([k, v]) => [k, tres(v)]))));
  console.log('percentiles 10, 50 y 90 · volatilidad', una((z) => E.desviacion(E.rentabilidades(z.cierre)) * Math.sqrt(252)), '· |r| con volumen', una((z) => E.correlacion(E.absolutos(E.rentabilidades(z.cierre)), H.volumenRelativo(z.volumen).subarray(1))));
  console.log('correlación semanal por años', [0, 1, 2, 3, 4].map((k) => tres(E.correlacionMedia(s.map((z) => E.rentabilidades(z.cierre.subarray(k * 252, (k + 1) * 252), 5))))));
}
if (existsSync(join(carpeta, 'trnr.json'))) for (const p of ['USA', 'WLD']) {
  const v = JSON.parse(leer('trnr.json'))[1].filter((x) => x.countryiso3code === p && x.value !== null), o = E.ordenar(v.map((x) => x.value / 100));
  console.log(`rotación ${p}, ${v[v.length - 1].date}-${v[0].date}: mínimo ${tres(o[0])}, mediana ${tres(E.cuantilDe(o, 0.5))}, máximo ${tres(o[o.length - 1])}`);
}
