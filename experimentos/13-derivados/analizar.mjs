// El análisis del experimento 13, escrito antes de tener resultados.   node experimentos/13-derivados/analizar.mjs [--semillas 1301-1312] [--salidas carpeta] [--ver]
// Los brazos de la carpeta mercado/ (la mesa vende y compra a cualquier precio) salen de otra copia del motor: ver sin-limite.mjs.
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SALIDAS, argumentos, cargarExperimento, congelarMotor, escribirAtomico, importarDe, leerJson, libreria, trabajos } from '../../laboratorio/comun.mjs';
import { semillasDe } from './lote.mjs';
import { copiaSinLimite } from './sin-limite.mjs';

const AQUI = dirname(fileURLToPath(import.meta.url)), op = argumentos(process.argv.slice(2), ['semillas', 'salidas', 'ver']), salidas = op.salidas || SALIDAS;
const R = (x, c = 4) => (Number.isFinite(x) ? Number(x.toPrecision(c)) : null), media = (v) => v.reduce((a, b) => a + b, 0) / v.length;
const mediana = (v) => { const o = v.filter(Number.isFinite).sort((a, b) => a - b), n = o.length; return n ? (o[(n - 1) >> 1] + o[n >> 1]) / 2 : NaN; };
const suma = (o) => Object.fromEntries(o);

async function leer(ruta, motorDe) {
  const def = cargarExperimento(ruta, op.semillas ? { semillas: op.semillas } : {});
  if (motorDe) process.env.LAB_MOTOR = motorDe; const motor = congelarMotor(salidas); if (motorDe) delete process.env.LAB_MOTOR;
  const lib = await libreria(motor), celda = new Map(), faltan = [];
  for (const b of def.brazos) celda.set(b.id, trabajos({ ...def, semillas: semillasDe(def, b) }, b, motor, lib).map((t) => {
    const x = leerJson(join(salidas, def.carpeta, t.archivo));
    if (x && x.huella === t.huella && x.extra) return x;
    faltan.push(t.archivo); return null;
  }).filter(Boolean));
  return { def, motor, lib, celda, faltan };
}
const d = await leer(join(AQUI, 'experimento.json')), { def, motor, lib, celda, faltan } = d;
if (faltan.length) { console.error(`faltan ${faltan.length} simulaciones: ${faltan.slice(0, 5).join(', ')}…`); process.exit(1); }
const otro = existsSync(join(AQUI, 'mercado', 'experimento.json')) ? await leer(join(AQUI, 'mercado', 'experimento.json'), copiaSinLimite(salidas)) : null;
if (otro) { if (otro.faltan.length) console.error(`mercado/: faltan ${otro.faltan.length}`); for (const [k, v] of otro.celda) if (v.length) celda.set(k, v); }
// Añadido después de ver los resultados: los brazos sin arbitraje, para entender por qué en C la bolsa se mueve cada día algo más que sin derivados.
const arb = existsSync(join(AQUI, 'sin-arbitraje', 'experimento.json')) ? await leer(join(AQUI, 'sin-arbitraje', 'experimento.json')) : null;
if (arb) { if (arb.faltan.length) console.error(`sin-arbitraje/: faltan ${arb.faltan.length}`); for (const [k, v] of arb.celda) if (v.length) celda.set(k, v); }
const CONTROL = def.brazos[0].id;
const [inf, hec] = await Promise.all(['analisis/inferencia.js', 'analisis/hechos.js'].map((f) => importarDe(motor.dir, f)));

// ---------------------------------------------------------------- una fila de medidas por simulación
const deGamma = (x, k) => x.extra.derivados && x.extra.derivados.porGamma[k];
function fila(x) {
  const c = x.extra.crashes, dec = 10 / x.anios, r = x.resumen;
  const f = { crashesDecada: c.length * dec, crashesDentroDecada: c.filter((y) => y.dentro / y.total > 0.5).length * dec, caidaCrash: c.length ? media(c.map((y) => y.caida)) : NaN, peorCaida: c.length ? Math.min(...c.map((y) => y.caida)) : NaN,
    bajistasSiglo: r.medidas.bajistasSiglo, volIndice: r.medidas.volIndice, volMensual: x.extra.volMensual, peorDia: x.extra.peorDia, desplomesSiglo: r.medidas.desplomesSiglo, inerciaMensual: r.medidas.acfMes, rentReal: r.medidas.rentReal, perMediano: r.medidas.perMediano };
  const e = x.extra.derivados;
  if (e) { const a = deGamma(x, 'empuja'), b = deGamma(x, 'frena'); Object.assign(f, { abiertos: e.volumen.Futuros[1] + e.volumen.Compra[1] + e.volumen.Venta[1], cobertura: e.cobertura, gamma: e.gammaMedia, masCuandoEmpuja: a.tamano / b.tamano, sigueCuandoEmpuja: a.sigue - b.sigue }); }
  return f;
}
const filas = new Map([...celda].map(([id, l]) => [id, new Map(l.map((x) => [x.semilla, fila(x)]))]));
const col = (id, k, S) => (S || [...filas.get(id).keys()]).map((s) => filas.get(id).get(s)[k]);
const comunes = (a, b) => [...filas.get(a).keys()].filter((s) => filas.get(b).has(s));
/** b − a, semilla a semilla. */
const resta = (b, a, k) => { const S = comunes(a, b), x = inf.emparejar(col(a, k, S), col(b, k, S)), base = media(col(a, k, S).filter(Number.isFinite)); return { n: x.n, media: R(x.valor), bajo: R(x.bajo), alto: R(x.alto), p: R(x.p), aFavor: x.aFavor, base: R(base) }; };
const PRINCIPALES = ['crashesDecada', 'caidaCrash', 'volIndice', 'volMensual', 'bajistasSiglo', 'peorDia', 'desplomesSiglo', 'inerciaMensual', 'rentReal'];
const compara = (b, a) => suma(PRINCIPALES.map((k) => [k, resta(b, a, k)]));
/** El veredicto escrito en el diseño. */
function veredicto(e) {
  const t = 0.2 * e.base;
  if (e.alto < 0) return 'estabilizan'; if (e.bajo > 0) return 'desestabilizan';
  return e.alto - e.bajo < 2 * t ? 'no se nota' : 'no se puede responder con estas semillas';
}
const analisis = { principal: {}, brazos: {}, gamma: {}, contratos: {}, hechos: {}, mercado: {}, ganan: {}, orden: {}, peoresDias: {} };
// 1. ¿estabilizan o provocan crashes?
for (const [p, nombre] of [['', 'conPrima'], ['sp.', 'sinPrima']]) { const e = compara(`${p}D`, `${p}C`); analisis.principal[nombre] = { ...e, veredicto: veredicto(e.crashesDecada) }; }
for (const id of ['A', 'B', 'E1', 'E2', 'E3', 'M', 'M3']) if (filas.has(id)) analisis.brazos[`${id}-C`] = compara(id, 'C');
for (const id of ['E1', 'E2', 'E3', 'M', 'M3']) if (filas.has(id)) analisis.brazos[`${id}-D`] = compara(id, 'D');
analisis.brazos['D-B'] = compara('D', 'B'); analisis.brazos['D-A'] = compara('D', 'A'); analisis.brazos['C-B'] = compara('C', 'B'); analisis.brazos['B-A'] = compara('B', 'A'); analisis.brazos['sp.D-sp.A'] = compara('sp.D', 'sp.A');
if (filas.has('Ca') && filas.has('Da') && filas.has('Ba')) for (const [b, a] of [['Da', 'Ca'], ['Ca', 'Ba'], ['Da', 'Ba']]) analisis.brazos[`${b}-${a}`] = compara(b, a);
for (const id of [...celda.keys()].filter((k) => celda.get(k)[0].extra.derivados)) {
  const l = celda.get(id).map((x) => x.extra.derivados), de = (f) => l.map(f), md = (f) => R(mediana(de(f)));
  analisis.contratos[id] = { n: l.length, abiertosFuturos: md((x) => x.volumen.Futuros[1]), abiertosCompra: md((x) => x.volumen.Compra[1]), abiertosVenta: md((x) => x.volumen.Venta[1]), cobertura: md((x) => x.cobertura), coberturaPeorAnio: R(Math.max(...de((x) => x.coberturaPeorAnio))),
    futurosEnTope: md((x) => x.enTope.futuros), pedidoSinDar: md((x) => x.foto.falta / x.foto.tiene), gamma: md((x) => x.gammaMedia), diasQueEmpuja: md((x) => x.gammaNegativa) };
}
// ¿Depende de lo que la mesa tiene que hacer? Contra lo mismo en C, donde la cobertura no toca la bolsa.
for (const [b, a] of [['D', 'C'], ['sp.D', 'sp.C'], ['E3', 'C'], ['M', 'C'], ['M3', 'C']]) if (filas.has(b)) analisis.gamma[`${b}-${a}`] = { masCuandoEmpuja: resta(b, a, 'masCuandoEmpuja'), sigueCuandoEmpuja: resta(b, a, 'sigueCuandoEmpuja') };
// Los hechos, con las mismas ventanas de años en los tres brazos
const enD = celda.get('D'), enA = celda.get('A');
for (const id of ['A', 'B', 'C', 'D']) {
  const j = hec.juntarSemillas(celda.get(id).map((x) => x.resumen.medidas));
  analisis.hechos[id] = { n: j.n, cumple: suma(j.hechos.map((h) => [h.id, [h.cumple, R(h.valor), ...h.tambien.map((y) => R(y.valor))]])), veces: suma(j.hechos.map((h) => [h.id, R(media(celda.get(id).map((x) => (x.resumen.cumple[h.id] ? 1 : 0))), 2)])), inerciaMensual: R(j.medidas.acfMes) };
}
{ const S = new Set(enA.map((x) => x.semilla)), m = (id, k) => celda.get(id).filter((x) => S.has(x.semilla)).map((x) => x.resumen.medidas[k] ?? NaN);
  analisis.hechos.diferencias = suma(hec.HECHOS.flatMap((h) => [h.clave, ...(h.tambien || []).map((y) => y.clave)]).concat('acfMes').map((k) => [k, suma([['D-A', 'A'], ['D-C', 'C']].map(([n, a]) => { const x = inf.emparejar(m(a, k), m('D', k)); return [n, [R(x.valor), R(x.bajo), R(x.alto)]]; }))])); }
// ¿Es creíble el mercado?
for (const id of ['D', 'sp.D']) {
  const l = celda.get(id), e = l.map((x) => x.extra.derivados), i = (f) => { const v = inf.intervalo(l.map(f)); return [R(v.valor), R(v.bajo), R(v.alto)]; }, de = (f) => i((x) => f(x.extra.derivados));
  const est = (q, k) => (x) => { const y = x.resumen.estrategias; return y.filas[q] ? y.filas[q][y.columnas.indexOf(k)] : NaN; };
  analisis.mercado[id] = { miedo: de((x) => x.miedo), prima: de((x) => x.primaMedia), varianzaPagada: de((x) => x.varianzaPagada), corrMiedo: de((x) => x.corrMiedo), corrMiedo5: de((x) => x.corrMiedo5), corrMiedoDiaSiguiente: de((x) => x.corrMiedoSig), masCaraAbajo: de((x) => x.masCaraAbajo),
    pendienteIndice: de((x) => x.foto.alaAbajo - x.foto.alaArriba), pendienteEmpresas: de((x) => x.foto.alaAbajoEmp - x.foto.alaArribaEmp), corrInclinacion: de((x) => x.corrInclinacion), betaAseguradora: i(est('aseguradora', 'beta')), volAseguradora: i(est('aseguradora', 'volatilidad')),
    ventaPorCompra: de((x) => x.ventaPorCompra), capital: de((x) => x.capital), quiebrasSiglo: R(100 * e.reduce((s, x) => s + x.quiebras, 0) / (def.anios * l.length)), quiebrasPorSemilla: e.map((x) => x.quiebras), impagos: e.reduce((s, x) => s + x.impagos, 0), recortado: R(media(e.map((x) => x.recortado))),
    cobertura: de((x) => x.cobertura), coberturaPeorAnio: R(Math.max(...e.map((x) => x.coberturaPeorAnio))), puesto: de((x) => x.puesto) };
}
// 2. ¿quién gana? En % de su patrimonio al año
{ const l = celda.get('D'), claves = [...new Set(l.flatMap((x) => Object.keys(x.extra.derivados.resultado)))];
  for (const k of claves) { const v = l.map((x) => x.extra.derivados.resultado[k]).map((y) => (y ? y[0] / y[1] / def.anios : NaN)), i = inf.intervalo(v); if (i.n >= l.length / 2) analisis.ganan[k] = [R(i.valor), R(i.bajo), R(i.alto), i.n]; }
  const i = inf.intervalo(l.map((x) => x.extra.derivados.sumaClientes)), p = inf.intervalo(l.map((x) => x.extra.derivados.puesto / def.anios)); analisis.todosLosClientes = { enParteDeLaBolsaAlAnio: [R(i.valor), R(i.bajo), R(i.alto)], pusoLaEconomiaReal: [R(p.valor), R(p.bajo), R(p.alto)] }; }
// 3. ¿cambia el orden de las 25 de siempre? El mismo ruido en las dos comparaciones: media de una mitad contra media de la otra.
{ const { Azar } = await importarDe(motor.dir, 'azar.js'), r = new Azar().sembrar(13, 31, 0x0a07), ids = Object.keys(def.brazos.find((b) => b.id === 'B').poblacion).filter((k) => !def.nuevas.includes(k));
  const tabla = (id) => celda.get(id).map((x) => { const y = x.resumen.estrategias, c = y.columnas.indexOf('ventaja'); return ids.map((k) => (y.filas[k] ? y.filas[k][c] ?? NaN : NaN)); });
  const C = tabla('C'), D = tabla('D'), n = C.length, prom = (T, l) => ids.map((_, k) => { const v = l.map((s) => T[s][k]).filter(Number.isFinite); return v.length ? media(v) : NaN; });
  const rangos = (v) => { const o = v.map((x, i) => [x === x ? x : -9, i]).sort((a, b) => a[0] - b[0]), s = []; o.forEach(([, i], k) => { s[i] = k; }); return s; };
  const rho = (a, b) => { const x = rangos(a), y = rangos(b), q = x.length; return 1 - 6 * x.reduce((s, z, i) => s + (z - y[i]) ** 2, 0) / (q * (q * q - 1)); };
  let menor = 0; const u = [], v = [];
  for (let k = 0; k < 1000; k++) { const o = [...Array(n).keys()]; for (let i = n - 1; i > 0; i--) { const j = r.entero(i + 1); [o[i], o[j]] = [o[j], o[i]]; } const a = o.slice(0, n >> 1), b = o.slice(n >> 1), x = rho(prom(C, a), prom(D, b)), y = rho(prom(C, a), prom(C, b)); u.push(x); v.push(y); if (x < y) menor++; }
  analisis.orden = { estrategias: ids.length, cruzada: R(media(u)), deControl: R(media(v)), vecesMenor: menor / 1000, conTodas: R(rho(prom(C, [...C.keys()]), prom(D, [...D.keys()]))), veredicto: menor / 1000 >= 0.95 ? 'cambian el orden' : 'no se ha visto que cambien el orden' }; }
// 4. los peores días (solo descriptivo)
for (const id of ['D', 'E3', 'M', 'M3']) if (celda.has(id)) { const l = celda.get(id).flatMap((x) => x.extra.peores); analisis.peoresDias[id] = { dias: l.length, caidaMedia: R(media(l.map((x) => x.ret))), cobertura: R(media(l.map((x) => x.cobertura))), coberturaMaxima: R(Math.max(...l.map((x) => x.cobertura))), seguroDinamico: R(media(l.map((x) => x.seguro || 0))) }; }

// ---------------------------------------------------------------- resultados.json, en el formato del laboratorio
const claves = ['crashesDecada', 'crashesDentroDecada', 'caidaCrash', 'volIndice', 'volMensual', 'bajistasSiglo', 'peorDia', 'desplomesSiglo', 'inerciaMensual', 'rentReal', 'perMediano'], brazos = def.brazos.concat(...[otro, arb].map((x) => (x ? x.def.brazos.filter((b) => filas.has(b.id)) : [])));
const cuenta = (v) => { const i = inf.intervalo(v); return { media: R(i.valor), mediana: R(mediana(v)), bajo: R(i.bajo), alto: R(i.alto) }; };
const r = { formato: 1, id: def.id, titulo: def.titulo, pregunta: def.pregunta, version: def.version, codigo: motor.codigo, codigoDistinto: false, modelo: lib.VERSION_MODELO, anios: def.anios, calentamiento: def.calentamiento, semillas: def.semillas, control: CONTROL, principal: def.principal,
  faltan: [], desconocidas: [], recortado: 0, analisis,
  brazos: brazos.map((b) => ({ id: b.id, nombre: b.nombre, n: filas.get(b.id).size, medidas: suma(claves.map((k) => [k, { ...cuenta(col(b.id, k)), ...(k === def.principal ? { valores: col(b.id, k).map((x) => R(x, 3)) } : {}) }])) })),
  diferencias: brazos.filter((b) => b.id !== CONTROL).map((b) => ({ brazo: b.id, contra: CONTROL, n: comunes(CONTROL, b.id).length, medidas: suma(claves.map((k) => { const { base, ...x } = resta(b.id, CONTROL, k); return [k, x]; })) })) };
const texto = `${JSON.stringify(r)}\n`;
escribirAtomico(join(op.salidas ? salidas : AQUI, 'resultados.json'), texto);
console.log(`resultados.json: ${Buffer.byteLength(texto)} bytes`);
if (op.ver) console.log(JSON.stringify(analisis, null, 1).replace(/\n\s+(-?[\d.e-]+|null)(,?)(?=\n)/g, ' $1$2'));
