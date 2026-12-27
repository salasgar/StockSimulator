// Cuánto tarda una simulación: ms por año simulado, y lo que costaría un punto de 8 semillas × 40 años (más el rodaje).
//   node laboratorio/velocidad.mjs [--anios 5] [--semilla 1] [--base '{"mundo.inversores":1000}']
import os from 'node:os';
import { argumentos, congelarMotor, importarDe, otrasSimulaciones } from './comun.mjs';

const op = argumentos(process.argv.slice(2), ['anios', 'semilla', 'base', 'salidas']);
if (otrasSimulaciones() >= 3) { console.error('ya hay 3 simulaciones en el ordenador'); process.exit(1); }
try { os.setPriority(10); } catch { /* sin permiso */ }
const motor = congelarMotor(op.salidas), anios = Number(op.anios || 5), semilla = Number(op.semilla || 1);
const [M, R, E, S] = await Promise.all(['motor.js', 'registro/registro.js', 'registro/entrada.js', 'analisis/resumen.js'].map((f) => importarDe(motor.dir, f)));
const m = M.crearMundo(op.base ? JSON.parse(op.base) : {}, semilla), reg = R.crearRegistro(m, { modo: 'resumen' });
const carga = os.loadavg()[0];
let t = performance.now();
for (let d = 0; d < anios * 252; d++) M.avanzarDia(m, reg);
const porAnio = (performance.now() - t) / anios;
t = performance.now();
S.resumenSimulacion(E.entradaAnalisis(reg, { empresas: true }));
const analisis = (performance.now() - t) / 1000;
const una = porAnio * 45 / 1000 + analisis * 45 / anios, punto = 8 * una;
console.log(`${m.p['mundo.inversores']} inversores × ${m.p['mundo.empresas']} empresas, semilla ${semilla}, ${anios} años, carga ${carga.toFixed(1)}, motor ${motor.codigo}`);
console.log(`${porAnio.toFixed(0)} ms por año (motor y registro); análisis de ${anios} años: ${analisis.toFixed(2)} s; cuadre ${M.cuadre(m).ok ? 'bien' : 'MAL'}`);
console.log(`estimado, un punto de 8 semillas × (40 + 5) años: ${punto.toFixed(0)} s de CPU; ${(punto / 60).toFixed(1)} min con 1 proceso, ${(punto / 120).toFixed(1)} con 2, ${(punto / 180).toFixed(1)} con 3`);
