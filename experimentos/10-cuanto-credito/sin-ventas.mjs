// Los brazos «sin ventas forzosas» del experimento 10: la misma copia del motor que en el 14 (el banco no recorta el crédito ya dado) y la garantía mínima a 0.
//   node experimentos/10-cuanto-credito/sin-ventas.mjs [--procesos 2] [--salidas carpeta]
import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SALIDAS } from '../../laboratorio/comun.mjs';
import { copiaSinVentas } from '../14-apalancamiento/sin-ventas.mjs';

const AQUI = dirname(fileURLToPath(import.meta.url)), k = process.argv.indexOf('--salidas'), LAB_MOTOR = copiaSinVentas(k > 0 ? process.argv[k + 1] : SALIDAS);
process.exitCode = spawnSync(process.execPath, [join(AQUI, '..', '14-apalancamiento', 'lote.mjs'), '--experimento', join(AQUI, '10-sin-ventas', 'experimento.json'), ...process.argv.slice(2)], { stdio: 'inherit', env: { ...process.env, LAB_MOTOR } }).status;
