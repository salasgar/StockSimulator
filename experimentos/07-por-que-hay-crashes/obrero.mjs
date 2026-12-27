// Una simulación de los experimentos 07 y 08. Hace lo mismo que laboratorio/obrero.mjs (misma huella, mismo resumen) y guarda además, en `extra`,
// lo que el resumen no trae: la descomposición de cada crash (qué parte viene de fuera) y unas series semanales para medir burbujas con cualquier referencia.
import os from 'node:os';
import { join } from 'node:path';
import { DIAS_ANIO, escribirAtomico, importarDe } from '../../laboratorio/comun.mjs';

process.on('disconnect', () => process.exit(1));
try { os.setPriority(10); } catch { /* sin permiso: se sigue igual */ }

process.once('message', async ({ trabajo: t, motorDir, destino }) => {
  try {
    const inicio = Date.now();
    const [motor, registro, entrada, resumen, crashes, explicar, burbujas] = await Promise.all(['motor.js', 'registro/registro.js', 'registro/entrada.js', 'analisis/resumen.js',
      'analisis/crashes.js', 'analisis/explicar.js', 'analisis/burbujas.js'].map((f) => importarDe(motorDir, f)));
    const m = motor.crearMundo(t.cambios, t.semilla), reg = registro.crearRegistro(m, { modo: 'resumen' });
    if (m.avisos.length) throw new Error(m.avisos.join('; '));
    const dias = Math.round((t.calentamiento + t.anios) * DIAS_ANIO), cuotaFomo = new Float64Array(dias).fill(NaN), entus = new Float64Array(dias).fill(NaN);
    const cuadrar = () => { const c = motor.cuadre(m); if (!c.ok) throw new Error(`no cuadra el día ${m.dia}: ${c.errores.join('; ')}`); };
    const fomo = m.plantel.indexOf('fomo');
    for (let d = 0; d < dias; d++) {
      motor.avanzarDia(m, reg);
      if (d % 5 === 0) {
        let w = 0, f = 0, e = 0, n = 0;
        for (let i = 0; i < m.N; i++) if (m.vivo[i]) { w += m.patr[i]; if (m.estr[i] === fomo) f += m.patr[i]; e += m.entus[i]; n++; }
        cuotaFomo[d] = f / w; entus[d] = e / n;
      }
      if (d % 21 === 20) await new Promise(setImmediate);        // para enterarse de que el padre ha muerto
      if (d % DIAS_ANIO === DIAS_ANIO - 1) cuadrar();
    }
    cuadrar();
    const desde = Math.round(t.calentamiento * DIAS_ANIO), e = entrada.entradaAnalisis(reg, { desde, empresas: true });
    const r = resumen.resumenSimulacion(e, { estrategias: t.estrategias, b0: t.b0 });
    const { carestia, T } = burbujas.seriesValor(e), R = (x, c = 4) => (Number.isFinite(x) ? Number(x.toFixed(c)) : null);
    const lista = crashes.detectarCrashes(e.global).map((c) => {
      const d = explicar.descomponer(e, c.pico, c.suelo);
      return { pico: c.pico + desde, suelo: c.suelo + desde, apertura: c.apertura + desde, caida: R(c.caida), total: R(d.total), beneficios: R(d.beneficios), tipos: R(d.tipos), prima: R(d.prima), dentro: R(d.animo - d.prima) };
    });
    const semanal = { global: [], carestia: [], T: [], prima: [], tipo: [], credito: [], fomo: [], entusiasmo: [] };
    for (let d = 0; d < e.global.length; d += 5) {
      semanal.global.push(R(e.global[d], 1)); semanal.carestia.push(R(carestia[d])); semanal.T.push(R(T[d])); semanal.prima.push(R(e.valorPrima[d])); semanal.tipo.push(R(e.tipo[d]));
      semanal.credito.push(R(e.creditoMargen[d] / e.capitalizacion[d])); semanal.fomo.push(R(cuotaFomo[d + desde])); semanal.entusiasmo.push(R(entus[d + desde]));
    }
    const segundos = (Date.now() - inicio) / 1000;
    escribirAtomico(join(destino, t.archivo), JSON.stringify({ huella: t.huella, definicion: t.definicion, codigo: t.codigo, modelo: t.modelo, experimento: t.experimento, brazo: t.brazo, semilla: t.semilla,
      anios: t.anios, calentamiento: t.calentamiento, b0: t.b0, segundos, resumen: r, extra: { crashes: lista, semanal } }));
    process.send({ ok: true, segundos }, () => process.exit(0));
  } catch (x) {
    process.send({ ok: false, error: x.stack || String(x) }, () => process.exit(1));
  }
});
