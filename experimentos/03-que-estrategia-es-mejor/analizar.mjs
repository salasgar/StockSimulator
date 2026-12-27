// El análisis de los experimentos 02 y 03, escrito antes de mirar los resultados. Escribe analisis.json (y con --ver, tablas).
//   node experimentos/03-que-estrategia-es-mejor/analizar.mjs [--ver]
// Medida principal: la ventaja frente al índice (logaritmo de lo ganado, neto de costes, menos el del índice con dividendos, al año).
// La unidad es la semilla; las comparaciones son entre estrategias de la misma simulación. Criterios:
// - GANA AL ÍNDICE: ventaja media > 0, p de Holm (25 comparaciones) < 0,05 y media mayor que el percentil 95 de la mejor etiqueta de la liga de monos.
// - PIERDE: ventaja media < 0, p de Holm < 0,05 y media menor que el percentil 5 de la peor etiqueta de la liga. Si solo falla el listón, se dice.
// - Lo mismo contra el inversor indexado (que paga el fondo y guarda efectivo) y contra el mono: diferencia semilla a semilla, Holm con 24. El listón
//   contra el mono es la mejor (o la peor) etiqueta de la liga menos la media de las 25.
// - EMPATAN CON LA PRIMERA: las que no se distinguen de la de mayor media (diferencia emparejada, Holm con 24).
// - Una conclusión AGUANTA en una variante si tiene el mismo signo y p de Holm < 0,05 dentro de esa variante; SE QUEDA EN DUDA si tiene el mismo signo sin
//   llegar; CAMBIA DE SIGNO si la media es del otro lado; SE DA LA VUELTA si además es clara. Es general si aguanta en todas.
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SALIDAS, buscarExperimento, cargarExperimento, congelarMotor, importarDe, leerJson, libreria, trabajos } from '../../laboratorio/comun.mjs';

const AQUI = dirname(fileURLToPath(import.meta.url)), VER = process.argv.includes('--ver'), MINIMAS = 10;
const motor = congelarMotor(), lib = await libreria(motor), inf = await importarDe(motor.dir, 'analisis/inferencia.js');
const R = (x, d = 5) => (Number.isFinite(x) ? Number(x.toFixed(d)) : null);
const media = (v) => { const l = v.filter(Number.isFinite); return l.length ? l.reduce((a, b) => a + b, 0) / l.length : NaN; };
const cuantil = (v, q) => { const o = v.filter(Number.isFinite).sort((a, b) => a - b), k = (o.length - 1) * q, i = Math.floor(k); return o[i] + (k - i) * ((o[i + 1] ?? o[i]) - o[i]); };
const mediana = (v) => cuantil(v, 0.5);

/** { brazo: [{ semilla, filas: { etiqueta: { columna: valor } }, resumen }] }. Una variante puede tener menos semillas (las primeras de la lista); con menos de MINIMAS no cuenta. */
function leer(numero) {
  const def = cargarExperimento(buscarExperimento(numero)), r = {};
  for (const b of def.brazos) {
    const l = trabajos(def, b, motor, lib, { b0: null }).map((t) => [t, leerJson(join(SALIDAS, def.carpeta, t.archivo))]);
    const hay = l.filter(([t, x]) => x?.huella === t.huella);
    if (hay.length < l.length) console.error(`${numero} · ${b.id}: ${hay.length} de ${l.length}`);
    if (hay.length < MINIMAS) continue;
    r[b.id] = hay.map(([t, x]) => {
      const { columnas, filas } = x.resumen.estrategias;
      return { semilla: t.semilla, resumen: x.resumen, filas: Object.fromEntries(Object.entries(filas).map(([e, f]) => {
        const o = Object.fromEntries(columnas.map((c, i) => [c, f[i] ?? NaN]));
        o.costeEnVentaja = Math.log(1 + o.rptBruta) - Math.log(1 + o.rpt);
        o.malMomento = o.rpt - o.tir;
        return [e, o];
      })) };
    });
  }
  return { def, brazos: r };
}
const col = (l, e, c) => l.map((x) => x.filas[e]?.[c] ?? NaN);
const resta = (a, b) => a.map((x, i) => x - b[i]);
/** Una lista de comparaciones { nombre: [por semilla] } con su Holm. */
function comparar(o) {
  const k = Object.keys(o), l = k.map((e) => ({ ...inf.intervalo(o[e]), p: inf.pSignos(o[e]), aFavor: o[e].filter((x) => x > 0).length })), h = inf.holm(l.map((x) => x.p));
  return Object.fromEntries(k.map((e, i) => [e, { n: l[i].n, media: R(l[i].valor), mediana: R(mediana(o[e])), bajo: R(l[i].bajo), alto: R(l[i].alto), aFavor: l[i].aFavor, pHolm: R(h[i], 4) }]));
}
const juicio = (x, alto, bajo) => (!(x.pHolm < 0.05) ? 'no se distingue' : x.media > 0 ? (x.media > alto ? 'gana' : 'gana, sin pasar el listón de la suerte') : x.media < bajo ? 'pierde' : 'pierde, sin pasar el listón de la suerte');
const enVariante = (base, x) => (Math.sign(base.media) === Math.sign(x.media) ? (x.pHolm < 0.05 ? 'aguanta' : 'en duda') : x.pHolm < 0.05 ? 'se da la vuelta' : 'cambia de signo');

const { brazos } = leer('03'), control = brazos.control, E = control ? Object.keys(control[0].filas).sort() : [];
const A = { semillas: control?.map((x) => x.semilla), semillasDeCadaVariante: Object.fromEntries(Object.entries(brazos).map(([id, l]) => [id, l.length])), liga: null, brazos: {}, variantes: {}, primeras: {}, hipotesis: {}, gemela: null };

// La liga de monos: lo que hace la suerte
const liga = brazos.liga, listones = { indice: [NaN, NaN], mono: [NaN, NaN] };
if (liga) {
  const v = liga.map((x) => Object.values(x.filas).map((f) => f.ventaja)), mejor = v.map((l) => Math.max(...l.filter(Number.isFinite))), peor = v.map((l) => Math.min(...l.filter(Number.isFinite))), m = v.map(media);
  listones.indice = [cuantil(mejor, 0.95), cuantil(peor, 0.05)];
  listones.mono = [cuantil(resta(mejor, m), 0.95), cuantil(resta(peor, m), 0.05)];
  const cuota = liga.map((x) => Math.max(...Object.values(x.filas).map((f) => f.cuotaFinal || 0)));
  A.liga = { etiquetas: v[0].length, media: comparar({ x: m }).x, mejor: { media: R(media(mejor)), mediana: R(mediana(mejor)), p95: R(listones.indice[0]) }, peor: { media: R(media(peor)), mediana: R(mediana(peor)), p5: R(listones.indice[1]) },
    mejorMenosMedia: { media: R(media(resta(mejor, m))), p95: R(listones.mono[0]) }, peorMenosMedia: { media: R(media(resta(peor, m))), p5: R(listones.mono[1]) },
    cuotaDeLaPrimera: { media: R(media(cuota), 4), mediana: R(mediana(cuota), 4), p95: R(cuantil(cuota, 0.95), 4) }, numeroEfectivo: R(media(liga.map((x) => x.resumen.numeroEfectivo.final)), 2) };
}
// Cada variante por separado
for (const [id, l] of Object.entries(brazos)) {
  if (id === 'liga') continue;
  const de = (f) => comparar(Object.fromEntries(E.map((e) => [e, f(e)]).filter(([, v]) => v.some((x) => x !== 0 && Number.isFinite(x)))));
  const b = A.brazos[id] = { indice: de((e) => col(l, e, 'ventaja')), indexado: de((e) => (e === 'indexado' ? [0] : resta(col(l, e, 'ventaja'), col(l, 'indexado', 'ventaja')))), mono: de((e) => (e === 'mono' ? [0] : resta(col(l, e, 'ventaja'), col(l, 'mono', 'ventaja')))),
    alfa: de((e) => col(l, e, 'alfa')), malMomento: de((e) => col(l, e, 'malMomento')) };
  for (const e of Object.keys(b.indice)) b.indice[e].juicio = juicio(b.indice[e], ...listones.indice);
  for (const e of Object.keys(b.mono)) b.mono[e].juicio = juicio(b.mono[e], ...listones.mono);
  for (const e of Object.keys(b.indexado)) b.indexado[e].juicio = juicio(b.indexado[e], ...listones.mono);
  b.otras = Object.fromEntries(E.map((e) => [e, Object.fromEntries(['volatilidad', 'beta', 'sharpe', 'caidaMaxima', 'costes', 'costeEnVentaja', 'rpt', 'tir', 'ruinaAnual', 'ritmoCuota', 'cuotaInicial', 'cuotaFinal', 'inversoresFinal', 'anios'].map((c) => [c, R(media(col(l, e, c)), 4)]))]));
  for (const e of E) b.otras[e].extinguida = l.filter((x) => !(x.filas[e]?.inversoresFinal > 0)).length;
  b.numeroEfectivo = R(media(l.map((x) => x.resumen.numeroEfectivo.final)), 2);
  const orden = [...E].sort((a, c) => (b.indice[c]?.media ?? -9) - (b.indice[a]?.media ?? -9)), primera = orden[0], z = comparar(Object.fromEntries(orden.slice(1).map((e) => [e, resta(col(l, primera, 'ventaja'), col(l, e, 'ventaja'))])));
  const puesto = l.map((x) => E.slice().sort((a, c) => (x.filas[c].ventaja || -9) - (x.filas[a].ventaja || -9)));
  A.primeras[id] = { primera, empatan: orden.slice(1).filter((e) => !(z[e].pHolm < 0.05)), contraLaPrimera: z, vecesPrimera: Object.fromEntries(orden.map((e) => [e, puesto.filter((p) => p[0] === e).length]).filter(([, n]) => n)), puestoMedio: Object.fromEntries(orden.map((e) => [e, R(media(puesto.map((p) => p.indexOf(e) + 1)), 1)])) };
}
// Qué aguanta
if (control) for (const contra of ['indice', 'indexado', 'mono']) {
  A.variantes[contra] = Object.fromEntries(Object.entries(A.brazos.control[contra]).filter(([, x]) => x.pHolm < 0.05).map(([e, x]) => {
    const v = Object.fromEntries(Object.entries(A.brazos).filter(([id]) => id !== 'control').map(([id, b]) => [id, enVariante(x, b[contra][e])]));
    return [e, { normal: x.juicio, general: Object.values(v).every((y) => y === 'aguanta'), ...v }];
  }));
}
// Las hipótesis escritas antes
if (control) {
  const H = A.hipotesis, med = control.map((x) => mediana(E.map((e) => x.filas[e].ventaja)));
  H.h1 = { indexadoMenosMediana: comparar({ x: resta(col(control, 'indexado', 'ventaja'), med) }).x, vecesPrimero: A.primeras.control.vecesPrimera.indexado || 0, puestoMedio: A.primeras.control.puestoMedio.indexado };
  H.h2 = Object.fromEntries(['per', 'valor-intrinseco', 'contraria'].map((e) => [e, A.brazos.control.indice[e]]));
  H.h3 = { normal: A.brazos.control.indice.momentum, sinNoticias: A.brazos['creador-sin-noticias']?.indice.momentum };
  H.h4 = Object.fromEntries(['fomo', 'permabear'].map((e) => [e, { ventaja: A.brazos.control.indice[e], loQueSePierdePorElMomento: A.brazos.control.malMomento[e] }]));
  H.h5 = { ruina: Object.fromEntries(E.map((e) => [e, A.brazos.control.otras[e].ruinaAnual]).sort((a, b) => b[1] - a[1]).slice(0, 8)) };
  if (brazos['costes-0'] && brazos['comision-0.5']) {
    const d = Object.fromEntries(E.map((e) => [e, resta(col(brazos['comision-0.5'], e, 'ventaja'), col(brazos['costes-0'], e, 'ventaja'))]));
    const tres = ['fomo', 'stop-loss', 'medias-moviles'], otras = E.filter((e) => !tres.includes(e));
    H.costes = { deCeroAMedioPunto: comparar(d), lasTresMenosElResto: comparar({ x: d.fomo.map((_, i) => media(tres.map((e) => d[e][i])) - media(otras.map((e) => d[e][i]))) }).x };
  }
}
// Frente al modelo 4: qué conclusiones claras de entonces aguantan. Las bolsas son otras.
const viejo = leerJson(join(AQUI, 'modelo-4', 'analisis.json'));
if (viejo && control) A.frenteAlModelo4 = Object.fromEntries(['indice', 'indexado', 'mono'].map((contra) => [contra, Object.fromEntries(Object.entries(A.brazos.control[contra]).map(([e, x]) => {
  const v = viejo.brazos.control[contra][e], eraClara = v.pHolm < 0.05;
  return [e, { modelo4: v.media, modelo5: x.media, eraClara, ahora: eraClara ? enVariante(v, x) : x.pHolm < 0.05 ? 'nueva' : 'sigue sin distinguirse' }];
}))]));
// La gemela (experimento 02)
const dos = leer('02').brazos?.gemela;
if (dos) A.gemela = { ...comparar({ ventaja: resta(col(dos, 'momentum', 'ventaja'), col(dos, 'momentum#gemela', 'ventaja')) }).ventaja, desviacion: R(Math.sqrt(media(resta(col(dos, 'momentum', 'ventaja'), col(dos, 'momentum#gemela', 'ventaja')).map((x) => x * x)))),
  cuota: comparar({ x: resta(col(dos, 'momentum', 'cuotaFinal'), col(dos, 'momentum#gemela', 'cuotaFinal')) }).x };

// El fichero de la aplicación: con doce variantes, laboratorio/agregar.mjs no tiene sitio para la tabla de estrategias y la quita. Aquí se le vuelve a poner,
// más corta (la cuota, sin intervalo). Hay que repetirlo si se vuelve a agregar.
const rutaRes = join(AQUI, 'resultados.json'), res = leerJson(rutaRes), R4 = (x) => R(x, 4);
if (res) {
  // Las variantes recortadas a propósito (12 bolsas en vez de 20) no están «a medias»: cada una lleva su número en `n`.
  if (res.brazos.every((b) => b.n >= MINIMAS)) res.faltan = [];
  for (const b of res.brazos) {
    const l = brazos[b.id]; if (!l) continue;
    const etiquetas = Object.keys(l[0].filas), v = Object.fromEntries(etiquetas.map((e) => [e, col(l, e, 'ventaja')]));
    const x = inf.compararEstrategias(v, { mejorMono: liga?.map((s) => Math.max(...Object.values(s.filas).map((f) => f.ventaja).filter(Number.isFinite))) });
    b.columnas = ['ventaja', 'cuotaFinal'];
    b.estrategias = Object.fromEntries(x.map((e) => [e.etiqueta, [[R4(e.valor), R4(e.bajo), R4(e.alto)], [R4(media(col(l, e.etiqueta, 'cuotaFinal')))]]]));
    b.comparacion = x.map((e) => ({ etiqueta: e.etiqueta, pHolm: R4(e.pHolm), superaMonos: e.superaMonos }));
  }
  const texto = JSON.stringify(res) + '\n';
  if (Buffer.byteLength(texto) > 100000) throw new Error(`resultados.json pasa de 100 KB: ${Buffer.byteLength(texto)}`);
  writeFileSync(rutaRes, texto); console.log(`resultados.json: ${Buffer.byteLength(texto)} bytes`);
}
writeFileSync(join(AQUI, 'analisis.json'), JSON.stringify(A) + '\n');
if (VER) {
  const pt = (x) => (x === null || x === undefined ? '—' : (100 * x).toFixed(2)).padStart(7);
  if (A.liga) console.log('liga', JSON.stringify(A.liga));
  for (const [id, b] of Object.entries(A.brazos)) {
    console.log(`\n== ${id} · efectivo ${b.numeroEfectivo} · primera ${A.primeras[id].primera}, empatan: ${A.primeras[id].empatan.join(' ')} · veces primera ${JSON.stringify(A.primeras[id].vecesPrimera)}`);
    for (const [e, x] of Object.entries(b.indice).sort((a, c) => c[1].media - a[1].media)) {
      const o = b.otras[e], i = b.indexado[e], m = b.mono[e];
      console.log(`${e.padEnd(19)}${pt(x.media)} [${pt(x.bajo)},${pt(x.alto)}] ${String(x.aFavor).padStart(2)}/${x.n} H${String(x.pHolm).padEnd(6)} ${x.juicio.slice(0, 20).padEnd(20)} |idx ${pt(i?.media)} H${String(i?.pHolm ?? '').padEnd(6)}|mono ${pt(m?.media)} H${String(m?.pHolm ?? '').padEnd(6)}|alfa ${pt(b.alfa[e]?.media)} H${String(b.alfa[e]?.pHolm).padEnd(6)}|vol ${pt(o.volatilidad)} beta ${o.beta} cost ${pt(o.costes)} ruina ${pt(o.ruinaAnual)} tir ${pt(o.tir)} cuota ${pt(o.cuotaFinal)} ext ${o.extinguida}`);
    }
  }
  console.log('\nvariantes', JSON.stringify(A.variantes, null, 1)); console.log('modelo 4 → 5', JSON.stringify(A.frenteAlModelo4, null, 0)); console.log('hipótesis', JSON.stringify(A.hipotesis)); console.log('gemela', JSON.stringify(A.gemela));
}
