// Calibración: hipercubo latino de unos pocos parámetros, puntuado SOLO con los hechos que calibran (1-9, 14, 15 y, aparte, la inercia mensual) de datos/referencia-real.json.
// No calcula ni enseña nada sobre cómo le va a ninguna estrategia. Reanudable como un lote.
//   node laboratorio/calibrar.mjs --nombre r1 --parametros exposicion.base:0.6:1,creador.impacto --puntos 30 --semillas 1-4 --anios 20
//   node laboratorio/calibrar.mjs --nombre final --puntos 0 --semillas 1-8 --anios 40 --informe datos/realismo.json     (solo el punto actual)
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { RAIZ, SALIDAS, argumentos, canonico, congelarMotor, escribirAtomico, importarDe, leerJson, libreria, semillas, trabajos } from './comun.mjs';
import { cerrojo, ejecutar, vigilarProceso } from './lote.mjs';

/** n puntos en [0,1)^k: en cada eje, uno en cada franja de 1/n. */
export function hipercubo(n, k, uniforme) {
  const columnas = Array.from({ length: k }, () => {
    const p = Array.from({ length: n }, (_, i) => i);
    for (let i = n - 1; i > 0; i--) { const j = Math.floor(uniforme() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; }
    return p.map((f) => (f + uniforme()) / n);
  });
  return Array.from({ length: n }, (_, i) => columnas.map((c) => c[i]));
}
/** «clave[:min:max[:log]],…» con los límites y la escala del parámetro si no se dicen. */
export function rangos(texto, PARAMETROS) {
  return (Array.isArray(texto) ? texto : String(texto).split(',')).map((t) => {
    const d = typeof t === 'string' ? (([clave, min, max, escala]) => ({ clave, min, max, escala }))(t.split(':')) : t;
    const q = PARAMETROS.find((x) => x.clave === d.clave);
    if (!q) throw new Error(`no existe el parámetro «${d.clave}»`);
    const r = { clave: d.clave, min: Number(d.min ?? q.min), max: Number(d.max ?? q.max), escala: d.escala || q.escala || 'lineal', entero: !!q.entero };
    if (!(r.max > r.min) || (r.escala === 'log' && !(r.min > 0))) throw new Error(`${d.clave}: rango mal puesto (${r.min} a ${r.max})`);
    return r;
  });
}
export function valorEn(r, u) {
  const v = r.escala === 'log' ? r.min * Math.pow(r.max / r.min, u) : r.min + u * (r.max - r.min);
  return r.entero ? Math.round(v) : Number(v.toPrecision(4));
}
const fuera = (x, [a, b]) => Math.max(0, a === null ? 0 : a - x, b === null ? 0 : x - b);
/** La vara de medir una distancia: el ancho del rango, o el del real si por un lado no tiene límite. */
function escalaDe(x) {
  if (x.aceptable[0] !== null && x.aceptable[1] !== null) return x.aceptable[1] - x.aceptable[0];
  return Math.abs(x.real[1] - x.real[0]) || Math.abs(x.aceptable[0] ?? x.aceptable[1]) || 1;
}
/**
 * Menor es mejor. Por cada medida de un hecho que calibra: lo que se sale del rango aceptable (en anchos, tope 3) más una quinta parte de lo que se
 * sale del real. Sin poder medirla, 3. `comprobacion` lleva los demás hechos: se enseñan, no puntúan.
 */
export function puntuar(medidas, referencia) {
  let puntuacion = 0, cumplen = 0;
  const fallan = [], hechos = [], comprobacion = [];
  for (const h of referencia.hechos.concat(referencia.aparte || [])) {
    const partes = [{ clave: h.clave, aceptable: h.aceptable, real: h.real }, ...(h.tambien || [])];
    let p = 0, bien = true;
    for (const x of partes) {
      const v = medidas[x.clave];
      if (!Number.isFinite(v)) { p += 3; bien = false; continue; }
      const d = fuera(v, x.aceptable) / escalaDe(x);
      if (d > 0.01) bien = false;
      p += Math.min(3, d) + 0.2 * Math.min(3, fuera(v, x.real) / escalaDe(x));
    }
    const fila = { n: h.n, id: h.id, valor: Number.isFinite(medidas[h.clave]) ? Number(medidas[h.clave].toPrecision(4)) : null, cumple: bien, aceptable: h.aceptable };
    if (!h.calibra) { comprobacion.push(fila); continue; }
    puntuacion += p; hechos.push(fila);
    if (bien) cumplen++; else fallan.push(h.n);
  }
  return { puntuacion: Number(puntuacion.toFixed(3)), cumplen, de: hechos.length, fallan, hechos, comprobacion };
}

async function principal() {
  const op = argumentos(process.argv.slice(2), ['config', 'nombre', 'parametros', 'base', 'puntos', 'semillas', 'anios', 'calentamiento', 'procesos', 'semilla-diseno', 'salidas', 'informe', 'max-sims']);
  const c = { nombre: 'ronda', puntos: 30, semillas: '1-4', anios: 20, 'semilla-diseno': 1, ...(op.config ? JSON.parse(readFileSync(op.config, 'utf8')) : {}), ...op };
  const base = typeof c.base === 'string' ? JSON.parse(c.base) : c.base || {};
  const salidas = c.salidas || SALIDAS, destino = join(salidas, `calibrar-${c.nombre}`);
  const soltar = cerrojo(destino);
  vigilarProceso(soltar);
  try {
    const motor = congelarMotor(salidas), lib = await libreria(motor), { Azar } = await importarDe(motor.dir, 'azar.js');
    const { juntarSemillas } = await importarDe(motor.dir, 'analisis/hechos.js');
    const ref = JSON.parse(readFileSync(join(RAIZ, 'datos', 'referencia-real.json'), 'utf8'));
    const n = Number(c.puntos), ejes = n > 0 ? rangos(c.parametros ?? '', lib.PARAMETROS) : [];
    const azar = new Azar().sembrar(Number(c['semilla-diseno']), 0x0ca1);
    // p000 es siempre el punto actual (la base sin tocar)
    const puntos = [{}, ...hipercubo(n, ejes.length, () => azar.uniforme()).map((u) => Object.fromEntries(ejes.map((e, i) => [e.clave, valorEn(e, u[i])])))];
    const def = { id: `calibrar-${c.nombre}`, base, semillas: semillas(c.semillas), anios: Number(c.anios), calentamiento: c.calentamiento === undefined ? undefined : Number(c.calentamiento) };
    const brazos = puntos.map((cambios, i) => ({ id: `p${String(i).padStart(3, '0')}`, cambios }));
    const listas = brazos.map((b) => trabajos(def, b, motor, lib, { estrategias: false }));
    const r = await ejecutar(listas.flat(), motor, destino, { procesos: c.procesos, maxSims: c['max-sims'] });

    const filas = [];
    for (let i = 0; i < brazos.length; i++) {
      const s = listas[i].map((t) => [t, leerJson(join(destino, t.archivo))]).filter(([t, x]) => x?.huella === t.huella).map(([, x]) => x.resumen.medidas);
      if (s.length < def.semillas.length) continue;                 // un punto a medias no se compara con los enteros
      const j = juntarSemillas(s), medidas = Object.fromEntries(Object.entries(j.medidas).map(([k, v]) => [k, v ?? NaN]));
      const p = puntuar(medidas, ref);
      for (const h of p.hechos.concat(p.comprobacion)) h.rango = j.rango[ref.hechos.concat(ref.aparte || []).find((x) => x.id === h.id).clave]?.map((v) => (Number.isFinite(v) ? Number(v.toPrecision(4)) : null));
      filas.push({ punto: brazos[i].id, cambios: brazos[i].cambios, ...p });
    }
    filas.sort((a, b) => a.puntuacion - b.puntuacion || (a.punto < b.punto ? -1 : 1));
    const informe = { nombre: c.nombre, codigo: motor.codigo, modelo: lib.VERSION_MODELO, semillas: def.semillas, anios: def.anios, calentamiento: listas[0][0].calentamiento, base, ejes, puntosCompletos: filas.length, puntos: brazos.length, clasificacion: filas };
    escribirAtomico(join(destino, 'clasificacion.json'), `${JSON.stringify(informe, null, 1)}\n`);
    if (c.informe && filas.length) {
      const f = filas.find((x) => x.punto === 'p000') || filas[0];
      escribirAtomico(c.informe, `${JSON.stringify({ ...informe, ejes: undefined, clasificacion: undefined, puntosCompletos: undefined, puntos: undefined, punto: f }, null, 1)}\n`);
    }
    for (const f of filas.slice(0, 8)) console.log(`${f.punto}  ${f.puntuacion.toFixed(2).padStart(6)}  cumple ${f.cumplen}/${f.de}  fallan [${f.fallan.join(' ')}]  ${canonico(f.cambios)}`);
    if (filas.length) console.log(`\nMejor (${filas[0].punto}):\n${filas[0].hechos.map((h) => `  ${String(h.n).padStart(2)} ${h.cumple ? 'sí' : 'NO'}  ${h.id.padEnd(20)} ${h.valor}  [${h.aceptable.map((v) => v ?? '…').join(', ')}]`).join('\n')}`);
    console.log(`${join(destino, 'clasificacion.json')} (${filas.length}/${brazos.length} puntos completos)`);
    process.exitCode = r.fallos.length ? 1 : 0;
  } finally { soltar(); }
}
if (process.argv[1] === fileURLToPath(import.meta.url)) principal().catch((e) => { console.error(e.message); process.exitCode = 1; });
