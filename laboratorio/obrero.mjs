// Una simulación: la pide lote.mjs por el canal IPC, se escribe su JSON y el proceso se acaba. Si el padre muere, muere con él.
import os from 'node:os';
import { join } from 'node:path';
import { DIAS_ANIO, escribirAtomico, importarDe } from './comun.mjs';

process.on('disconnect', () => process.exit(1));
try { os.setPriority(10); } catch { /* sin permiso: se sigue igual */ }

process.once('message', async ({ trabajo: t, motorDir, destino }) => {
  try {
    const inicio = Date.now();
    const [motor, registro, entrada, resumen] = await Promise.all(['motor.js', 'registro/registro.js', 'registro/entrada.js', 'analisis/resumen.js'].map((f) => importarDe(motorDir, f)));
    const m = motor.crearMundo(t.cambios, t.semilla), reg = registro.crearRegistro(m, { modo: 'resumen' });
    const dias = Math.round((t.calentamiento + t.anios) * DIAS_ANIO);
    const cuadrar = () => { const c = motor.cuadre(m); if (!c.ok) throw new Error(`no cuadra el día ${m.dia}: ${c.errores.join('; ')}`); };
    for (let d = 0; d < dias; d++) {
      for (const v of t.intervenciones) if (v.dia === m.dia) motor.aplicarParametros(m, v.cambios);
      motor.avanzarDia(m, reg);
      if (d % 21 === 20) await new Promise(setImmediate);        // para enterarse de que el padre ha muerto
      if (d % DIAS_ANIO === DIAS_ANIO - 1) cuadrar();
    }
    cuadrar();
    const e = entrada.entradaAnalisis(reg, { desde: Math.round(t.calentamiento * DIAS_ANIO), empresas: true });
    const r = resumen.resumenSimulacion(e, { estrategias: t.estrategias, b0: t.b0 });
    const segundos = (Date.now() - inicio) / 1000;
    escribirAtomico(join(destino, t.archivo), JSON.stringify({ huella: t.huella, definicion: t.definicion, codigo: t.codigo, modelo: t.modelo,
      experimento: t.experimento, brazo: t.brazo, semilla: t.semilla, anios: t.anios, calentamiento: t.calentamiento, b0: t.b0, segundos, resumen: r }));
    process.send({ ok: true, segundos }, () => process.exit(0));
  } catch (e) {
    process.send({ ok: false, error: e.stack || String(e) }, () => process.exit(1));
  }
});
