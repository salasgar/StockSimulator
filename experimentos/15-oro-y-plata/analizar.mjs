// El análisis del experimento 15, escrito antes de tener resultados.   node experimentos/15-oro-y-plata/analizar.mjs [--semillas 3701-3712] [--salidas carpeta] [--ver]
// Los criterios están en experimento.json y descripcion.md. Con --experimento, otro experimento.json con el mismo obrero; si no tiene brazo B (el del ajuste), solo los hechos de los metales.
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SALIDAS, argumentos, cargarExperimento, congelarMotor, escribirAtomico, importarDe, leerJson, libreria, trabajos } from '../../laboratorio/comun.mjs';
import { semillasDe } from './lote.mjs';

const AQUI = dirname(fileURLToPath(import.meta.url)), op = argumentos(process.argv.slice(2), ['semillas', 'anios', 'calentamiento', 'salidas', 'ver', 'experimento']), salidas = op.salidas || SALIDAS;
const R = (x, c = 4) => (Number.isFinite(x) ? Number(x.toPrecision(c)) : null), media = (v) => { const w = v.filter(Number.isFinite); return w.length ? w.reduce((a, b) => a + b, 0) / w.length : NaN; };
const mediana = (v) => { const o = v.filter(Number.isFinite).sort((a, b) => a - b), n = o.length; return n ? (o[(n - 1) >> 1] + o[n >> 1]) / 2 : NaN; };
const suma = (o) => Object.fromEntries(o), ANIO = 252, CUSTODIA = { oro: 0.0012, plata: 0.0048 }, PESOS = [0, 0.05, 0.1, 0.15, 0.2, 0.25, 0.3];

const def = cargarExperimento(op.experimento || join(AQUI, 'experimento.json'), { semillas: op.semillas, anios: op.anios, calentamiento: op.calentamiento });
const motor = congelarMotor(salidas), lib = await libreria(motor), celda = new Map(), faltan = [];
for (const b of def.brazos) celda.set(b.id, trabajos({ ...def, semillas: semillasDe(def, b) }, b, motor, lib).map((t) => {
  const x = leerJson(join(salidas, def.carpeta, t.archivo));
  if (x && x.huella === t.huella && x.extra) return x;
  faltan.push(t.archivo); return null;
}).filter(Boolean));
const esAjuste = !celda.has('B');
if (faltan.length) { console.error(`faltan ${faltan.length} simulaciones: ${faltan.slice(0, 5).join(', ')}…`); if (!esAjuste) process.exit(1); }
const [inf, hec] = await Promise.all(['analisis/inferencia.js', 'analisis/hechos.js'].map((f) => importarDe(motor.dir, f)));
const iv = (v) => { const i = inf.intervalo(v); return [R(i.valor), R(i.bajo), R(i.alto), i.n]; };

// ---------------------------------------------------------------- los hechos de los metales (también para el ajuste)
function hechosDe(l) {
  const claves = [...new Set(l.flatMap((x) => (x.extra.metales ? Object.keys(x.extra.metales.hechos) : [])))], ids = [...new Set(l.flatMap((x) => (x.extra.metales ? Object.keys(x.extra.metales.cumple) : [])))];
  const de = (f) => suma(claves.map((k) => { const v = l.map((x) => f(x)?.[k]).filter(Number.isFinite); return [k, [R(mediana(v)), R(Math.min(...v)), R(Math.max(...v)), v.length]]; }));
  return { mediana: de((x) => x.extra.metales?.hechos), deFuera: de((x) => x.extra.metales?.deFuera),
    cumple: suma(ids.map((k) => { const v = l.map((x) => x.extra.metales?.cumple[k]).filter((y) => y !== null && y !== undefined); return [k, R(v.filter(Boolean).length / v.length, 3)]; })) };
}
if (esAjuste) {        // el ajuste: solo esto
  const r = suma([...celda].map(([id, l]) => [id, { n: l.length, ...hechosDe(l) }]));
  console.log(JSON.stringify(r, null, 1).replace(/\n\s+(-?[\d.e-]+|null|true|false)(,?)(?=\n)/g, ' $1$2').replace(/\[\s+/g, '[').replace(/\s+\]/g, ']'));
  process.exit(0);
}

const CONTROL = 'B', anios = def.anios;
const sem = (id) => celda.get(id).map((x) => x.semilla);
/** Mediana de todos los crashes (o burbujas) de un brazo, con intervalo remuestreando SEMILLAS (las de una misma bolsa no son independientes). */
function porSemillas(l, valores) {
  const grupos = l.map(valores), idx = grupos.map((_, i) => i);
  const est = (q) => mediana(Array.from(q).flatMap((i) => grupos[i]));
  const i = inf.intervalo(idx, { estadistico: est });
  return { mediana: R(i.valor), bajo: R(i.bajo), alto: R(i.alto), casos: grupos.flat().length, semillas: l.length };
}
const deCrash = (k, metal = 'oro', parte = 0) => (x) => (x.extra.enCrashes || []).map((c) => (c[metal] ? c[metal][parte] : NaN)).filter(Number.isFinite);
/** b − a, semilla a semilla, con las semillas que tengan los dos. */
function pareja(a, b, f) {
  const A = new Map(celda.get(a).map((x) => [x.semilla, f(x)])), B = new Map(celda.get(b).map((x) => [x.semilla, f(x)])), S = [...A.keys()].filter((s) => B.has(s) && Number.isFinite(A.get(s)) && Number.isFinite(B.get(s)));
  const x = inf.emparejar(S.map((s) => A.get(s)), S.map((s) => B.get(s)));
  return { n: x.n, media: R(x.valor), bajo: R(x.bajo), alto: R(x.alto), p: R(x.p), base: R(media(S.map((s) => A.get(s)))) };
}
const analisis = { metales: {}, crashes: {}, carteras: {}, bolsa: {}, burbujasMetal: {}, orden: {}, hechosBolsa: {}, cuanto: {}, coste: {} };

// ---------------------------------------------------------------- 1. ¿protege el oro en los crashes?
function veredicto1(x) {
  if (x.bajo > 0) return 'protege'; if (x.alto < 0) return 'cae con la bolsa';
  return x.bajo > -0.05 && x.alto < 0.05 ? 'ni una cosa ni otra' : 'no se puede responder con estas semillas';
}
for (const id of ['D', 'D0', 'E1', 'E2', 'E3', 'E4', 'E5', 'E6a', 'E6b', 'E7']) {
  const l = celda.get(id), oro = porSemillas(l, deCrash(0, 'oro', 0));
  analisis.crashes[id] = { oro: { ...oro, veredicto: veredicto1(oro) }, oroFuera: porSemillas(l, deCrash(0, 'oro', 1)), oroDentro: porSemillas(l, deCrash(0, 'oro', 2)),
    plata: porSemillas(l, deCrash(0, 'plata', 0)), plataFuera: porSemillas(l, deCrash(0, 'plata', 1)), plataDentro: porSemillas(l, deCrash(0, 'plata', 2)),
    bolsa: porSemillas(l, (x) => (x.extra.enCrashes || []).map((c) => c.bolsa)) };
  // Baur y Lucey: pendiente del oro frente a la bolsa en un día cualquiera y en los días bajo el percentil 5, 2,5 y 1 (acumulada, como en su tabla)
  const b = l.map((x) => x.extra.baurLucey?.b).filter(Boolean);
  analisis.crashes[id].baurLucey = { normal: iv(b.map((v) => v[1])), p5: iv(b.map((v) => v[1] + v[2])), p2_5: iv(b.map((v) => v[1] + v[2] + v[3])), p1: iv(b.map((v) => v[1] + v[2] + v[3] + v[4])) };
}
// lo que hace el oro en los crashes de cada semilla (media de sus crashes): para comparar brazos por parejas
const oroCrash = (k) => (x) => media(deCrash(0, 'oro', k)(x));
for (const id of ['E1', 'E2', 'E3', 'E4', 'E5', 'E6a', 'E6b', 'E7']) analisis.crashes[id].menosD = { oro: pareja('D', id, oroCrash(0)), dentro: pareja('D', id, oroCrash(2)), fuera: pareja('D', id, oroCrash(1)) };

// ---------------------------------------------------------------- 2. ¿mejora el oro (o la plata) una cartera? Carteras de papel, reequilibradas cada mes
function cartera(x, metal, w) {
  const s = x.extra.mensual, F = s.fondo, G = s[metal], P = s.precios, d = s.deposito, K = F.length - 1;     // el último punto es un mes a medias: fuera
  let v = 1, max = 1, peor = 0; const ex = [];
  for (let k = 1; k < K; k++) {
    const r = (1 - w) * F[k] / F[k - 1] + w * G[k] / G[k - 1] * (1 - CUSTODIA[metal] / 12);
    v *= r; ex.push(r - 1 - d[k - 1] / 12);
    const real = v / (P[k] / P[0]); if (real > max) max = real; else peor = Math.max(peor, 1 - real / max);
  }
  const m = media(ex), sd = Math.sqrt(media(ex.map((y) => (y - m) ** 2)));
  return { real: Math.log(v / (P[K - 1] / P[0])) / ((K - 1) / 12), sharpe: m / sd * Math.sqrt(12), peor };
}
for (const id of ['D', 'D0', 'E1', 'E2', 'E3']) {
  const l = celda.get(id), t = analisis.carteras[id] = {};
  for (const metal of ['oro', 'plata']) {
    const filas = l.map((x) => PESOS.map((w) => cartera(x, metal, w)));
    t[metal] = { pesos: PESOS, real: PESOS.map((_, j) => iv(filas.map((f) => f[j].real))), sharpe: PESOS.map((_, j) => iv(filas.map((f) => f[j].sharpe))), peorCaida: PESOS.map((_, j) => iv(filas.map((f) => f[j].peor))),
      sharpeMenosSinMetal: PESOS.map((_, j) => iv(filas.map((f) => f[j].sharpe - f[0].sharpe))) };
    const d = t[metal].sharpeMenosSinMetal[2];
    t[metal].veredicto10 = d[1] > 0 ? 'mejora' : d[2] < 0 ? 'empeora' : 'no se puede decir que mejore';
  }
}

// ---------------------------------------------------------------- 3. ¿quita dinero a la bolsa y cambia los crashes o las burbujas? D − B, D0 − B0
const b0De = (id) => mediana(celda.get(id).map((x) => x.resumen.burbujas?.b0));
function fila(x, b0) {
  const c = x.extra.crashes, r = x.resumen;
  return { crashesSiglo: c.length * 100 / x.anios, profundidadCrash: c.length ? -media(c.map((y) => y.caida)) : NaN, burbujaMedia: media(x.extra.carestia.slice(0, -1).map((y) => (Number.isFinite(y) ? Math.max(0, y - b0) : NaN))),
    perMediano: r.medidas.perMediano, volIndice: r.medidas.volIndice, rentReal: r.medidas.rentReal };
}
const MEDIDAS3 = ['crashesSiglo', 'profundidadCrash', 'burbujaMedia', 'perMediano', 'volIndice', 'rentReal'];
function veredicto3(e) {
  if (e.bajo > 0) return 'más'; if (e.alto < 0) return 'menos';
  return e.alto - e.bajo < 2 * 0.2 * Math.abs(e.base) ? 'no se nota' : 'no se puede responder con estas semillas';
}
for (const [con, sin] of [['D', 'B'], ['D0', 'B0']]) {
  const b0 = b0De(sin), t = analisis.bolsa[`${con}-${sin}`] = { b0: R(b0) };
  for (const k of MEDIDAS3) { const e = pareja(sin, con, (x) => fila(x, b0)[k]); t[k] = { ...e, veredicto: veredicto3(e) }; }
}

// ---------------------------------------------------------------- 4. burbujas de metal
for (const id of ['D', 'D0', 'E4', 'E5', 'E6a', 'E6b', 'E7']) {
  const l = celda.get(id), t = analisis.burbujasMetal[id] = {};
  for (const metal of ['oro', 'plata']) {
    const lista = l.flatMap((x) => (x.extra.burbujasMetal?.[metal] || []));
    t[metal] = { total: lista.length, porSiglo: iv(l.map((x) => (x.extra.burbujasMetal?.[metal] || []).length * 100 / x.anios)), parteDentro: porSemillas(l, (x) => (x.extra.burbujasMetal?.[metal] || []).map((y) => y.parteDentro).filter(Number.isFinite)),
      subida: R(mediana(lista.map((y) => y.subida))) };
  }
}
{ const D = analisis.burbujasMetal.D, E5 = analisis.burbujasMetal.E5, total = D.oro.total + D.plata.total + analisis.burbujasMetal.E4.oro.total + analisis.burbujasMetal.E4.plata.total + E5.oro.total + E5.plata.total;
  if (total < 10) analisis.burbujasMetal.veredicto = `menos de 10 en total (${total}): solo se describen`;
  else {
    const todas = celda.get('D').flatMap((x) => ['oro', 'plata'].flatMap((m) => (x.extra.burbujasMetal?.[m] || []).map((y) => y.parteDentro))).filter(Number.isFinite), dentro = mediana(todas);
    const e5 = inf.intervalo(celda.get('E5').map((x) => ['oro', 'plata'].reduce((s, m) => s + (x.extra.burbujasMetal?.[m] || []).length, 0) * 100 / x.anios));
    analisis.burbujasMetal.veredicto = dentro > 0.5 && e5.bajo > 0 ? 'nacen dentro' : dentro < 0.5 && !(e5.bajo > 0) ? 'vienen de fuera' : 'ni una cosa ni otra';
    analisis.burbujasMetal.lectura = { parteDentroD: R(dentro), burbujasE5PorSiglo: [R(e5.valor), R(e5.bajo), R(e5.alto)] };
  }
}

// ---------------------------------------------------------------- 5. ¿cambia el orden de las 25 de siempre? Como en el experimento 13
{ const { Azar } = await importarDe(motor.dir, 'azar.js'), r = new Azar().sembrar(15, 31, 0x0a07), ids = Object.keys(def.brazos.find((b) => b.id === 'B').poblacion).filter((k) => !def.nuevas.includes(k));
  const tabla = (id) => { const m = new Map(celda.get(id).map((x) => [x.semilla, x])); return sem('B').filter((s) => m.has(s)).map((s) => { const y = m.get(s).resumen.estrategias, c = y.columnas.indexOf('ventaja'); return ids.map((k) => (y.filas[k] ? y.filas[k][c] ?? NaN : NaN)); }); };
  const C = tabla('B'), D = tabla('D'), n = Math.min(C.length, D.length), prom = (T, l) => ids.map((_, k) => { const v = l.map((s) => T[s][k]).filter(Number.isFinite); return v.length ? media(v) : NaN; });
  const rangos = (v) => { const o = v.map((x, i) => [x === x ? x : -9, i]).sort((a, b) => a[0] - b[0]), s = []; o.forEach(([, i], k) => { s[i] = k; }); return s; };
  const rho = (a, b) => { const x = rangos(a), y = rangos(b), q = x.length; return 1 - 6 * x.reduce((s, z, i) => s + (z - y[i]) ** 2, 0) / (q * (q * q - 1)); };
  let menor = 0; const u = [], v = [];
  for (let k = 0; k < 1000; k++) { const o = [...Array(n).keys()]; for (let i = n - 1; i > 0; i--) { const j = r.entero(i + 1); [o[i], o[j]] = [o[j], o[i]]; } const a = o.slice(0, n >> 1), b = o.slice(n >> 1), x = rho(prom(C, a), prom(D, b)), y = rho(prom(C, a), prom(C, b)); u.push(x); v.push(y); if (x < y) menor++; }
  analisis.orden = { estrategias: ids.length, cruzada: R(media(u)), deControl: R(media(v)), vecesMenor: menor / 1000, conTodas: R(rho(prom(C, [...C.keys()]), prom(D, [...D.keys()]))), veredicto: menor / 1000 >= 0.95 ? 'cambia el orden' : 'no se ha visto que cambie el orden' }; }

// ---------------------------------------------------------------- además: hechos de los metales y de la bolsa, cuánto metal, coste
for (const id of ['D', 'D0', 'E1', 'E2', 'E3', 'E4', 'E5', 'E6a', 'E6b', 'E7']) analisis.metales[id] = hechosDe(celda.get(id));
for (const id of ['A', 'B', 'D', 'B0', 'D0']) {
  const l = celda.get(id), ids = Object.keys(l[0].resumen.cumple);
  const j = hec.juntarSemillas(l.map((x) => x.resumen.medidas));      // como en la calibración: el criterio, sobre la mediana de las semillas (en los recuentos, la media)
  analisis.hechosBolsa[id] = { enLaMediana: suma(j.hechos.map((h) => [h.id, [R(h.valor), h.cumple]])), cumplenEnMediana: j.hechos.filter((h) => h.cumple).length,
    parteDeSemillas: suma(ids.map((k) => [k, R(l.filter((x) => x.resumen.cumple[k]).length / l.filter((x) => x.resumen.cumple[k] !== null).length, 3)])) };
}
for (const id of ['D', 'D0', 'E1', 'E2', 'E3', 'E4', 'E5', 'E6a', 'E6b', 'E7']) {
  const l = celda.get(id), t = analisis.cuanto[id] = {};
  for (const metal of ['oro', 'plata']) {
    const v = l.map((x) => x.extra.metales?.[metal]).filter(Boolean);
    t[metal] = { parte: iv(v.map((y) => y.parte)), parteMax: R(Math.max(...v.map((y) => y.parteMax))), sobreRef: iv(v.map((y) => y.sobreRef)), sobreRefMax: R(Math.max(...v.map((y) => y.sobreRefMax))), sobreRefMin: R(Math.min(...v.map((y) => y.sobreRefMin))),
      deFuera: iv(v.map((y) => y.deFuera)), volumenAnual: R(mediana(v.map((y) => y.volumenAnual))), profundidadFinal: R(mediana(v.map((y) => y.profundidad[1] / y.profundidad[0]))) };
  }
}
analisis.coste = { DmenosB: pareja('B', 'D', (x) => x.segundos), parte: R(media(celda.get('D').map((x) => x.segundos)) / media(celda.get('B').map((x) => x.segundos)) - 1) };

// ---------------------------------------------------------------- resultados.json, en el formato del laboratorio
const columnas = (x) => ({ ...fila(x, b0De('B')), oroEnCrashes: oroCrash(0)(x), dentroEnCrashes: oroCrash(2)(x) }), claves = [...MEDIDAS3, 'oroEnCrashes', 'dentroEnCrashes'];
const cuenta = (v) => { const i = inf.intervalo(v); return { media: R(i.valor), mediana: R(mediana(v)), bajo: R(i.bajo), alto: R(i.alto) }; };
const col = (id, k) => celda.get(id).map((x) => columnas(x)[k]);
const r = { formato: 1, id: def.id, titulo: def.titulo, pregunta: def.pregunta, version: def.version, codigo: motor.codigo, codigoDistinto: false, modelo: lib.VERSION_MODELO, anios, calentamiento: def.calentamiento, semillas: def.semillas, control: CONTROL, principal: def.principal,
  faltan: [], desconocidas: [], recortado: 0, analisis,
  brazos: def.brazos.map((b) => ({ id: b.id, nombre: b.nombre, n: celda.get(b.id).length, medidas: suma(claves.map((k) => [k, { ...cuenta(col(b.id, k)), ...(k === def.principal ? { valores: col(b.id, k).map((x) => R(x, 3)) } : {}) }])) })),
  diferencias: def.brazos.filter((b) => b.id !== CONTROL && b.id !== 'A').map((b) => ({ brazo: b.id, contra: b.id.startsWith('E') ? 'D' : b.id === 'D0' ? 'B0' : CONTROL, medidas: suma(claves.map((k) => { const { base, ...x } = pareja(b.id.startsWith('E') ? 'D' : b.id === 'D0' ? 'B0' : CONTROL, b.id, (y) => columnas(y)[k]); return [k, x]; })) })) };
const texto = `${JSON.stringify(r)}\n`;
escribirAtomico(join(op.salidas || op.experimento ? salidas : AQUI, 'resultados.json'), texto);
console.log(`resultados.json: ${Buffer.byteLength(texto)} bytes`);
if (op.ver) console.log(JSON.stringify(analisis, null, 1).replace(/\n\s+(-?[\d.e-]+|null|true|false)(,?)(?=\n)/g, ' $1$2').replace(/\[\s+/g, '[').replace(/\s+\]/g, ']'));
