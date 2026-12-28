// El lote de los experimentos 06, 09 y 12 (calcado del de 07): como laboratorio/lote.mjs, pero con el obrero de esta carpeta. Reanudable: se repite la misma orden.
//   node experimentos/09-se-extingue-el-fomo/lote.mjs --experimento 09 [--semillas 2901-2906] [--anios 30] [--procesos 3] [--brazos texto] [--salidas carpeta]
// --brazos: solo los brazos cuyo id contiene ese texto (o lista exacta, con comas). --experimento admite también la ruta a otro fichero de brazos. Cuántos a la vez se puede cambiar sobre la marcha escribiendo un número en laboratorio/salidas/<carpeta>/procesos.
import { fork } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SALIDAS, argumentos, buscarExperimento, cargarExperimento, congelarMotor, leerJson, libreria, otrasSimulaciones } from '../../laboratorio/comun.mjs';
import { cerrojo, vigilarProceso } from '../../laboratorio/lote.mjs';
import { semillas, trabajos } from '../../laboratorio/comun.mjs';
const trabajosDe = (def, b, motor, lib) => trabajos({ ...def, semillas: b.semillas ? def.semillas.filter((s) => semillas(b.semillas).includes(s)) : def.semillas }, b, motor, lib);

const OBRERO = join(dirname(fileURLToPath(import.meta.url)), 'obrero.mjs'), TOPE = 5;      // tope de simulaciones en todo el ordenador
const hijos = new Map();
/** El segundo argumento no se usa: es para que los demás lotes cuenten este proceso (laboratorio/comun.mjs, otrasSimulaciones). */
function uno(trabajo, motorDir, destino) {
  return new Promise((resolver) => {
    const h = fork(OBRERO, ['laboratorio/obrero.mjs'], { execArgv: [], stdio: ['ignore', 'inherit', 'inherit', 'ipc'] });
    let r = null;
    hijos.set(h.pid, h);
    h.on('message', (x) => { r = x; });
    h.on('exit', (codigo, senal) => { hijos.delete(h.pid); resolver(r || { ok: false, error: `el obrero ha muerto (${senal || codigo})` }); });
    h.send({ trabajo, motorDir, destino });
  });
}

async function principal() {
  const op = argumentos(process.argv.slice(2), ['experimento', 'semillas', 'anios', 'procesos', 'brazos', 'salidas']);
  const ruta = buscarExperimento(op.experimento), def = cargarExperimento(ruta, op), salidas = op.salidas || SALIDAS, destino = join(salidas, def.carpeta);
  const soltar = cerrojo(destino);
  vigilarProceso(() => { for (const h of hijos.values()) h.kill(); soltar(); });
  try {
    const motor = congelarMotor(salidas), lib = await libreria(motor);
    const todos = def.brazos.map((b) => trabajosDe(def, b, motor, lib));          // comprueba todos los parámetros antes de empezar
    const lista = todos.flat().filter((t) => !op.brazos || (op.brazos.includes(',') ? op.brazos.split(',').includes(t.brazo) : t.brazo.includes(op.brazos)));
    lista.sort((a, b) => def.semillas.indexOf(a.semilla) - def.semillas.indexOf(b.semilla));       // por semillas: cortado, quedan parejas completas
    const cola = lista.filter((t) => { const x = leerJson(join(destino, t.archivo)); return !(x && x.huella === t.huella && x.extra); });
    console.log(`${lista.length} simulaciones, ${cola.length} por hacer; motor ${motor.codigo}`);
    const inicio = Date.now(), f = join(destino, 'procesos'), activos = new Set();
    let hechos = 0, fallos = 0, k = 0;
    while (k < cola.length || activos.size) {
      const cuantos = existsSync(f) ? Number(readFileSync(f, 'utf8')) || 1 : Number(op.procesos ?? 3);
      while (k < cola.length && fallos < 3 && activos.size < Math.min(TOPE, cuantos) && hijos.size + otrasSimulaciones(new Set(hijos.keys())) < TOPE) {
        const t = cola[k++];
        const p = uno(t, motor.dir, destino).then((x) => {
          activos.delete(p);
          if (!x.ok) { fallos++; console.log(`FALLO ${t.archivo}: ${x.error}`); return; }
          hechos++;
          console.log(`[${hechos}/${cola.length}] ${t.archivo} ${x.segundos.toFixed(1)} s · quedan ~${Math.ceil((Date.now() - inicio) / hechos * (cola.length - hechos) / 60000)} min`);
        });
        activos.add(p);
      }
      if (fallos >= 3 && !activos.size) break;
      let reloj;
      await Promise.race([...activos, new Promise((s) => { reloj = setTimeout(s, 3000); })]);
      clearTimeout(reloj);
    }
    console.log(`hechas ${hechos}, fallos ${fallos}, pendientes ${cola.length - hechos - fallos}`);
    process.exitCode = fallos ? 1 : 0;
  } finally { soltar(); }
}
principal().catch((e) => { console.error(e.message); process.exitCode = 1; });
