// El análisis de la repetición con más bolsas de «¿depende de los tipos?» (experimento 14), escrito antes de tener resultados. Los criterios, en experimento.json.
//   node experimentos/14-apalancamiento/tipos-mas-bolsas/analizar.mjs [--salidas carpeta] [--parcial]
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SALIDAS, argumentos, cargarExperimento, congelarMotor, escribirAtomico, importarDe, leerJson, libreria, trabajos } from '../../../laboratorio/comun.mjs';
import { semillasDe } from '../lote.mjs';
import { fila } from '../medidas.mjs';

const AQUI = dirname(fileURLToPath(import.meta.url)), op = argumentos(process.argv.slice(2), ['salidas', 'parcial']), salidas = op.salidas || SALIDAS;
const R = (x, c = 4) => (Number.isFinite(x) ? Number(x.toPrecision(c)) : null), objeto = (o) => Object.fromEntries(o);
const media = (v) => { const w = v.filter(Number.isFinite); return w.length ? w.reduce((a, b) => a + b, 0) / w.length : NaN; };

const def = cargarExperimento(join(AQUI, 'experimento.json'), {}), motor = congelarMotor(salidas), lib = await libreria(motor), inf = await importarDe(motor.dir, 'analisis/inferencia.js');
const filas = new Map(), faltan = [];
for (const b of def.brazos) {
  const m = new Map();
  for (const t of trabajos({ ...def, semillas: semillasDe(def, b) }, b, motor, lib)) {
    const x = leerJson(join(salidas, def.carpeta, t.archivo));
    if (!(x && x.huella === t.huella && x.extra)) { faltan.push(t.archivo); continue; }
    m.set(t.semilla, { ...fila(x), tipo: x.resumen.contexto.tipo ?? NaN });
  }
  filas.set(b.id, m);
}
if (faltan.length) { console.error(`faltan ${faltan.length} simulaciones: ${faltan.slice(0, 5).join(', ')}…`); if (!op.parcial) process.exit(1); }

const comunes = (...ids) => [...filas.get(ids[0]).keys()].filter((s) => ids.every((i) => filas.get(i).has(s)));
const col = (id, k, S) => S.map((s) => filas.get(id).get(s)[k] ?? NaN);
const dato = (id, k) => { const i = inf.intervalo(col(id, k, [...filas.get(id).keys()])); return [R(i.valor), R(i.bajo), R(i.alto), i.n]; };
/** b − a, semilla a semilla: [diferencia, bajo, alto, semillas, p de signos]. */
const resta = (b, a, k) => { const S = comunes(a, b), x = inf.emparejar(col(a, k, S), col(b, k, S)); return [R(x.valor), R(x.bajo), R(x.alto), x.n, R(x.p)]; };
const doble = (k, [a, b, c, d]) => { const S = comunes(a, b, c, d), i = inf.intervalo(S.map((s) => { const v = (id) => filas.get(id).get(s)[k]; return v(a) - v(b) - (v(c) - v(d)); })); return [R(i.valor), R(i.bajo), R(i.alto), i.n]; };
const signo = ([, a, b]) => (a > 0 ? 'sí' : b < 0 ? 'no' : 'no se sabe');

const MARGEN = 0.025;                                   // banco.interesMargen: lo que el préstamo cuesta sobre el tipo oficial
const GRUPOS = ['T5', 'FT', 'T2r'], analisis = { depende: {}, compensa: {}, coste: {}, secundarias: {}, burbujas: {} };
const ps = [];
for (const g of GRUPOS) {
  const b = `m.${g}.barato`, c = `m.${g}.caro`;
  if (!(filas.get(b).size >= 3 && filas.get(c).size >= 3)) continue;
  const x = resta(b, c, 'ventajaDeuda');
  analisis.depende[g] = { baratoMenosCaro: x, depende: x[1] > 0 || x[2] < 0 ? 'sí' : 'no se sabe' };
  ps.push([g, x[4]]);
  for (const id of [b, c]) {
    const v = dato(id, 'ventajaDeuda');
    analisis.compensa[id] = { ventaja: v, compensa: signo(v), suerte: dato(id, 'testigo'), ruinaCon: dato(id, 'ruinaCon'), ruinaSin: dato(id, 'ruinaSin'), veces: dato(id, 'vecesCon'), tiempoConDeuda: dato(id, 'conDeuda'), interesPagado: dato(id, 'interesCon') };
    analisis.coste[id] = R(media(col(id, 'tipo', [...filas.get(id).keys()])) + MARGEN);
    const l = [...filas.get(id).values()];
    analisis.burbujas[id] = { conBurbuja: l.filter((y) => y.burbuja).length, de: l.length };
  }
  // Coste al que la ventaja media valdría 0, en línea recta entre los dos (solo si cambia de signo)
  const vb = analisis.compensa[b].ventaja[0], vc = analisis.compensa[c].ventaja[0], kb = analisis.coste[b], kc = analisis.coste[c];
  analisis.coste[`corte.${g}`] = vb * vc < 0 ? R(kb + (kc - kb) * vb / (vb - vc), 3) : null;
  analisis.secundarias[g] = objeto(['ruinaDeMas', 'seleccionPersonas', 'seleccionDinero', 'credito', 'interesCon', 'mayorCaida', 'crashesSiglo'].map((k) => [k, resta(b, c, k)]));
}
// Holm entre las tres comparaciones de la ventaja (para los añadidos; la principal es la de T5)
const ajust = inf.holm(ps.map(([, p]) => p));
ps.forEach(([g], i) => { analisis.depende[g].pHolm = R(ajust[i]); if (g !== 'T5') analisis.depende[g].depende = analisis.depende[g].depende === 'sí' && ajust[i] < 0.05 ? 'sí' : 'no se sabe'; });
if (['m.T5.barato', 'm.N.barato', 'm.T5.caro', 'm.N.caro'].every((i) => filas.get(i).size >= 3)) for (const k of ['crashesSiglo', 'mayorCaida', 'hondos', 'quiebrasBanco']) analisis.secundarias[`doble_${k}`] = doble(k, ['m.T5.barato', 'm.N.barato', 'm.T5.caro', 'm.N.caro']);
analisis.tipoOficial = objeto(def.brazos.map((b) => [b.id, R(media(col(b.id, 'tipo', [...filas.get(b.id).keys()])))]));

const r = { formato: 1, id: def.id, titulo: def.titulo, version: def.version, codigo: motor.codigo, modelo: lib.VERSION_MODELO, anios: def.anios, calentamiento: def.calentamiento, semillas: def.semillas, faltan, analisis };
const texto = `${JSON.stringify(r)}\n`;
escribirAtomico(join(op.parcial ? join(salidas, def.carpeta, 'parcial') : AQUI, 'resultados.json'), texto);
console.log(JSON.stringify(analisis, null, 1).replace(/\n\s+(-?[\d.e-]+|null|"[^"]*")(,?)(?=\n)/g, ' $1$2').replace(/\n\s+\]/g, ' ]'));
