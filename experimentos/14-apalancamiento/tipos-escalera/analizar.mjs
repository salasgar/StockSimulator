// El análisis de «¿a qué coste del préstamo deja de compensar endeudarse?» (experimento 14), escrito antes de tener resultados. Los criterios, en experimento.json.
//   node experimentos/14-apalancamiento/tipos-escalera/analizar.mjs [--salidas carpeta] [--parcial]
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SALIDAS, argumentos, cargarExperimento, congelarMotor, escribirAtomico, importarDe, leerJson, libreria, trabajos } from '../../../laboratorio/comun.mjs';
import { semillasDe } from '../lote.mjs';
import { fila } from '../medidas.mjs';

const AQUI = dirname(fileURLToPath(import.meta.url)), op = argumentos(process.argv.slice(2), ['salidas', 'parcial']), salidas = op.salidas || SALIDAS;
const R = (x, c = 4) => (Number.isFinite(x) ? Number(x.toPrecision(c)) : x === Infinity ? 'por encima' : x === -Infinity ? 'por debajo' : null), objeto = (o) => Object.fromEntries(o);
const media = (v) => { const w = v.filter(Number.isFinite); return w.length ? w.reduce((a, b) => a + b, 0) / w.length : NaN; };
const cuantil = (v, q) => { const o = v.slice().sort((a, b) => a - b), x = q * (o.length - 1), i = Math.floor(x); return i + 1 < o.length ? (o[i] === o[i + 1] ? o[i] : o[i] + (x - i) * (o[i + 1] - o[i])) : o[i]; };
/** Azar propio (mulberry32), para remuestrear semillas siempre igual. */
const dado = (s) => { let a = s >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

const def = cargarExperimento(join(AQUI, 'experimento.json'), {}), motor = congelarMotor(salidas), lib = await libreria(motor), inf = await importarDe(motor.dir, 'analisis/inferencia.js');
const filas = new Map(), diferencial = new Map(), faltan = [];
for (const b of def.brazos) {
  const m = new Map();
  diferencial.set(b.id, b.cambios['banco.interesMargen'] ?? 0.025);
  for (const t of trabajos({ ...def, semillas: semillasDe(def, b) }, b, motor, lib)) {
    const x = leerJson(join(salidas, def.carpeta, t.archivo));
    if (!(x && x.huella === t.huella && x.extra)) { faltan.push(t.archivo); continue; }
    m.set(t.semilla, { ...fila(x), tipo: x.resumen.contexto.tipo ?? NaN });
  }
  filas.set(b.id, m);
}
if (faltan.length) { console.error(`faltan ${faltan.length} simulaciones: ${faltan.slice(0, 5).join(', ')}…`); if (!op.parcial) process.exit(1); }

const todas = (id) => [...filas.get(id).keys()], col = (id, k, S) => S.map((s) => filas.get(id).get(s)[k] ?? NaN);
const dato = (id, k) => { const i = inf.intervalo(col(id, k, todas(id))); return [R(i.valor), R(i.bajo), R(i.alto), i.n]; };
const resta = (b, a, k) => { const S = todas(a).filter((s) => filas.get(b).has(s)), x = inf.emparejar(col(a, k, S), col(b, k, S)); return [R(x.valor), R(x.bajo), R(x.alto), x.n, R(x.p)]; };
const veredicto = ([, a, b]) => (a > 0 ? 'sí' : b < 0 ? 'no' : 'no se sabe');
const coste = (id, S) => media(col(id, 'tipo', S)) + diferencial.get(id);

/** Dónde cruza el 0 por primera vez la ventaja media, en línea recta entre vecinos (los brazos, en el orden de la escalera). −∞: ya no compensa en el primero; +∞: compensa hasta el último. */
function cruce(ids, S) {
  const v = ids.map((id) => media(col(id, 'ventajaDeuda', S))), c = ids.map((id) => coste(id, S));
  if (!(v[0] > 0)) return -Infinity;
  for (let i = 0; i + 1 < v.length; i++) if (v[i] > 0 && !(v[i + 1] > 0)) return c[i] + (c[i + 1] - c[i]) * v[i] / (v[i] - v[i + 1]);
  return Infinity;
}
/** Pendiente por mínimos cuadrados de la ventaja media frente al coste medido: puntos de ventaja por punto de coste. */
function pendiente(ids, S) {
  const x = ids.map((id) => coste(id, S)), y = ids.map((id) => media(col(id, 'ventajaDeuda', S))), mx = media(x), my = media(y);
  let a = 0, b = 0; for (let i = 0; i < x.length; i++) { a += (x[i] - mx) * (y[i] - my); b += (x[i] - mx) ** 2; }
  return a / b;
}
const ESCALERAS = { prestamo: ['d.m0', 'd.m25', 'd.m50', 'd.m75', 'd.m100', 'd.m150'], tipos: ['t.s-4', 't.s-2', 'd.m25', 't.s+2', 't.s+4'] };
const analisis = { brazos: {}, escaleras: {}, muchoCredito: {}, pendientes: {} };
for (const b of def.brazos) {
  const id = b.id, v = dato(id, 'ventajaDeuda');
  analisis.brazos[id] = { coste: R(coste(id, todas(id))), tipoOficial: R(media(col(id, 'tipo', todas(id)))), ventaja: v, compensa: veredicto(v), suerte: dato(id, 'testigo'), ruinaCon: dato(id, 'ruinaCon'), ruinaSin: dato(id, 'ruinaSin'),
    veces: dato(id, 'vecesCon'), tiempoConDeuda: dato(id, 'conDeuda'), interesPagado: dato(id, 'interesCon'), rentReal: dato(id, 'rentReal'), seleccionDinero: dato(id, 'seleccionDinero'), burbujas: [...filas.get(id).values()].filter((y) => y.burbuja).length };
}
const azar = dado(1414), VECES = 4000, muestrasPend = {};
for (const [nombre, ids] of Object.entries(ESCALERAS)) {
  if (!ids.every((id) => filas.get(id).size >= 3)) continue;
  const S = todas(ids[0]).filter((s) => ids.every((id) => filas.get(id).has(s))), cruces = [], pend = [];
  for (let k = 0; k < VECES; k++) { const M = S.map(() => S[Math.floor(azar() * S.length)]); cruces.push(cruce(ids, M)); pend.push(pendiente(ids, M)); }
  muestrasPend[nombre] = pend;
  const ver = ids.map((id) => analisis.brazos[id].compensa), ultimoSi = ids.filter((_, i) => ver[i] === 'sí').pop() ?? null, primerNo = ids.find((_, i) => ver[i] === 'no') ?? null;
  analisis.escaleras[nombre] = { brazos: ids, costes: ids.map((id) => R(coste(id, S))), ventajas: ids.map((id) => R(media(col(id, 'ventajaDeuda', S)))),
    cruce: [R(cruce(ids, S), 3), R(cuantil(cruces, 0.025), 3), R(cuantil(cruces, 0.975), 3)], porEncimaDelUltimo: R(cruces.filter((x) => x === Infinity).length / VECES, 3), porDebajoDelPrimero: R(cruces.filter((x) => x === -Infinity).length / VECES, 3),
    ultimoQueCompensa: ultimoSi, costeUltimo: ultimoSi && analisis.brazos[ultimoSi].coste, primeroQueNo: primerNo, costePrimero: primerNo && analisis.brazos[primerNo].coste,
    pendiente: [R(pendiente(ids, S)), R(cuantil(pend, 0.025)), R(cuantil(pend, 0.975))] };
}
if (muestrasPend.tipos && muestrasPend.prestamo) { const d = muestrasPend.tipos.map((x, i) => x - muestrasPend.prestamo[i]), p = analisis.escaleras; analisis.pendientes = { tiposMenosPrestamo: [R(p.tipos.pendiente[0] - p.prestamo.pendiente[0]), R(cuantil(d, 0.025)), R(cuantil(d, 0.975))] }; }
for (const id of ['r.m0', 'r.s-4m0']) if (filas.get(id).size >= 3 && filas.get('r.m25').size >= 3) analisis.muchoCredito[id] = { compensa: analisis.brazos[id].compensa, frenteAFabrica: resta(id, 'r.m25', 'ventajaDeuda') };

const r = { formato: 1, id: def.id, titulo: def.titulo, version: def.version, codigo: motor.codigo, modelo: lib.VERSION_MODELO, anios: def.anios, calentamiento: def.calentamiento, semillas: def.semillas, faltan, analisis };
escribirAtomico(join(op.parcial ? join(salidas, def.carpeta, 'parcial') : AQUI, 'resultados.json'), `${JSON.stringify(r)}\n`);
console.log(JSON.stringify(analisis, null, 1).replace(/\n\s+(-?[\d.e-]+|null|"[^"]*")(,?)(?=\n)/g, ' $1$2').replace(/\n\s+\]/g, ' ]'));
