// El análisis del experimento 14, escrito antes de tener resultados.   node experimentos/14-apalancamiento/analizar.mjs [--semillas 1401-1404] [--salidas carpeta] [--parcial] [--ver]
// Los brazos de la carpeta sin-ventas/ (el banco no obliga a vender) salen de otra copia del motor: ver sin-ventas.mjs.
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SALIDAS, argumentos, cargarExperimento, congelarMotor, escribirAtomico, importarDe, leerJson, libreria, trabajos } from '../../laboratorio/comun.mjs';
import { semillasDe } from './lote.mjs';
import { copiaSinVentas } from './sin-ventas.mjs';

const AQUI = dirname(fileURLToPath(import.meta.url)), op = argumentos(process.argv.slice(2), ['semillas', 'salidas', 'ver', 'parcial']), salidas = op.salidas || SALIDAS;
const R = (x, c = 4) => (Number.isFinite(x) ? Number(x.toPrecision(c)) : null), media = (v) => v.reduce((a, b) => a + b, 0) / v.length, objeto = (o) => Object.fromEntries(o);
const mediana = (v) => { const o = v.filter(Number.isFinite).sort((a, b) => a - b), n = o.length; return n ? (o[(n - 1) >> 1] + o[n >> 1]) / 2 : NaN; };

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
const { def, motor, lib, celda, faltan } = await leer(join(AQUI, 'experimento.json')), otro = await leer(join(AQUI, 'sin-ventas', 'experimento.json'), copiaSinVentas(salidas));
for (const [k, v] of otro.celda) celda.set(k, v);
faltan.push(...otro.faltan);
if (faltan.length) { console.error(`faltan ${faltan.length} simulaciones: ${faltan.slice(0, 5).join(', ')}…`); if (!op.parcial) process.exit(1); for (const [k, v] of celda) if (v.length < 3) celda.delete(k); }
// Añadido después de ver parte de los resultados: los tres brazos «todos» a 40 años. No entran en ninguna comparación con los de 25.
const largo = await leer(join(AQUI, 'largo', 'experimento.json'));
if (largo.faltan.length) console.error(`largo/: faltan ${largo.faltan.length}`); else for (const [k, v] of largo.celda) celda.set(k, v);
// Añadido después de ver los resultados: el crédito se abre al acabar el rodaje. Se comparan con F.
const tras = await leer(join(AQUI, 'tras-el-rodaje', 'experimento.json'));
if (tras.faltan.length) console.error(`tras-el-rodaje/: faltan ${tras.faltan.length}`); if (!tras.faltan.length || op.parcial) for (const [k, v] of tras.celda) if (v.length > 2) celda.set(k, v);
const inf = await importarDe(motor.dir, 'analisis/inferencia.js');

// ---------------------------------------------------------------- una fila de medidas por simulación
/** Un dato que falta se guarda como null, y null contaría como 0 al restar. */
const sinNulos = (x) => (x === null ? NaN : Array.isArray(x) ? x.map(sinNulos) : typeof x === 'object' ? objeto(Object.entries(x).map(([k, v]) => [k, sinNulos(v)])) : x);
function fila(crudo) {
  const x = sinNulos(crudo), r = x.resumen, e = x.extra, c = e.crashes, siglo = 100 / x.anios, C = e.comparacion, H = e.cohorte, est = (q, k) => { const y = r.estrategias; return y.filas[q] ? y.filas[q][y.columnas.indexOf(k)] : NaN; };
  const tarde = c.filter((y) => y.pico >= 10 * 252), f = { crashesTarde: tarde.length * 100 / (x.anios - 5), hondosTarde: tarde.filter((y) => y.caida <= -0.4).length * 100 / (x.anios - 5), crashesDecada: c.length * siglo / 10, crashesSiglo: c.length * siglo, hondos: c.filter((y) => y.caida <= -0.4).length * siglo, caidaCrash: c.length ? media(c.map((y) => y.caida)) : NaN, mayorCaida: e.caidaMaxima, perAlto: r.medidas.perP90, burbuja: r.medidas.perP90 >= 100 ? 1 : 0, hundida: e.caidaMaxima <= -0.9 ? 1 : 0, nadie: Object.values(r.estrategias.filas).every((y) => !(y[r.estrategias.columnas.indexOf('inversoresFinal')] > 0)) ? 1 : 0, dentroSiglo: c.filter((y) => y.dentro / y.total > 0.5).length * siglo,
    volIndice: r.medidas.volIndice, volMensual: e.volMensual, bajistasSiglo: r.medidas.bajistasSiglo, bajistasCaida: r.medidas.bajistasCaida, hundimientosSiglo: r.medidas.hundimientosSiglo, desplomesSiglo: r.medidas.desplomesSiglo, rentReal: r.medidas.rentReal, perMediano: r.medidas.perMediano, peorDia: e.peorDia,
    credito: e.credito.medio, creditoPico: e.credito.pico, llamadas: e.credito.llamadas, forzadas: e.forzadas.llamada + e.forzadas.recorte + e.forzadas.embargo, forzadasCrash: c.length ? media(c.map((y) => y.llamada + y.recorte)) : NaN, recorteCrash: c.length ? media(c.map((y) => y.recorte)) : NaN,
    quiebrasBanco: e.banco.quebrado * siglo, rescatesBanco: e.banco.rescates * siglo, puestoBanco: e.banco.puesto, perdidoBanco: e.banco.perdidoAlAnio, capitalMinimo: e.banco.capitalMinimo, bancoQuiebra: e.banco.quebrado > 0 ? 1 : 0,
    ruinaTodos: H.todos.ruina, xTodos: H.todos.x, familiaTodos: H.todos.familia, ventajaApalancado: est('apalancado', 'ventaja') - est('indexado', 'ventaja'), ruinaApalancado: est('apalancado', 'ruinaAnual'), ruinaIndexado: est('indexado', 'ruinaAnual'), quedanApalancados: est('apalancado', 'inversoresFinal'),
    margenAlAnio: (e.ruinas.margen || 0) / x.anios, ruinasAlAnio: Object.values(e.ruinas).reduce((a, b) => a + b, 0) / x.anios, testigo: C.testigo.con - C.testigo.sin, ruinaTestigo: H.testigo.ruinaCon - H.testigo.ruinaSin };
  if (C.con) {
    const ult = e.seleccion[e.seleccion.length - 1], g = e.grupos, w = [1, 2, 3].map((q) => g[q].aniosPersona), pesa = (k) => { let a = 0, b = 0; for (const q of [1, 2, 3]) { a += w[q - 1] * g[q][k]; b += w[q - 1]; } return a / b; };
    Object.assign(f, { ganaCon: C.con.con, ganaSin: C.con.sin, ventajaDeuda: C.con.con - C.con.sin, ...objeto(['poca', 'media', 'mucha'].flatMap((k) => [[`ventaja_${k}`, C[k].con - C[k].sin], [`ruina_${k}`, H[k].ruinaCon - H[k].ruinaSin], [`ruinaCon_${k}`, H[k].ruinaCon]])),
      ruinaCon: H.con.ruinaCon, ruinaSin: H.con.ruinaSin, ruinaDeMas: H.con.ruinaCon - H.con.ruinaSin, ruina10DeMas: H.con.ruina10Con - H.con.ruina10Sin, porMargen: H.con.margenCon, supera: H.con.supera, xCon: H.con.xCon, xSin: H.con.xSin, familiaCon: H.con.familiaCon, familiaSin: H.con.familiaSin,
      seleccionPersonas: ult.personas.cambio - ult.personas.testigos, seleccionDinero: ult.dinero.cambio - ult.dinero.testigos, conAlFinal: ult.con, conDineroAlFinal: ult.conW, porEncimaDeTestigos: ult.personas.porEncimaDe,
      vecesCon: pesa('veces'), vecesMucha: g[3].veces, interesCon: pesa('interes'), interesMucha: g[3].interes, conDeuda: pesa('conDeuda'), nacenCon: pesa('nacen'), nacenSin: g[0].nacen, muerenCon: pesa('mueren'), muerenSin: g[0].mueren });
    for (const [a, b] of [[5, 1], [10, 2], [15, 3], [20, 4]]) { const s = e.seleccion[b]; f[`seleccion${a}`] = s.dinero.cambio - s.dinero.testigos; }
  }
  return f;
}
const filas = new Map([...celda].map(([id, l]) => [id, new Map(l.map((x) => [x.semilla, fila(x)]))]));
// La media de los tres máximos, semilla a semilla
const juntar = (nuevo, ids) => { if (!ids.every((i) => filas.has(i))) return; const S = [...filas.get(ids[0]).keys()].filter((s) => ids.every((i) => filas.get(i).has(s))); filas.set(nuevo, new Map(S.map((s) => [s, objeto(Object.keys(filas.get(ids[0]).get(s)).map((k) => [k, media(ids.map((i) => filas.get(i).get(s)[k]))]))]))); };
juntar('T', ['T2', 'T5', 'T10']); juntar('S', ['S2', 'S5', 'S10']); juntar('sp.T', ['sp.T2', 'sp.T5', 'sp.T10']); juntar('T5T10', ['T5', 'T10']); juntar('Tsv', ['T5.sv', 'T10.sv']); juntar('T.r', ['T2.r', 'T5.r', 'T10.r']);
const col = (id, k, S) => (S || [...filas.get(id).keys()]).map((s) => filas.get(id).get(s)[k] ?? NaN);
const dato = (id, k) => { const v = col(id, k), i = inf.intervalo(v); return [R(i.valor), R(i.bajo), R(i.alto)]; };
/** b − a, semilla a semilla: [diferencia, bajo, alto, cuánto había en a, semillas]. */
const resta = (b, a, k) => { const S = [...filas.get(a).keys()].filter((s) => filas.get(b).has(s)), x = inf.emparejar(col(a, k, S), col(b, k, S)), base = col(a, k, S).filter(Number.isFinite); return [R(x.valor), R(x.bajo), R(x.alto), R(media(base)), x.n]; };
const veredicto = ([x, a, b, base]) => { const t = 0.2 * Math.abs(base); return a > 0 ? (x >= t ? 'más' : 'algo más') : b < 0 ? 'menos' : b - a < 2 * t ? 'no se nota' : 'no se sabe'; };
const signo = ([, a, b]) => (a > 0 ? 'sí' : b < 0 ? 'no' : 'no se sabe'), hay = (...ids) => ids.every((i) => filas.has(i));

const analisis = { compensa: {}, seleccion: {}, crashes: {}, principal: {}, banco: {}, tipos: {}, apalancado: {}, brazos: {}, derivados: {}, estrategias: {}, crashPorCrash: {} };
const CONDEUDA = [...filas.keys()].filter((id) => [...filas.get(id).values()][0].ventajaDeuda !== undefined);
for (const id of CONDEUDA) {
  const d = (k) => dato(id, k);
  analisis.compensa[id] = { n: filas.get(id).size, ventaja: d('ventajaDeuda'), compensa: signo(d('ventajaDeuda')), suerte: d('testigo'), ganaCon: d('ganaCon'), ganaSin: d('ganaSin'), porTercios: objeto(['poca', 'media', 'mucha'].map((k) => [k, { ventaja: d(`ventaja_${k}`), ruinaDeMas: d(`ruina_${k}`), ruina: d(`ruinaCon_${k}`) }])), ruinaCon: d('ruinaCon'), ruinaSin: d('ruinaSin'), ruinaDeMas: d('ruinaDeMas'), ruinaSuerte: d('ruinaTestigo'), ruina10DeMas: d('ruina10DeMas'), porMargen: d('porMargen'),
    supera: d('supera'), porEuroCon: d('xCon'), porEuroSin: d('xSin'), familiaCon: d('familiaCon'), familiaSin: d('familiaSin'), veces: d('vecesCon'), vecesMucha: d('vecesMucha'), interes: d('interesCon'), interesMucha: d('interesMucha'), tiempoConDeuda: d('conDeuda') };
  analisis.seleccion[id] = { personas: d('seleccionPersonas'), dinero: d('seleccionDinero'), favorece: [signo(d('seleccionPersonas')), signo(d('seleccionDinero'))], a5: d('seleccion5'), a10: d('seleccion10'), a15: d('seleccion15'), a20: d('seleccion20'), quierenDeuda: d('conAlFinal'), dineroDeEllos: d('conDineroAlFinal'), nacen: [d('nacenCon')[0], d('nacenSin')[0]], mueren: [d('muerenCon')[0], d('muerenSin')[0]] };
}
const CLAVES = ['crashesSiglo', 'crashesTarde', 'hondosTarde', 'mayorCaida', 'hundida', 'hondos', 'caidaCrash', 'dentroSiglo', 'hundimientosSiglo', 'desplomesSiglo', 'volIndice', 'volMensual', 'rentReal', 'ruinaTodos', 'xTodos', 'familiaTodos', 'quiebrasBanco', 'perdidoBanco', 'forzadas', 'credito'];
const compara = (b, a) => objeto(CLAVES.map((k) => [k, resta(b, a, k)]));
const pares = [['T', 'N'], ['T2', 'N'], ['T5', 'N'], ['T10', 'N'], ['S', 'N'], ['S2', 'N'], ['S5', 'N'], ['S10', 'N'], ['T', 'S'], ['T2', 'S2'], ['T5', 'S5'], ['T10', 'S10'], ['T10', 'T2'], ['T5', 'T2'], ['T10', 'T5'], ['S10', 'S2'], ['F', 'N'], ['FT', 'F'], ['FT', 'N'], ['S2', 'F'], ['T2', 'FT'],
  ['sp.T', 'sp.N'], ['sp.T2', 'sp.N'], ['sp.T5', 'sp.N'], ['sp.T10', 'sp.N'], ['sp.S5', 'sp.N'], ['sp.T5', 'sp.S5'], ['T5T10', 'Tsv'], ['T5', 'T5.sv'], ['T10', 'T10.sv'], ['Tsv', 'N'], ['T5.barato', 'N.barato'], ['T5.caro', 'N.caro'], ['T5.barato', 'T5.caro'], ['N.barato', 'N.caro'], ['D.T5', 'D.S5'], ['T.r', 'F'], ['S2.r', 'F'], ['S5.r', 'F'], ['T2.r', 'F'], ['T5.r', 'F'], ['T10.r', 'F'], ['T2.r', 'FT'], ['T2.r', 'S2.r'], ['T5.r', 'S5.r'], ['T10.r', 'T2.r'], ['T.r', 'N']];
for (const [b, a] of pares) if (hay(a, b)) analisis.crashes[`${b}-${a}`] = compara(b, a);
for (const [n, b, a] of [['conPrima', 'T', 'N'], ['sinPrima', 'sp.T', 'sp.N'], ['trasElRodaje', 'T.r', 'F']]) if (hay(a, b)) { const x = resta(b, a, 'crashesSiglo'), y = resta(b, a, 'mayorCaida'), inverso = [-y[0], -y[2], -y[1], y[3]]; analisis.principal[n] = { crashes: x, hayMas: veredicto(x), mayorCaida: y, masHondos: veredicto(inverso) }; }
// ¿Depende de los tipos? Diferencia de diferencias
const doble = (k, [a, b, c, d]) => { const S = [...filas.get(a).keys()].filter((s) => [b, c, d].every((i) => filas.get(i).has(s))), i = inf.intervalo(S.map((s) => { const v = (id) => filas.get(id).get(s)[k]; return v(a) - v(b) - (v(c) - v(d)); })); return [R(i.valor), R(i.bajo), R(i.alto), i.n]; };
if (hay('T5.barato', 'T5.caro', 'N.barato', 'N.caro')) { for (const k of ['ventajaDeuda', 'ruinaDeMas', 'seleccionPersonas', 'seleccionDinero', 'credito', 'interesCon']) analisis.tipos[k] = resta('T5.barato', 'T5.caro', k); for (const k of ['crashesSiglo', 'mayorCaida', 'hondos', 'quiebrasBanco']) analisis.tipos[`doble_${k}`] = doble(k, ['T5.barato', 'N.barato', 'T5.caro', 'N.caro']); }
if (hay('D.T5', 'D.S5', 'T5', 'S5')) { for (const k of ['crashesSiglo', 'mayorCaida', 'hondos', 'quiebrasBanco']) analisis.derivados[`doble_${k}`] = doble(k, ['D.T5', 'D.S5', 'T5', 'S5']); analisis.derivados.ventaja = resta('D.T5', 'T5', 'ventajaDeuda'); }
for (const id of filas.keys()) {
  analisis.banco[id] = objeto(['quiebrasBanco', 'rescatesBanco', 'bancoQuiebra', 'puestoBanco', 'perdidoBanco', 'capitalMinimo'].map((k) => [k, dato(id, k)]));
  analisis.apalancado[id] = objeto(['ventajaApalancado', 'ruinaApalancado', 'ruinaIndexado', 'quedanApalancados'].map((k) => [k, dato(id, k)]));
  analisis.brazos[id] = { n: filas.get(id).size, ...objeto([...CLAVES, 'creditoPico', 'llamadas', 'margenAlAnio', 'ruinasAlAnio', 'forzadasCrash', 'recorteCrash', 'peorDia', 'hundida', 'nadie', 'burbuja', 'perAlto'].map((k) => [k, dato(id, k)])) };
}
// El efecto en los que no se endeudan: los de «sin deuda» en T contra todos en N (la gente es la misma; en N nadie se endeuda)
analisis.losDemas = objeto(['T2', 'T5', 'T10'].filter((id) => hay(id, 'N')).map((id) => { const S = [...filas.get(id).keys()].filter((s) => filas.get('N').has(s)), d = (a, b) => { const x = inf.emparejar(S.map((s) => filas.get('N').get(s)[b]), S.map((s) => filas.get(id).get(s)[a])); return [R(x.valor), R(x.bajo), R(x.alto)]; }; return [id, { ruina: d('ruinaSin', 'ruinaTodos'), porEuro: d('xSin', 'xTodos'), familia: d('familiaSin', 'familiaTodos') }]; }));
// Por estrategia: ventaja de los que quieren deuda sobre los que no, y arruinados
for (const id of ['T2', 'T5', 'T10', 'FT']) if (celda.has(id)) { const l = celda.get(id).map((x) => x.extra.porEstrategia), claves = [...new Set(l.flatMap((x) => Object.keys(x)))].sort(); analisis.estrategias[id] = objeto(claves.map((k) => { const i = inf.intervalo(l.map((x) => (x[k] && x[k].anios >= 10 ? x[k].con - x[k].sin : NaN))); return [k, [R(i.valor, 3), R(i.bajo, 3), R(i.alto, 3), R(media(l.map((x) => x[k]?.ruinaCon ?? NaN).filter(Number.isFinite)), 3), R(media(l.map((x) => x[k]?.ruinaSin ?? NaN).filter(Number.isFinite)), 3)]]; })); }
// Cada crash: qué parte de lo que venden los inversores se lo obliga el banco, y si los de más crédito previo son más hondos (solo descriptivo)
for (const [id, l] of celda) { const c = l.flatMap((x) => x.extra.crashes); if (c.length < 3) continue; const o = c.slice().sort((a, b) => a.credito - b.credito), q = Math.floor(c.length / 3), mc = (v) => R(media(v.map((x) => x.caida)));
  analisis.crashPorCrash[id] = { crashes: c.length, forzadas: R(media(c.map((x) => x.llamada + x.recorte))), conMasDeUnDecimo: R(c.filter((x) => x.llamada + x.recorte > 0.1).length / c.length), caidaMediana: R(mediana(c.map((x) => x.caida))), caidaPocoCredito: q ? mc(o.slice(0, q)) : null, caidaMuchoCredito: q ? mc(o.slice(-q)) : null }; }

// Añadido después de ver los resultados: las bolsas que entran en una burbuja de crédito sin freno (uno de cada diez días, el PER pasa de 100; sin deuda no pasa de unos 30) y las que no.
analisis.burbujas = objeto(['T2', 'T5', 'T10', 'sp.T2', 'sp.T5', 'sp.T10', 'T5.sv', 'T10.sv', 'T5.barato', 'T5.caro', 'D.T5', 'T2.r', 'T5.r', 'T10.r', 'T2.largo', 'T5.largo', 'T10.largo'].filter((id) => filas.has(id)).map((id) => { const v = [...filas.get(id).values()], d = (l, k) => (l.length ? R(mediana(l.map((x) => x[k]))) : null), g = (l) => ({ n: l.length, ventaja: d(l, 'ventajaDeuda'), ganaCon: d(l, 'ganaCon'), ganaSin: d(l, 'ganaSin'), ruinaCon: d(l, 'ruinaCon'), ruinaSin: d(l, 'ruinaSin'), supera: d(l, 'supera'), mayorCaida: d(l, 'mayorCaida'), crashesSiglo: d(l, 'crashesSiglo'), hundidas: l.filter((x) => x.hundida).length, sinNadie: l.filter((x) => x.nadie).length, seleccion: d(l, 'seleccionPersonas') });
  return [id, { con: g(v.filter((x) => x.burbuja)), sin: g(v.filter((x) => !x.burbuja)) }]; }));
{ const l = objeto(['T2', 'T5', 'T10'].filter((i) => filas.has(`${i}.largo`)).map((i) => [i, objeto(['ventajaDeuda', 'ruinaCon', 'ruinaSin', 'ruinaDeMas', 'supera', 'xCon', 'xSin', 'familiaCon', 'familiaSin', 'seleccionPersonas', 'seleccionDinero', 'mayorCaida', 'hundida', 'burbuja', 'nadie', 'crashesSiglo', 'bancoQuiebra'].map((k) => [k, dato(`${i}.largo`, k)]))])); analisis.largo = l; }

// ---------------------------------------------------------------- resultados.json, en el formato del laboratorio
const claves = ['crashesDecada', 'crashesSiglo', 'hundimientosSiglo', 'desplomesSiglo', 'bajistasSiglo', 'bajistasCaida', 'volIndice', 'rentReal', 'perMediano'], brazos = def.brazos.concat(otro.def.brazos, tras.def.brazos).filter((b) => celda.has(b.id)), CONTROL = def.brazos[0].id;
const cuenta = (v) => { const i = inf.intervalo(v); return { media: R(i.valor), mediana: R(mediana(v)), bajo: R(i.bajo), alto: R(i.alto) }; };
const difiere = (b, k) => { const S = [...filas.get(CONTROL).keys()].filter((s) => filas.get(b).has(s)), x = inf.emparejar(col(CONTROL, k, S), col(b, k, S)); return { n: x.n, media: R(x.valor), bajo: R(x.bajo), alto: R(x.alto), p: R(x.p), aFavor: x.aFavor }; };
const r = { formato: 1, id: def.id, titulo: def.titulo, pregunta: def.pregunta, version: def.version, codigo: motor.codigo, codigoDistinto: false, modelo: lib.VERSION_MODELO, anios: def.anios, calentamiento: def.calentamiento, semillas: def.semillas, control: CONTROL, principal: def.principal,
  faltan, desconocidas: [], recortado: 0, analisis,
  brazos: brazos.map((b) => ({ id: b.id, nombre: b.nombre, n: filas.get(b.id).size, medidas: objeto(claves.map((k) => [k, { ...cuenta(col(b.id, k)), ...(k === def.principal ? { valores: col(b.id, k).map((x) => R(x, 3)) } : {}) }])) })),
  diferencias: brazos.filter((b) => b.id !== CONTROL).map((b) => ({ brazo: b.id, contra: CONTROL, n: [...filas.get(CONTROL).keys()].filter((s) => filas.get(b.id).has(s)).length, medidas: objeto(claves.map((k) => [k, difiere(b.id, k)])) })) };
const texto = `${JSON.stringify(r)}\n`;
escribirAtomico(join(op.salidas || op.parcial ? join(salidas, 'bol-t34') : AQUI, 'resultados.json'), texto);
console.log(`resultados.json: ${Buffer.byteLength(texto)} bytes`);
if (op.ver) console.log(JSON.stringify(analisis, null, 1).replace(/\n\s+(-?[\d.e-]+|null)(,?)(?=\n)/g, ' $1$2').replace(/\n\s+\]/g, ' ]'));
