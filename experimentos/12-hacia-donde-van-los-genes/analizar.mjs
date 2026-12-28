// El análisis del experimento 12, escrito antes de tener resultados.   node experimentos/12-hacia-donde-van-los-genes/analizar.mjs
// Lee las salidas de experimentos/09-se-extingue-el-fomo/lote.mjs y escribe resultados.json.
// Cada gen, en su escala de siembra (0 a 1). Cambio de una estrategia = media de sus vivos al final menos al acabar el rodaje (si sigue viva al final).
// Gen común: en cada bolsa, la media de ese cambio entre estrategias vivas, cada una con el mismo peso. Gen propio (perCompra del PER, L del Apalancado): el cambio en su estrategia.
// Los testigos se miden exactamente igual (media entre estrategias para compararlos con un gen común; en la misma estrategia, con uno propio). SELECCIONADO: la media
// entre bolsas supera en valor absoluto al percentil 95 de |testigo| (los dos testigos, todas las bolsas del brazo) y tiene el mismo signo en 5 de 6 bolsas o más.
import { escribir, leer, efecto, media, opciones, R } from '../07-por-que-hay-crashes/comun.mjs';

const op = opciones(process.argv.slice(2)), d = await leer('12', op), { inf, S, celda } = d;
const COMUNES = ['periodo', 'colchon', 'n', 'banda', 'prisa', 'nervio', 'sensTipo', 'atencion', 'gregario'], TESTIGOS = ['testigo1', 'testigo2'], PROPIOS = { perCompra: 'per', L: 'apalancado' };
const cambioEn = (x, e, g) => { const v = x.extra.genes[e] && x.extra.genes[e][g]; if (!v) return NaN; const a = v.find((y) => y !== null), z = v[v.length - 1]; return a === undefined || z === null ? NaN : z - a; };
const etiquetas = (x) => Object.keys(x.extra.genes);
const comun = (x, g) => media(etiquetas(x).map((e) => cambioEn(x, e, g)).filter(Number.isFinite));
const p95 = (v) => { const o = v.filter(Number.isFinite).map(Math.abs).sort((a, b) => a - b); return o.length ? o[Math.min(o.length - 1, Math.floor(0.95 * o.length))] : NaN; };
function medir(x) {
  const r = {};
  for (const g of [...COMUNES, ...TESTIGOS]) r[g] = comun(x, g);
  for (const [g, e] of Object.entries(PROPIOS)) { r[g] = cambioEn(x, e, g); for (const t of TESTIGOS) r[`${t}.${e}`] = cambioEn(x, e, t); }
  r.rotacion = x.resumen.medidas.rotacion; r.crashesDecada = x.resumen.medidas.crashesDecada; r.vivos = x.extra.vivos;
  r.estrategiasVivas = etiquetas(x).filter((e) => (x.extra.gente[e] || []).slice(-1)[0] > 0).length;
  return r;
}
const valores = new Map([...celda].map(([id, l]) => { const f = l.map(medir); return [id, Object.fromEntries(Object.keys(f[0]).map((k) => [k, f.map((y) => y[k])]))]; }));
const analisis = { genes: {}, comisionUnoFrenteACero: {}, veredicto: {} };
for (const [id, v] of valores) {
  const lindeComun = p95(TESTIGOS.flatMap((t) => v[t])), g = analisis.genes[id] = { lindeTestigos: R(lindeComun) };
  const juzgar = (k, linde) => { const w = v[k].filter(Number.isFinite), mu = media(w), mismo = w.filter((y) => Math.sign(y) === Math.sign(mu)).length;
    return { media: R(mu), linde: R(linde), mismoSigno: mismo, n: w.length, seleccionado: Math.abs(mu) > linde && mismo >= Math.max(5, w.length - 1) }; };
  for (const k of COMUNES) g[k] = juzgar(k, lindeComun);
  for (const [k, e] of Object.entries(PROPIOS)) g[k] = juzgar(k, p95(TESTIGOS.flatMap((t) => v[`${t}.${e}`])));
  // Añadido al revisar: el listón tal como lo escribe la ficha, con cada testigo de cada estrategia y cada bolsa por separado, sin hacer la media entre estrategias.
  const sueltos = celda.get(id).flatMap((x) => etiquetas(x).flatMap((e) => TESTIGOS.map((t) => cambioEn(x, e, t)))).filter(Number.isFinite);
  g.lindeDeLaFicha = R(p95(sueltos));
  g.testigos = Object.fromEntries(TESTIGOS.map((t) => [t, R(media(v[t].filter(Number.isFinite)))]));
}
const dif = (a, b, k) => S.map((_, s) => valores.get(a)[k][s] - valores.get(b)[k][s]);
for (const k of [...COMUNES, ...Object.keys(PROPIOS), 'rotacion', 'crashesDecada']) analisis.comisionUnoFrenteACero[k] = efecto(inf, dif('c1', 'c0', k));
const pe = analisis.comisionUnoFrenteACero.periodo;
analisis.veredicto.comision = pe.bajo > 0 ? 'la comisión hace operar menos' : pe.alto < 0 ? 'la comisión hace operar más' : 'no se sabe';
analisis.veredicto.seleccionados = Object.fromEntries([...valores.keys()].map((id) => [id, Object.entries(analisis.genes[id]).filter(([, x]) => x && x.seleccionado).map(([k, x]) => `${k} ${x.media > 0 ? 'sube' : 'baja'}`)]));
for (const e of Object.values(analisis.comisionUnoFrenteACero)) delete e.valores;
escribir(d, valores, 'c0', analisis, { brazos: ['periodo', 'colchon', 'n', 'perCompra', 'L', 'testigo1', 'testigo2', 'rotacion', 'crashesDecada', 'vivos', 'estrategiasVivas'], diferencias: ['periodo', 'colchon', 'n', 'perCompra', 'L', 'rotacion'] });
console.log(JSON.stringify(analisis, null, 1));
