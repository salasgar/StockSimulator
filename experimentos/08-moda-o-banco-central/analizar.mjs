// El análisis del experimento 08, escrito antes de tener resultados.   node experimentos/08-moda-o-banco-central/analizar.mjs [--semillas 301-315] [--ver]
import { deCrashes, efecto, escribir, leer, media, mediana, opciones, R } from '../07-por-que-hay-crashes/comun.mjs';

const op = opciones(process.argv.slice(2)), d = await leer(op.experimento || '08', op), { inf, bur, S, celda, def } = d, MINIMO = 0.03, MINIMO_CRASH = 3, POCAS = celda.get('v2.F0-M0-A1').length;      // POCAS: semillas de los brazos que no se ampliaron
const grupoDe = (id) => (id.match(/^[a-z0-9]+\./) || [''])[0];
// Lo normal de cada grupo: la mediana de su brazo F1-M0-A1. El núcleo (F0 y F2 con M0 y M2) se repite en grupos que no lo tienen: allí, y al compararlos, lo normal es su F0-M0-A1.
const tot = (x) => x.extra.semanal.carestia.map((v, i) => v + x.extra.semanal.T[i]), normal = {};
for (const g of new Set(def.brazos.map((b) => grupoDe(b.id)))) {
  const ref = celda.get(`${g}F1-M0-A1`) || celda.get(`${g}F0-M0-A1`);
  const suyo = celda.get(`${g}F0-M0-A1`);
  normal[g] = { r0: mediana(suyo ? suyo.slice(0, POCAS).map((x) => mediana(x.extra.semanal.carestia)) : []), n0: mediana(suyo ? suyo.slice(0, POCAS).map((x) => mediana(tot(x))) : []), r: mediana(ref.map((x) => mediana(x.extra.semanal.carestia))), n: mediana(ref.map((x) => mediana(tot(x)))) };
}
const encima = (v, b) => media(v.map((x) => Math.max(0, x - b)));
const valores = new Map([...celda].map(([id, l]) => {
  const g = normal[grupoDe(id)], propia = mediana(l.map((x) => mediana(tot(x)))), f = l.map((x) => {
    const w = x.extra.semanal, B = w.carestia.map((v) => v - g.r);
    return { burbujaMedia: encima(w.carestia, g.r), carestiaMedia: encima(tot(x), g.n), oscilacion: encima(tot(x), propia), nivelMedio: media(tot(x)) - g.n, efectoTipos: media(w.T),
      burbujaSinPrima: encima(w.carestia.map((v, i) => v - w.prima[i]), g.r), episodiosDecada: bur.episodios(B, { minimo: 13, memoria: 151, estalla: 50 }).length * 10 / x.anios,
      ...deCrashes(x), cuotaFomo: media(w.fomo), tipoMedio: media(w.tipo), _burbujaMedia: encima(w.carestia, g.r0), _carestiaMedia: encima(tot(x), g.n0) };
  });
  return [id, Object.fromEntries(Object.keys(f[0]).map((k) => [k, f.map((x) => x[k])]))];
}));
const y = (id, k) => valores.get(id)[k], mas = (a, b, z = 1) => a.slice(0, b.length).map((x, i) => x + z * b[i]), prom = (l) => l[0].map((_, s) => media(l.map((v) => v[s])));
const de = (k, a, b) => mas(y(a, k), y(b, k), -1), corto = (v) => { const e = efecto(inf, v); return e; };

function veredicto(F, M, I, min) {
  const f = corto(F), m = corto(M), i = corto(I), fm = corto(mas(F, M, -1.5)), mf = corto(mas(M, F, -1.5)), f2 = corto(mas(F, M, -0.67)), m2 = corto(mas(M, F, -0.67));
  let v = 'no se sabe';
  if (f.bajo > 0 && m.bajo > 0 && f.media >= min && m.media >= min && i.bajo > 0 && i.media > 0.5 * Math.min(f.media, m.media)) v = 'hacen falta los dos';
  else if (f.alto < min && m.alto < min) v = 'ninguno';
  else if (f.bajo > 0 && fm.bajo > 0 && f.media >= min) v = 'la moda';
  else if (m.bajo > 0 && mf.bajo > 0 && m.media >= min) v = 'el banco central';
  else if (f.bajo > 0 && m.bajo > 0 && f2.bajo > 0 && m2.bajo > 0) v = 'parecido';
  return { moda: f, bancoCentral: m, interaccion: i, veredicto: v };
}
const analisis = { normal: Object.fromEntries(Object.entries(normal).map(([g, x]) => [g || 'todo', { conTiposDeHoy: R(x.r), conTipoNeutral: R(x.n) }])), factorial: {}, rangos: {}, curvas: {}, placebo: {}, nucleo: {}, partes: {} };
const MEDIDAS = { burbujaMedia: MINIMO, carestiaMedia: MINIMO, oscilacion: MINIMO, burbujaSinPrima: MINIMO, nivelMedio: MINIMO, efectoTipos: MINIMO, crashesSiglo: MINIMO_CRASH, crashesDentroSiglo: MINIMO_CRASH };
const GRUPOS = { '': 'todo', 'sp.': 'sin prima', 'sn.': 'sin prima ni rachas' };
for (const [g, nombre] of Object.entries(GRUPOS)) {
  const As = g ? ['A1'] : ['A1', 'A0'], Fs = ['F0', 'F1', 'F2', 'F3'], Ms = ['M0', 'M1', 'M2'];
  analisis.factorial[nombre] = {}; analisis.rangos[nombre] = {}; analisis.curvas[nombre] = {};
  for (const [k, min] of Object.entries(MEDIDAS)) {
    const efF = (f) => prom(As.flatMap((a) => Ms.map((m) => de(k, `${g}${f}-${m}-${a}`, `${g}F0-${m}-${a}`)))), efM = (m) => prom(As.flatMap((a) => Fs.map((f) => de(k, `${g}${f}-${m}-${a}`, `${g}${f}-M0-${a}`))));
    const cruz = prom(As.map((a) => mas(de(k, `${g}F2-M2-${a}`, `${g}F2-M0-${a}`), de(k, `${g}F0-M2-${a}`, `${g}F0-M0-${a}`), -1)));
    const o = analisis.factorial[nombre][k] = veredicto(efF('F2'), efM('M2'), cruz, min);
    o.otrosNiveles = { modaPoca: corto(efF('F1')), modaMucha: corto(efF('F3')), dineroBaratoSinRescate: corto(efM('M1')) };
    if (!g) o.credito = corto(prom(Fs.flatMap((f) => Ms.map((m) => de(k, `${f}-${m}-A1`, `${f}-${m}-A0`)))));
    if (['nivelMedio', 'efectoTipos'].includes(k)) continue;
    // Mitad y doble, cada mando en el punto de partida del otro
    const cF = (f) => de(k, `${g}${f}-M0-A1`, `${g}F0-M0-A1`), cM = (m) => de(k, `${g}F1-${m}-A1`, `${g}F1-M0-A1`), cero = S.map(() => 0);
    const v = (f, m) => veredicto(cF(f), cM(m), cero, min).veredicto;
    analisis.rangos[nombre][k] = { igual: v('F2', 'M2'), modaMitadBancoDoble: v('Fh', 'Md'), modaDobleBancoMitad: v('Fd', 'Mh'), siempreBarato: v('F2', 'Mp') };
    // Curvas y tasa de cambio. Pendiente por el origen, por semilla: moda, por 10 puntos de cuota; banco central, por punto.
    const curva = (l) => S.map((_, s) => l.reduce((a, [x, w]) => a + x * w[s], 0) / l.reduce((a, [x]) => a + x * x, 0));
    const pF = curva([['F1', 1], ['Fh', 1.25], ['F2', 2.5], ['F3', 4], ['Fd', 5]].map(([f, x]) => [x, cF(f)])), pM = curva([['Mh', 1], ['M2', 2], ['Md', 4]].map(([m, x]) => [x, cM(m)]));
    const c = analisis.curvas[nombre][k] = { modaPorCada10: corto(pF), bancoPorPunto: corto(pM), respuestaModa: Object.fromEntries(['F1', 'Fh', 'F2', 'F3', 'Fd'].map((f) => [f, corto(cF(f))])), respuestaBanco: Object.fromEntries(['M1', 'Mh', 'M2', 'Md', 'Mp'].map((m) => [m, corto(cM(m))])) };
    c.tasa = c.bancoPorPunto.bajo > 0 && c.modaPorCada10.bajo > 0 ? razon(pF, pM) : null;
  }
}
/** Razón de medias, remuestreando semillas. */
function razon(a, b) { const l = S.map((_, i) => i), i = inf.intervalo(l, { estadistico: (z) => { let p = 0, q = 0; for (const j of z) { p += a[j]; q += b[j]; } return p / q; } }); return { puntosPor10DeFomo: R(i.valor), bajo: R(i.bajo), alto: R(i.alto) }; }

for (const k of ['burbujaMedia', 'carestiaMedia', 'nivelMedio', 'oscilacion', 'efectoTipos', 'crashesSiglo']) {
  analisis.placebo[k] = { normal: corto(de(k, 'pl.F1-M2-A1', 'pl.F1-M0-A1')), doble: corto(de(k, 'pl.F1-Md-A1', 'pl.F1-M0-A1')) };
  if (k === 'efectoTipos') continue;
  analisis.partes[k] = Object.fromEntries([['', 'todo'], ['sn.', 'sin prima ni rachas']].map(([g, n]) => [n, { soloEstrategia: corto(de(k, `${g}Fe-M0-A1`, `${g}F0-M0-A1`)), soloContagio: corto(de(k, `${g}Fm-M0-A1`, `${g}F0-M0-A1`)), losDos: corto(de(k, `${g}F2-M0-A1`, `${g}F0-M0-A1`).slice(0, POCAS)) }]));
}
for (const g of ['', 'sp.', 'sn.', 'cn.', 'om.', 'v05.', 'v2.']) for (const k of ['_burbujaMedia', '_carestiaMedia', 'oscilacion', 'crashesSiglo']) {
  const c = (f, m) => `${g}${f}-${m}-A1`, de = (k, a, b) => mas(y(a, k), y(b, k), -1).slice(0, POCAS), F = prom([de(k, c('F2', 'M0'), c('F0', 'M0')), de(k, c('F2', 'M2'), c('F0', 'M2'))]), M = prom([de(k, c('F0', 'M2'), c('F0', 'M0')), de(k, c('F2', 'M2'), c('F2', 'M0'))]);
  (analisis.nucleo[g || 'todo'] ||= {})[k.replace('_', '')] = veredicto(F, M, mas(de(k, c('F2', 'M2'), c('F2', 'M0')), de(k, c('F0', 'M2'), c('F0', 'M0')), -1), k === 'crashesSiglo' ? MINIMO_CRASH : MINIMO);
}
if (process.argv.includes('--ver')) console.log(JSON.stringify(analisis, (k, v) => (k === 'valores' ? undefined : v && typeof v === 'object' && 'aFavor' in v ? `${v.media} [${v.bajo}; ${v.alto}] ${v.aFavor}/${v.n}` : v), 1));
// Cuánto mueve cada mando lo suyo: parte del dinero en manos de los FOMO y tipo de interés medio.
analisis.mandos = { cuotaFomo: Object.fromEntries(['F0', 'F1', 'Fh', 'F2', 'F3', 'Fd'].map((f) => [f, R(media(y(`${f}-M0-A1`, 'cuotaFomo')))])), tipoMedio: Object.fromEntries(['M0', 'M1', 'Mh', 'M2', 'Md', 'Mp'].map((m) => [m, R(media(y(`F1-${m}-A1`, 'tipoMedio')))])) };
// Lo que no se publica por tamaño: las curvas de dos medidas que repiten a otras y el número de semillas (`n`) cuando son todas.
const limpio = JSON.parse(JSON.stringify(analisis, (k, v) => (k === 'valores' || k === 'aFavor' || (k === 'n' && v === S.length) ? undefined : v)));
for (const c of Object.values(limpio.curvas)) { delete c.burbujaSinPrima; delete c.crashesDentroSiglo; }
for (const v of valores.values()) for (const k of Object.keys(v)) if (k[0] === '_') delete v[k];
escribir(d, valores, 'F1-M0-A1', limpio, { brazos: ['burbujaMedia', 'carestiaMedia', 'oscilacion', 'crashesSiglo'], diferencias: ['burbujaMedia', 'crashesSiglo'] });
