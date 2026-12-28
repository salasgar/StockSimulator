// El análisis del experimento 09, escrito antes de tener resultados.   node experimentos/09-se-extingue-el-fomo/analizar.mjs
// Lee las salidas de lote.mjs (de esta carpeta) y escribe resultados.json. «Tarde» son las décadas 11 a 15 (desde los 100 años de selección hasta el final, a 150). La burbuja se mide con el b0 de la composición sujeta en la misma semilla (ver la ficha).
import { escribir, leer, efecto, media, mediana, opciones, R } from '../07-por-que-hay-crashes/comun.mjs';

const op = opciones(process.argv.slice(2)), d = await leer('09', op), { inf, S, celda, def } = d;
const SEM = 252 / 5, DEC = Math.ceil(def.anios / 10), desde = def.calentamiento * 252;
const b0 = celda.get('sujeta').map((x) => mediana(x.extra.carestiaSemanal.filter(Number.isFinite)));
const tramo = (v, a, z) => v.slice(Math.round(a), Math.round(z)).filter(Number.isFinite);
function medir(x, s) {
  const c = x.extra.carestiaSemanal, B = c.map((y) => (Number.isFinite(y) ? Math.max(0, y - b0[s]) : NaN)), f = x.extra.cuota.fomo.map((y) => y ?? 0);
  const burbujaDec = Array.from({ length: DEC }, (_, k) => media(tramo(B, k * 10 * SEM, (k + 1) * 10 * SEM)));
  const crashesDec = Array.from({ length: DEC }, (_, k) => x.extra.crashes.filter((y) => y.pico - desde >= k * 2520 && y.pico - desde < (k + 1) * 2520).length * 10);   // por siglo
  const fomoDec = Array.from({ length: DEC }, (_, k) => media(f.slice(k * 10 + 1, (k + 1) * 10 + 1)));
  const burbujaAnio = Array.from({ length: def.anios }, (_, k) => media(tramo(B, k * SEM, (k + 1) * SEM)));
  return { burbujaDec, crashesDec, fomoDec, fomoAnio: f.slice(1), burbujaAnio, vivos: x.extra.vivos, carestiaMedia: media(c.filter(Number.isFinite)) };
}
const m = new Map([...celda].map(([id, l]) => [id, l.map(medir)]));
const tarde = (v) => media(v.slice(10, 15)), ultima = (v) => v[v.length - 1];
const valores = new Map([...m].map(([id, l]) => [id, { fomoUltimaDecada: l.map((y) => ultima(y.fomoDec)), fomoPrimeraDecada: l.map((y) => y.fomoDec[0]), burbujaTarde: l.map((y) => tarde(y.burbujaDec)),
  burbujaTemprana: l.map((y) => media(y.burbujaDec.slice(0, 10))), crashesTarde: l.map((y) => tarde(y.crashesDec)), crashesTempranos: l.map((y) => media(y.crashesDec.slice(0, 10))), vivos: l.map((y) => y.vivos), carestiaMedia: l.map((y) => y.carestiaMedia) }]));
const dif = (a, b, k) => S.map((_, s) => valores.get(a)[k][s] - valores.get(b)[k][s]);

const analisis = { porDecada: {}, frenteASujeta: {}, oleadasFrenteASeleccion: {}, veredicto: {}, desfase: {} };
for (const [id, l] of m) analisis.porDecada[id] = { fomo: l[0].fomoDec.map((_, k) => R(media(l.map((y) => y.fomoDec[k])))), burbuja: l[0].burbujaDec.map((_, k) => R(media(l.map((y) => y.burbujaDec[k])))), crashesSiglo: l[0].crashesDec.map((_, k) => R(media(l.map((y) => y.crashesDec[k])))) };
const K = Object.keys(valores.get('sujeta'));
for (const id of ['seleccion', 'oleadas']) analisis.frenteASujeta[id] = Object.fromEntries(K.map((k) => [k, efecto(inf, dif(id, 'sujeta', k))]));
analisis.oleadasFrenteASeleccion = Object.fromEntries(K.map((k) => [k, efecto(inf, dif('oleadas', 'seleccion', k))]));
for (const id of ['seleccion', 'oleadas']) {
  const f = analisis.frenteASujeta[id], ultimaMedia = media(valores.get(id).fomoUltimaDecada);
  analisis.veredicto[id] = {
    fomo: f.fomoUltimaDecada.alto < 0 ? (ultimaMedia < 0.005 ? 'se extingue' : 'retrocede') : 'no retrocede',
    burbujas: f.burbujaTarde.alto < 0 ? 'acaba con las burbujas' : f.burbujaTarde.bajo > 0 ? 'hay más burbujas que sin selección' : 'no se sabe',
    crashes: f.crashesTarde.alto < 0 ? 'acaba con los crashes' : f.crashesTarde.bajo > 0 ? 'hay más crashes que sin selección' : 'no se sabe',
  };
}
const o = analisis.oleadasFrenteASeleccion;
analisis.veredicto.oleadas.vuelven = o.burbujaTarde.bajo > 0 || o.crashesTarde.bajo > 0 ? 'vuelven con las oleadas' : 'no vuelven';
// Desfase: retraso (años) de la burbuja respecto a la cuota del FOMO con más correlación; positivo = la burbuja va detrás.
const corr = (a, b) => { const n = a.length, ma = media(a), mb = media(b); let x = 0, y = 0, z = 0; for (let k = 0; k < n; k++) { x += (a[k] - ma) * (b[k] - mb); y += (a[k] - ma) ** 2; z += (b[k] - mb) ** 2; } return y > 0 && z > 0 ? x / Math.sqrt(y * z) : NaN; };
for (const id of ['seleccion', 'oleadas', 'sujeta']) {
  const l = m.get(id).map((y) => { let mejor = { lag: NaN, r: -Infinity }; for (let lag = -5; lag <= 5; lag++) { const a = [], b = []; for (let t = 0; t < y.fomoAnio.length; t++) { const u = t + lag; if (u >= 0 && u < y.burbujaAnio.length && Number.isFinite(y.burbujaAnio[u])) { a.push(y.fomoAnio[t]); b.push(y.burbujaAnio[u]); } } const r = corr(a, b); if (r > mejor.r) mejor = { lag, r }; } return mejor; });
  analisis.desfase[id] = { retrasoMediano: mediana(l.map((x) => x.lag)), correlacionMediana: R(mediana(l.map((x) => x.r))), porSemilla: l.map((x) => [x.lag, R(x.r)]) };
}
for (const g of [...Object.values(analisis.frenteASujeta), analisis.oleadasFrenteASeleccion]) for (const e of Object.values(g)) delete e.valores;
escribir(d, valores, 'sujeta', analisis);
console.log(JSON.stringify({ veredicto: analisis.veredicto, desfase: analisis.desfase, frenteASujeta: analisis.frenteASujeta, oleadas: analisis.oleadasFrenteASeleccion, porDecada: analisis.porDecada }, null, 1));
