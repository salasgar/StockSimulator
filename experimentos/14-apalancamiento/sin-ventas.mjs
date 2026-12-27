// Los brazos «sin ventas forzosas»: el mismo motor y el mismo crédito, pero el banco no obliga a vender nunca. Hacen falta dos cosas: la garantía mínima a 0 (es un ajuste) y que
// el banco no recorte el crédito ya dado cuando se pasa del tope (no lo es: aquí se quita en una copia del motor). Quien deba más de lo que tiene se arruina igual.
//   node experimentos/14-apalancamiento/sin-ventas.mjs [--procesos 2] [--salidas carpeta]
import { cpSync, existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { RAIZ, SALIDAS } from '../../laboratorio/comun.mjs';

const AQUI = dirname(fileURLToPath(import.meta.url)), DE = 'const recorte = !congelado && debido > HOLGURA * b.topeCredito ? 1 - b.topeCredito / debido : 0;', A = 'const recorte = 0;';
export function copiaSinVentas(salidas = SALIDAS) {
  const destino = resolve(salidas, '.sin-ventas'), origen = process.env.LAB_MOTOR || join(RAIZ, 'js', 'motor'), texto = readFileSync(join(origen, 'banca', 'riesgos.js'), 'utf8');
  if (texto.split(DE).length !== 2) throw new Error('riesgos.js ha cambiado: no encuentro el recorte del crédito');
  if (existsSync(destino)) rmSync(destino, { recursive: true });
  cpSync(origen, destino, { recursive: true });
  writeFileSync(join(destino, 'banca', 'riesgos.js'), texto.replace(DE, A));
  return destino;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const k = process.argv.indexOf('--salidas'), LAB_MOTOR = copiaSinVentas(k > 0 ? process.argv[k + 1] : SALIDAS);
  process.exitCode = spawnSync(process.execPath, [join(AQUI, 'lote.mjs'), '--experimento', join(AQUI, 'sin-ventas', 'experimento.json'), ...process.argv.slice(2)], { stdio: 'inherit', env: { ...process.env, LAB_MOTOR } }).status;
}
