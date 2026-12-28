// El análisis del experimento 11, escrito antes de tener resultados.   node experimentos/11-rescate-del-banco-central/analizar.mjs
// Lee las salidas de experimentos/07-por-que-hay-crashes/lote.mjs (el obrero que guarda cada crash y series semanales) y escribe resultados.json.
import { escribir, leer, efecto, media, opciones, R } from '../07-por-que-hay-crashes/comun.mjs';

const op = opciones(process.argv.slice(2)), d = await leer('11', op), { inf, S, celda } = d;
const base = celda.get('R0'), b0 = base.map((x) => { const v = x.extra.semanal.carestia.filter(Number.isFinite).sort((a, b) => a - b); return v[v.length >> 1]; });
function medir(x, s) {
  const c = x.extra.crashes, w = x.extra.semanal;
  let pico = 0, peor = 0;
  for (const g of w.global) { if (g > pico) pico = g; if (g / pico - 1 < peor) peor = g / pico - 1; }
  const B = w.carestia.filter(Number.isFinite).map((y) => Math.max(0, y - b0[s]));
  return { crashesSiglo: c.length * 100 / x.anios, profundidad: c.length ? media(c.map((y) => -y.caida)) : NaN, peorCaida: -peor, burbuja: media(B), credito: x.resumen.contexto.credito, tipo: x.resumen.contexto.tipo, volIndice: x.resumen.medidas.volIndice };
}
const valores = new Map([...celda].map(([id, l]) => { const f = l.map(medir); return [id, Object.fromEntries(Object.keys(f[0]).map((k) => [k, f.map((y) => y[k])]))]; }));
const MEDIDAS = Object.keys(valores.get('R0'));
const dif = (a, b, k) => S.map((_, s) => valores.get(a)[k][s] - valores.get(b)[k][s]).filter(Number.isFinite);       // profundidad: solo bolsas con crashes en los dos

const analisis = { medias: {}, frenteASinRescate: {}, compensadoFrenteANo: {}, control: {}, veredicto: {} };
for (const id of valores.keys()) analisis.medias[id] = Object.fromEntries(MEDIDAS.map((k) => [k, R(media(valores.get(id)[k].filter(Number.isFinite)))]));
for (const id of ['R1', 'R1c', 'R2', 'R2c']) analisis.frenteASinRescate[id] = Object.fromEntries(MEDIDAS.map((k) => [k, efecto(inf, dif(id, 'R0', k))]));
for (const g of ['R1', 'R2']) analisis.compensadoFrenteANo[g] = Object.fromEntries(MEDIDAS.map((k) => [k, efecto(inf, dif(`${g}c`, g, k))]));
for (const id of ['R1c', 'R2c']) { const t = analisis.frenteASinRescate[id].tipo.media; analisis.control[id] = { tipoDeMas: t, vale: Math.abs(t) <= 0.002 }; }
for (const id of ['R1', 'R1c', 'R2', 'R2c']) {
  const f = analisis.frenteASinRescate[id], peor = f.profundidad.bajo > 0 || f.peorCaida.bajo > 0, menos = f.crashesSiglo.alto < 0;
  analisis.veredicto[id] = menos && !peor ? 'evita crashes' : peor ? 'los aplaza y agranda' : 'no hace nada';
}
// Añadido al revisar: la burbuja se mide contra lo que valen las empresas con los tipos de hoy, y con tipos más bajos valen más. Esto es lo mismo contra lo que valdrían con los tipos normales: ln(P/V con tipos normales), media de los 20 años.
const neutral = new Map([...celda].map(([id, l]) => [id, l.map((x) => { const w = x.extra.semanal; return media(w.carestia.map((y, k) => y + w.T[k]).filter(Number.isFinite)); })]));
analisis.precioConTiposNormales = Object.fromEntries(['R1', 'R1c', 'R2', 'R2c'].map((id) => { const e = efecto(inf, S.map((_, s) => neutral.get(id)[s] - neutral.get('R0')[s])); delete e.valores; return [id, e]; }));
for (const g of [...Object.values(analisis.frenteASinRescate), ...Object.values(analisis.compensadoFrenteANo)]) for (const e of Object.values(g)) delete e.valores;
escribir(d, valores, 'R0', analisis);
console.log(JSON.stringify(analisis, null, 1));
