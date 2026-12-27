// Lanza las simulaciones de un experimento, saltándose las que ya están hechas con la misma huella.
//   node laboratorio/lote.mjs --experimento 03 [--semillas 1-20] [--anios 40] [--calentamiento 5] [--procesos 2] [--brazos a,b]
//                             [--salidas carpeta] [--max-sims n] [--sin-agregar]
import { fork, spawn } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LABORATORIO, SALIDAS, argumentos, buscarExperimento, cargarExperimento, congelarMotor, leerJson, libreria, otrasSimulaciones, trabajos } from './comun.mjs';
import { agregar, referencia } from './agregar.mjs';

export const PROCESOS_POR_DEFECTO = 2;
/** Tope de simulaciones a la vez EN TODO EL MAC (reparto/proyecto.md): no se puede subir desde fuera. */
export const TOPE_PROCESOS = 5;
const CARGA_MAXIMA = 12;
const vivos = new Set();

/** Un cerrojo por carpeta de salidas: dos lotes iguales a la vez no. Devuelve cómo soltarlo. */
export function cerrojo(dir) {
  mkdirSync(dir, { recursive: true });
  const ruta = join(dir, 'cerrojo');
  for (let intento = 0; intento < 2; intento++) {
    try { writeFileSync(ruta, String(process.pid), { flag: 'wx' }); return () => rmSync(ruta, { force: true }); }
    catch (e) {
      if (e.code !== 'EEXIST') throw e;
      const pid = Number(readFileSync(ruta, 'utf8'));
      let vivo = false;
      try { vivo = pid > 0 && (process.kill(pid, 0), true); } catch (x) { vivo = x.code === 'EPERM'; }
      if (vivo) throw new Error(`ya hay un lote con estas salidas en marcha (pid ${pid}); cerrojo: ${ruta}`);
      rmSync(ruta, { force: true });       // de un lote cortado
    }
  }
  throw new Error(`no se puede coger el cerrojo ${ruta}`);
}

function uno(trabajo, motorDir, destino) {
  return new Promise((resolver) => {
    const h = fork(join(LABORATORIO, 'obrero.mjs'), [], { execArgv: [], stdio: ['ignore', 'inherit', 'inherit', 'ipc'] });
    vivos.add(h.pid);
    let r = null;
    h.on('message', (x) => { r = x; });
    h.on('exit', (codigo, senal) => { vivos.delete(h.pid); resolver(r || { ok: false, error: `el obrero ha muerto (${senal || codigo})` }); });
    h.send({ trabajo, motorDir, destino });
  });
}

/**
 * Hace los trabajos que falten. → { hechos, saltados, fallos, pendientes }. op: { procesos, maxSims, decir }.
 * Hecho = su fichero existe y lleva la misma huella.
 */
export async function ejecutar(lista, motor, destino, op = {}) {
  const decir = op.decir || console.log;
  const procesos = Math.max(1, Math.min(TOPE_PROCESOS, Math.round(Number(op.procesos ?? PROCESOS_POR_DEFECTO)) || 1));
  const cola = lista.filter((t) => leerJson(join(destino, t.archivo))?.huella !== t.huella);
  const r = { hechos: 0, saltados: lista.length - cola.length, fallos: [], pendientes: 0 };
  let quedan = op.maxSims === undefined ? Infinity : Number(op.maxSims), seguidos = 0, activos = 0, avisado = false, k = 0;
  const inicio = Date.now(), enCurso = new Set();
  decir(`${lista.length} simulaciones: ${r.saltados} ya hechas, ${cola.length} por hacer; hasta ${procesos} a la vez; motor ${motor.codigo}`);
  while ((k < cola.length && quedan > 0 && seguidos < 3) || activos) {
    while (k < cola.length && quedan > 0 && seguidos < 3 && activos < procesos) {
      if (activos && os.loadavg()[0] > CARGA_MAXIMA) break;               // cargado: no se añaden, pero uno siempre corre
      if (activos + otrasSimulaciones(vivos) >= TOPE_PROCESOS) {
        if (!activos && !avisado) { decir(`esperando: ya hay ${TOPE_PROCESOS} simulaciones en el Mac`); avisado = true; }
        break;
      }
      const t = cola[k++];
      quedan--; activos++;
      const p = uno(t, motor.dir, destino).then((x) => {
        activos--; enCurso.delete(p);
        if (x.ok) {
          r.hechos++; seguidos = 0;
          const falta = (Date.now() - inicio) / r.hechos * (cola.length - r.hechos) / 1000;
          decir(`[${r.saltados + r.hechos}/${lista.length}] ${t.archivo} ${x.segundos.toFixed(1)} s · quedan ~${Math.ceil(falta / 60)} min`);
        } else { seguidos++; r.fallos.push({ archivo: t.archivo, error: x.error }); decir(`FALLO ${t.archivo}: ${x.error}`); }
      });
      enCurso.add(p);
    }
    if (activos || (k < cola.length && quedan > 0 && seguidos < 3)) {
      let reloj;
      await Promise.race([...enCurso, new Promise((s) => { reloj = setTimeout(s, 3000); })]);
      clearTimeout(reloj);
    }
  }
  r.pendientes = cola.length - r.hechos - r.fallos.length;
  return r;
}

/** Que el Mac no se duerma y que un Ctrl-C no deje obreros ni cerrojo. */
export function vigilarProceso(soltar) {
  if (process.platform === 'darwin') spawn('caffeinate', ['-i', '-w', String(process.pid)], { stdio: 'ignore', detached: true }).on('error', () => {}).unref();
  for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(s, () => {
    for (const pid of vivos) { try { process.kill(pid); } catch { /* ya no está */ } }
    soltar();
    process.exit(130);
  });
}

async function principal() {
  const op = argumentos(process.argv.slice(2), ['experimento', 'semillas', 'anios', 'calentamiento', 'procesos', 'brazos', 'salidas', 'max-sims', 'sin-agregar']);
  const ruta = buscarExperimento(op.experimento), def = cargarExperimento(ruta, op);
  const salidas = op.salidas || SALIDAS, destino = join(salidas, def.carpeta);
  const soltar = cerrojo(destino);
  vigilarProceso(soltar);
  try {
    const motor = congelarMotor(salidas), lib = await libreria(motor);
    const elegidos = op.brazos ? String(op.brazos).split(',') : def.brazos.map((b) => b.id);
    for (const id of elegidos) if (!def.brazos.some((b) => b.id === id)) throw new Error(`no existe el brazo «${id}»`);
    const opciones = { procesos: op.procesos, maxSims: op['max-sims'] };
    let b0 = typeof def.b0 === 'number' ? def.b0 : null;
    // Primero se comprueban todos los brazos: un parámetro mal escrito se ve ya, no a las dos horas.
    for (const b of def.brazos) trabajos(def, b, motor, lib);
    // b0 común: antes, el brazo de referencia con su propia mediana (ficheros _ref-…).
    if (typeof def.b0 === 'string') {
      const ref = referencia(def), lista = trabajos(def, ref, motor, lib, { prefijo: '_ref-' });
      const x = await ejecutar(lista, motor, destino, opciones);
      if (x.fallos.length || x.pendientes) return fin(x);
      b0 = b0De(lista, destino);
      if (opciones.maxSims !== undefined) opciones.maxSims = Math.max(0, opciones.maxSims - x.hechos);
      console.log(`b0 de «${ref.id}»: ${b0}`);
    }
    const lista = def.brazos.filter((b) => elegidos.includes(b.id)).flatMap((b) => trabajos(def, b, motor, lib, { b0 }));
    // por semillas: un lote a medias tiene las parejas completas
    lista.sort((a, b) => def.semillas.indexOf(a.semilla) - def.semillas.indexOf(b.semilla));
    const r = await ejecutar(lista, motor, destino, opciones);
    if (!r.fallos.length && !r.pendientes && !op['sin-agregar'] && elegidos.length === def.brazos.length) {
      const s = await agregar(def, { motor, destino, salida: join(dirname(ruta), 'resultados.json') });
      console.log(`resultados.json: ${s.bytes} bytes${s.bytes > 100000 ? ' (PASA de 100 KB: menos brazos por experimento)' : ''}${s.desconocidas.length ? `; medidas que no existen: ${s.desconocidas.join(', ')}` : ''}`);
    }
    return fin(r);
  } finally { soltar(); }
}
/** La mediana de los b0 de las simulaciones de referencia. */
export function b0De(lista, destino) {
  const v = lista.map((t) => leerJson(join(destino, t.archivo))?.resumen.burbujas?.b0).filter(Number.isFinite).sort((a, b) => a - b);
  if (!v.length) throw new Error('el brazo de referencia no da b0');
  return (v[(v.length - 1) >> 1] + v[v.length >> 1]) / 2;
}
function fin(r) {
  console.log(`hechas ${r.hechos}, saltadas ${r.saltados}, fallos ${r.fallos.length}, pendientes ${r.pendientes}`);
  process.exitCode = r.fallos.length ? 1 : 0;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) principal().catch((e) => { console.error(e.message); process.exitCode = 1; });
