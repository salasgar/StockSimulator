// Lo que comparten lote, obrero, agregar y calibrar: la copia congelada del motor, la definición de un experimento y sus huellas.
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const LABORATORIO = dirname(fileURLToPath(import.meta.url));
export const RAIZ = join(LABORATORIO, '..');
export const SALIDAS = join(LABORATORIO, 'salidas');
export const DIAS_ANIO = 252;

export const corta = (texto) => createHash('sha256').update(texto).digest('hex').slice(0, 16);
/** JSON con las claves ordenadas: la misma cosa da siempre el mismo texto. */
export function canonico(v) {
  if (Array.isArray(v)) return `[${v.map(canonico).join(',')}]`;
  if (v && typeof v === 'object') return `{${Object.keys(v).sort().filter((k) => v[k] !== undefined).map((k) => `${JSON.stringify(k)}:${canonico(v[k])}`).join(',')}}`;
  return JSON.stringify(v) ?? 'null';
}
/** Primero a un temporal y luego rename: un corte nunca deja un fichero a medias. */
export function escribirAtomico(ruta, texto) {
  mkdirSync(dirname(ruta), { recursive: true });
  const tmp = `${ruta}.${process.pid}.tmp`;
  writeFileSync(tmp, texto);
  renameSync(tmp, ruta);
}
export function leerJson(ruta) { try { return JSON.parse(readFileSync(ruta, 'utf8')); } catch { return null; } }

/**
 * Copia js/motor (o LAB_MOTOR) a <salidas>/.motor/<codigo>/ y devuelve { dir, codigo }. El código es la huella de todos sus .js: el lote entero
 * corre con esa copia, así que editar el motor a mitad no mezcla nada, y al reanudar con otro código se repite todo.
 */
export function congelarMotor(salidas = SALIDAS) {
  const origen = process.env.LAB_MOTOR || join(RAIZ, 'js', 'motor');
  const ficheros = readdirSync(origen, { recursive: true }).map(String).filter((f) => f.endsWith('.js')).sort()
    .map((f) => [f, readFileSync(join(origen, f))]);
  const h = createHash('sha256');
  for (const [f, c] of ficheros) h.update(`${f}\0${c.length}\0`).update(c);
  const codigo = h.digest('hex').slice(0, 16), dir = join(salidas, '.motor', codigo);
  if (!existsSync(dir)) {
    const tmp = `${dir}.${process.pid}.tmp`;
    for (const [f, c] of ficheros) { mkdirSync(dirname(join(tmp, f)), { recursive: true }); writeFileSync(join(tmp, f), c); }
    writeFileSync(join(tmp, 'package.json'), '{"type":"module"}\n');
    try { renameSync(tmp, dir); } catch (e) { if (!existsSync(dir)) throw e; rmSync(tmp, { recursive: true, force: true }); }   // otro lote la ha hecho a la vez
  }
  return { dir, codigo };
}
export const importarDe = (dir, fichero) => import(pathToFileURL(join(dir, fichero)).href);

/** Opciones de la línea de órdenes: --clave valor (o --clave sola = true). */
export function argumentos(lista, validas) {
  const o = {};
  for (let i = 0; i < lista.length; i++) {
    const a = lista[i];
    if (!a.startsWith('--')) throw new Error(`no entiendo «${a}»`);
    const clave = a.slice(2);
    if (!validas.includes(clave)) throw new Error(`no existe la opción --${clave}. Valen: ${validas.map((v) => `--${v}`).join(' ')}`);
    o[clave] = i + 1 < lista.length && !lista[i + 1].startsWith('--') ? lista[++i] : true;
  }
  return o;
}
/** «1-20», «1,2,7», «1-4,9», un número n (= 1..n) o una lista. */
export function semillas(v) {
  if (Array.isArray(v)) return v.map(Number);
  if (typeof v === 'number') return Array.from({ length: v }, (_, i) => i + 1);
  const l = [];
  for (const t of String(v).split(',')) {
    const [a, b = a] = t.split('-').map(Number);
    if (!Number.isInteger(a) || !Number.isInteger(b) || b < a) throw new Error(`semillas mal escritas: «${v}»`);
    for (let s = a; s <= b; s++) l.push(s);
  }
  return l;
}

/** «--experimento 03», el nombre de la carpeta o la ruta a su experimento.json. */
export function buscarExperimento(x, carpeta = join(RAIZ, 'experimentos')) {
  if (typeof x !== 'string') throw new Error('falta --experimento');
  if (existsSync(x) && statSync(x).isFile()) return resolve(x);
  if (existsSync(join(x, 'experimento.json'))) return resolve(x, 'experimento.json');
  const l = existsSync(carpeta) ? readdirSync(carpeta).filter((d) => d === x || d.startsWith(`${x}-`)) : [];
  if (l.length !== 1) throw new Error(`experimento «${x}»: ${l.length ? `hay varios (${l.join(', ')})` : 'no existe'}`);
  return join(carpeta, l[0], 'experimento.json');
}
export function cargarExperimento(ruta, op = {}) {
  const def = JSON.parse(readFileSync(ruta, 'utf8'));
  if (!Array.isArray(def.brazos) || !def.brazos.length) throw new Error(`${ruta}: faltan los brazos`);
  const ids = def.brazos.map((b) => b.id);
  if (new Set(ids).size !== ids.length || ids.some((i) => !/^[\w.-]+$/.test(i) || i.startsWith('_'))) throw new Error(`${ruta}: ids de brazo repetidos o con caracteres raros`);
  def.carpeta = basename(dirname(ruta));
  if (op.semillas !== undefined) def.semillas = op.semillas;
  if (op.anios !== undefined) def.anios = Number(op.anios);
  if (op.calentamiento !== undefined) def.calentamiento = Number(op.calentamiento);
  def.semillas = semillas(def.semillas ?? 8);
  if (!(def.anios > 0)) throw new Error(`${ruta}: faltan los años`);
  return def;
}

/**
 * Los trabajos de un brazo, uno por semilla. La huella lleva todo lo que cambia el resultado: el código del motor, los parámetros ya completos
 * (así un valor por defecto nuevo también cuenta), semilla, años, rodaje, intervenciones y b0. `definicion` es lo mismo sin el código.
 */
export function trabajos(def, brazo, motor, lib, op = {}) {
  const cambios = { ...def.base, ...brazo.cambios };
  const poblacion = brazo.poblacion || def.poblacion;
  if (poblacion) cambios['mundo.composicion'] = poblacion;
  const { p, avisos } = lib.resolverParametros(cambios);
  if (avisos.length) throw new Error(`brazo ${brazo.id}: ${avisos.join('; ')}`);
  const calentamiento = def.calentamiento ?? p['evolucion.rodaje'] ?? 5;
  const intervenciones = (def.intervenciones || []).concat(brazo.intervenciones || []).map((v) => {
    const dia = v.dia ?? Math.round(v.anio * DIAS_ANIO), c = {};
    if (!(dia >= 0)) throw new Error(`brazo ${brazo.id}: intervención sin año ni día`);
    for (const [clave, valor] of Object.entries(v.cambios)) c[clave] = lib.validar(clave, valor);
    return { dia, cambios: c };
  });
  const resumen = { estrategias: op.estrategias !== false, b0: op.b0 ?? null };
  return def.semillas.map((semilla) => {
    const definicion = corta(canonico({ p, semilla, anios: def.anios, calentamiento, intervenciones, resumen }));
    return { experimento: def.id, brazo: brazo.id, semilla, anios: def.anios, calentamiento, cambios, intervenciones, ...resumen,
      codigo: motor.codigo, modelo: lib.VERSION_MODELO, definicion, huella: corta(`${motor.codigo}:${definicion}`), archivo: `${op.prefijo || ''}${brazo.id}-s${semilla}.json` };
  });
}
export async function libreria(motor) {
  const [a, b] = await Promise.all([importarDe(motor.dir, 'parametros.js'), importarDe(motor.dir, 'contratos.js')]);
  return { resolverParametros: a.resolverParametros, validar: a.validar, PARAMETROS: a.PARAMETROS, VERSION_MODELO: b.VERSION_MODELO };
}

/** Simulaciones de laboratorio en marcha en todo el ordenador que no son de `mios` (pids). */
export function otrasSimulaciones(mios = new Set()) {
  try {
    return execFileSync('pgrep', ['-f', 'laboratorio/(obrero|velocidad)\\.mjs'], { encoding: 'utf8' }).split('\n')
      .map(Number).filter((n) => n && n !== process.pid && !mios.has(n)).length;
  } catch { return 0; }       // pgrep sale con 1 si no hay ninguno
}
