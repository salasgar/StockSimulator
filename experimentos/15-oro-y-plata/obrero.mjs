// Una simulación del experimento 15. Lo mismo que laboratorio/obrero.mjs (misma huella, mismo resumen) y además, en `extra`, lo que el resumen no trae: los
// hechos de los metales (con el precio y con el precio de fuera), qué hicieron el oro y la plata en cada crash, las burbujas de metal, la regresión de Baur y
// Lucey, y series mensuales para las carteras de papel (pregunta 2) y la carestía de la bolsa (pregunta 3, con un b0 común que pone analizar.mjs).
import os from 'node:os';
import { join } from 'node:path';
import { DIAS_ANIO, escribirAtomico, importarDe } from '../../laboratorio/comun.mjs';

process.on('disconnect', () => process.exit(1));
try { os.setPriority(10); } catch { /* sin permiso: se sigue igual */ }
const R = (x, c = 5) => (Number.isFinite(x) ? Number(x.toPrecision(c)) : null), MES = 21;
const media = (v) => { let s = 0, n = 0; for (const x of v) if (x === x) { s += x; n++; } return n ? s / n : NaN; };
const cuantil = (v, q) => { const o = Array.from(v).filter((x) => x === x).sort((a, b) => a - b); return o.length ? o[Math.min(o.length - 1, Math.floor(q * o.length))] : NaN; };
const mensual = (v, n) => { const r = []; for (let k = 0; k < n; k += MES) r.push(R(v[k], 7)); r.push(R(v[n - 1], 7)); return r; };

/** Mínimos cuadrados con término independiente: y = X·b. X, filas de regresores. → b (el primero, la constante). */
function mco(X, y) {
  const p = X[0].length + 1, A = Array.from({ length: p }, () => new Float64Array(p + 1));
  for (let i = 0; i < y.length; i++) {
    const x = [1, ...X[i]];
    for (let a = 0; a < p; a++) { for (let b = 0; b < p; b++) A[a][b] += x[a] * x[b]; A[a][p] += x[a] * y[i]; }
  }
  for (let c = 0; c < p; c++) {          // Gauss con pivote
    let piv = c; for (let f = c + 1; f < p; f++) if (Math.abs(A[f][c]) > Math.abs(A[piv][c])) piv = f;
    [A[c], A[piv]] = [A[piv], A[c]];
    if (!(Math.abs(A[c][c]) > 1e-300)) return Array(p).fill(NaN);
    for (let f = 0; f < p; f++) if (f !== c) { const k = A[f][c] / A[c][c]; for (let b = c; b <= p; b++) A[f][b] -= k * A[c][b]; }
  }
  return A.map((fila, c) => fila[p] / fila[c]);
}

process.once('message', async ({ trabajo: t, motorDir, destino }) => {
  try {
    const inicio = Date.now();
    const [motor, registro, entrada, resumen, crashes, metales, burbujas] = await Promise.all(['motor.js', 'registro/registro.js', 'registro/entrada.js', 'analisis/resumen.js',
      'analisis/crashes.js', 'analisis/metales.js', 'analisis/burbujas.js'].map((f) => importarDe(motorDir, f)));
    const m = motor.crearMundo(t.cambios, t.semilla), reg = registro.crearRegistro(m, { modo: 'resumen' });
    if (m.avisos.length) throw new Error(m.avisos.join('; '));
    const dias = Math.round((t.calentamiento + t.anios) * DIAS_ANIO), desde = Math.round(t.calentamiento * DIAS_ANIO);
    const cuadrar = () => { const c = motor.cuadre(m); if (!c.ok) throw new Error(`no cuadra el día ${m.dia}: ${c.errores.join('; ')}`); };
    const fondo = new Float64Array(dias - desde);         // valor liquidativo del fondo índice, a diario: lo que compraría una cartera de papel
    for (let dia = 0; dia < dias; dia++) {
      motor.avanzarDia(m, reg);
      if (dia >= desde) fondo[dia - desde] = m.precio[m.M] / 100;
      if (dia % 21 === 20) await new Promise(setImmediate);        // para enterarse de que el padre ha muerto
      if (dia % DIAS_ANIO === DIAS_ANIO - 1) cuadrar();
    }
    cuadrar();
    const e = entrada.entradaAnalisis(reg, { desde, empresas: true }), r = resumen.resumenSimulacion(e, { estrategias: t.estrategias, b0: t.b0 }), n = e.global.length;
    const lista = crashes.detectarCrashes(e.global);
    const extra = { crashes: lista.map((c) => ({ pico: c.pico + desde, suelo: c.suelo + desde, caida: R(c.caida) })), carestia: mensual(burbujas.seriesValor(e).carestia, n),
      mensual: { fondo: mensual(fondo, n), precios: mensual(e.precios, n), deposito: mensual(e.tipoDeposito, n) } };
    const x = e.metales;
    if (x) {
      const h = metales.hechosMetales(e), sinAqui = { ...e, metales: { ...x } };
      for (const id of ['oro', 'plata']) if (x[id]) sinAqui.metales[id] = { ...x[id], precio: x[id].ref };
      if (x.oro && x.plata) sinAqui.metales.relacion = Float64Array.from(x.oro.ref, (v, k) => v / x.plata.ref[k]);
      const met = extra.metales = { hechos: Object.fromEntries(Object.entries(h.medidas).map(([k, v]) => [k, R(v)])), cumple: Object.fromEntries(h.hechos.map((y) => [y.id, y.cumple])),
        deFuera: Object.fromEntries(Object.entries(metales.hechosMetales(sinAqui).medidas).map(([k, v]) => [k, R(v)])) };
      for (const id of ['oro', 'plata']) if (x[id]) {
        const v = x[id], q = Float64Array.from(v.precio, (p, k) => p / v.ref[k]);
        met[id] = { parte: R(media(v.parte)), parteMax: R(Math.max(...v.parte)), deFuera: R(media(v.deFuera)), sobreRef: R(media(q)), sobreRefMax: R(Math.max(...q)), sobreRefMin: R(Math.min(...q)),
          volumenAnual: R(media(v.volumen) * DIAS_ANIO), custodia: R(v.custodia.reduce((a, b) => a + b, 0)), profundidad: [R(v.profundidad[0]), R(v.profundidad[n - 1])] };
        extra.mensual[id] = mensual(v.precio, n); extra.mensual[`${id}Ref`] = mensual(v.ref, n);
      }
      // pregunta 1: por crash, el oro y la plata entre el pico y el suelo de la bolsa (la parte de fuera = lo que se movió ref; la de dentro, el resto)
      extra.enCrashes = metales.metalesEnCrashes(e, lista).map((c) => ({ pico: c.pico + desde, bolsa: R(c.bolsa), oro: c.oro && [R(c.oro.rend), R(c.oro.fuera), R(c.oro.dentro)], plata: c.plata && [R(c.plata.rend), R(c.plata.fuera), R(c.plata.dentro)] }));
      // pregunta 1, tercera lectura: Baur y Lucey (2010), rendimiento diario del oro contra el de la bolsa con variables para los peores días de la bolsa
      if (x.oro) {
        const rb = [], ro = [];
        for (let k = 1; k < n; k++) if (x.oro.precio[k] > 0 && x.oro.precio[k - 1] > 0) { rb.push(Math.log(e.global[k] / e.global[k - 1])); ro.push(Math.log(x.oro.precio[k] / x.oro.precio[k - 1])); }
        const q = [0.05, 0.025, 0.01].map((p) => cuantil(rb, p)), X = rb.map((v) => [v, ...q.map((u) => (v <= u ? v : 0))]);
        extra.baurLucey = { b: mco(X, ro).map((v) => R(v)), q: q.map((v) => R(v)), dias: rb.length };
      }
      // pregunta 4: burbujas de metal
      const b = metales.burbujasMetal(e);
      extra.burbujasMetal = Object.fromEntries(Object.entries(b).map(([id, l]) => [id, l.map((y) => ({ inicio: y.inicio + desde, pico: y.pico + desde, fin: y.fin + desde, subida: R(y.subida), parteDentro: R(y.parteDentro) }))]));
    }
    const segundos = (Date.now() - inicio) / 1000;
    escribirAtomico(join(destino, t.archivo), JSON.stringify({ huella: t.huella, definicion: t.definicion, codigo: t.codigo, modelo: t.modelo, experimento: t.experimento, brazo: t.brazo, semilla: t.semilla,
      anios: t.anios, calentamiento: t.calentamiento, b0: t.b0, segundos, resumen: r, extra }));
    process.send({ ok: true, segundos }, () => process.exit(0));
  } catch (x) {
    process.send({ ok: false, error: x.stack || String(x) }, () => process.exit(1));
  }
});
