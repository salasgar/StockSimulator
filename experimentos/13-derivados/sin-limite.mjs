// Los brazos M y M3: el mismo motor, pero la mesa se cubre a cualquier precio. De fábrica pone un límite entre un 0,4 y un 3 % peor que la cotización, y en un hundimiento
// esas órdenes no se hacen: sin esta comparación, «los derivados no empujan en los peores días» sería verdad por construcción. No cambia el motor de la app: trabaja con una copia.
//   node experimentos/13-derivados/sin-limite.mjs [--procesos 2] [--salidas carpeta]
import { cpSync, existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { RAIZ, SALIDAS } from '../../laboratorio/comun.mjs';

const AQUI = dirname(fileURLToPath(import.meta.url)), DE = 'const BANDA = 0.1, ORDEN_MIN = 0.004, ORDEN_MAS = 0.026,', A = 'const BANDA = 0.1, ORDEN_MIN = 0.3, ORDEN_MAS = 0,';
/** Copia js/motor con el límite de las órdenes de la mesa a un 30 % de la cotización: a efectos prácticos, sin límite. Devuelve su carpeta. */
export function copiaSinLimite(salidas = SALIDAS) {
  const destino = resolve(salidas, '.sin-limite'), f = join(destino, 'derivados', 'mesa.js'), origen = process.env.LAB_MOTOR || join(RAIZ, 'js', 'motor'), texto = readFileSync(join(origen, 'derivados', 'mesa.js'), 'utf8');
  if (texto.split(DE).length !== 2) throw new Error('mesa.js ha cambiado: no encuentro los límites de las órdenes');
  if (existsSync(destino)) rmSync(destino, { recursive: true });
  cpSync(origen, destino, { recursive: true });
  writeFileSync(f, texto.replace(DE, A));
  return destino;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const k = process.argv.indexOf('--salidas'), LAB_MOTOR = copiaSinLimite(k > 0 ? process.argv[k + 1] : SALIDAS);
  process.exitCode = spawnSync(process.execPath, [join(AQUI, 'lote.mjs'), '--experimento', join(AQUI, 'mercado', 'experimento.json'), ...process.argv.slice(2)], { stdio: 'inherit', env: { ...process.env, LAB_MOTOR } }).status;
}
