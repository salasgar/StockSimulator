// El análisis del experimento 06, escrito antes de tener resultados.   node experimentos/06-cuanta-indexacion/analizar.mjs [--parcial si]
// Lee las salidas de experimentos/09-se-extingue-el-fomo/lote.mjs (el obrero que guarda ln(P/V) de cada empresa) y escribe resultados.json.
import { escribir, leer, efecto, media, opciones, R } from '../07-por-que-hay-crashes/comun.mjs';

const op = opciones(process.argv.slice(2)), d = await leer('06', op), { inf, S, celda } = d;
const NIVELES = [10, 30, 50, 70, 90], col = (x, e) => { const f = x.resumen.estrategias.filas[e]; return f ? f[x.resumen.estrategias.columnas.indexOf('ventaja')] : NaN; };
const medir = (x) => ({
  precioTotal: x.extra.precio.total, precioDispersion: x.extra.precio.dispersion, rotacion: x.resumen.medidas.rotacion, crashesDecada: x.resumen.medidas.crashesDecada, volIndice: x.resumen.medidas.volIndice,
  ventajaPer: col(x, 'per'), ventajaValorIntrinseco: col(x, 'valor-intrinseco'), ventajaContraria: col(x, 'contraria'), ventajaIndexado: col(x, 'indexado'), ventajaComprarMantener: col(x, 'comprar-mantener'),
});
const valores = new Map([...celda].map(([id, l]) => { const f = l.map(medir); return [id, Object.fromEntries(Object.keys(f[0]).map((k) => [k, f.map((x) => x[k])]))]; }));
const dif = (a, b, k) => S.map((_, s) => valores.get(a)[k][s] - valores.get(b)[k][s]);
const MEDIDAS = Object.keys(valores.get('ix10'));

const analisis = { nivel: {}, noventaMenosDiez: {}, frenteAlControl: {}, veredicto: {} };
for (const g of ['ix', 'cm']) for (const n of NIVELES) analisis.nivel[`${g}${n}`] = Object.fromEntries(MEDIDAS.map((k) => [k, R(media(valores.get(`${g}${n}`)[k].filter(Number.isFinite)))]));
for (const g of ['ix', 'cm']) analisis.noventaMenosDiez[g] = Object.fromEntries(MEDIDAS.map((k) => [k, efecto(inf, dif(`${g}90`, `${g}10`, k))]));
for (const n of NIVELES) analisis.frenteAlControl[n] = Object.fromEntries(MEDIDAS.map((k) => [k, efecto(inf, dif(`ix${n}`, `cm${n}`, k))]));

// Veredictos de la ficha: con el 90 % frente al 10 %, y frente al control al mismo nivel.
const juicio = (e, base, umbral) => (e.bajo > 0 ? (e.media >= umbral * Math.abs(base) ? 'sube' : 'sube poco') : e.alto < 0 ? 'baja' : e.alto >= umbral * Math.abs(base) || e.bajo <= -umbral * Math.abs(base) ? 'no se sabe' : 'no se nota');
for (const k of ['precioTotal', 'precioDispersion', 'rotacion', 'crashesDecada', 'ventajaPer', 'ventajaValorIntrinseco', 'ventajaContraria']) {
  const base = analisis.nivel.ix10[k], e = analisis.noventaMenosDiez.ix[k], c = analisis.frenteAlControl[90][k];
  analisis.veredicto[k] = { conIndexados: k.startsWith('precio') ? juicio(e, base, 0.05) : e.bajo > 0 ? 'sube' : e.alto < 0 ? 'baja' : 'no se sabe', frenteAlControl: c.bajo > 0 ? 'más que el control' : c.alto < 0 ? 'menos que el control' : 'igual que el control' };
}
const v = analisis.veredicto.precioTotal;
analisis.respuesta = v.conIndexados === 'sube' ? (v.frenteAlControl === 'más que el control' ? 'empeoran los precios, y es por indexarse' : 'empeoran los precios, pero no por indexarse: pasa igual con el control') : v.conIndexados;
for (const g of Object.values(analisis.noventaMenosDiez)) for (const e of Object.values(g)) delete e.valores;
for (const g of Object.values(analisis.frenteAlControl)) for (const e of Object.values(g)) delete e.valores;
escribir(d, valores, 'ix10', analisis, { brazos: ['precioTotal', 'precioDispersion', 'rotacion', 'crashesDecada', 'ventajaPer', 'ventajaValorIntrinseco', 'ventajaContraria'], diferencias: ['precioTotal', 'crashesDecada'] });
console.log(JSON.stringify({ respuesta: analisis.respuesta, veredicto: analisis.veredicto, nivelesIx: Object.fromEntries(NIVELES.map((n) => [n, analisis.nivel[`ix${n}`]])), nivelesCm: Object.fromEntries(NIVELES.map((n) => [n, analisis.nivel[`cm${n}`]])),
  noventaMenosDiez: analisis.noventaMenosDiez, frente90: analisis.frenteAlControl[90], frente70: analisis.frenteAlControl[70] }, null, 1));
