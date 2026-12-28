// Una simulación de los experimentos 06, 09 y 12. Hace lo mismo que laboratorio/obrero.mjs (misma huella, mismo resumen) y guarda además, en `extra`, lo que el
// resumen no trae: la cuota de dinero de cada estrategia año a año, la media de cada gen cada cinco años, los crashes y la burbuja por décadas, y cuánto se aparta
// el precio de cada empresa de lo que vale. Y ln(P/V) de toda la bolsa cada semana, para medir la burbuja con la referencia que se quiera. Solo lee el mundo: la simulación es la misma que sin mirar.
import os from 'node:os';
import { join } from 'node:path';
import { DIAS_ANIO, escribirAtomico, importarDe } from '../../laboratorio/comun.mjs';

process.on('disconnect', () => process.exit(1));
try { os.setPriority(10); } catch { /* sin permiso: se sigue igual */ }
const R = (x, c = 4) => (Number.isFinite(x) ? Number(x.toPrecision(c)) : null);
const GENES_CADA = 5;                                  // años entre dos fotos de los genes

process.once('message', async ({ trabajo: t, motorDir, destino }) => {
  try {
    const inicio = Date.now();
    const [motor, registro, entrada, resumen, crashes, burbujas, contratos, plantel, mundo] = await Promise.all(['motor.js', 'registro/registro.js', 'registro/entrada.js', 'analisis/resumen.js',
      'analisis/crashes.js', 'analisis/burbujas.js', 'contratos.js', 'plantel.js', 'mundo.js'].map((f) => importarDe(motorDir, f)));
    const m = motor.crearMundo(t.cambios, t.semilla), reg = registro.crearRegistro(m, { modo: 'resumen' });
    if (m.avisos.length) throw new Error(m.avisos.join('; '));
    const { GEN_N } = contratos, E = m.plantel.length, NI = m.deriv ? m.N - 2 : m.N;       // las dos últimas casillas, si hay derivados, son de la mesa y la cámara
    const dias = Math.round((t.calentamiento + t.anios) * DIAS_ANIO), desde = Math.round(t.calentamiento * DIAS_ANIO);
    const cuadrar = () => { const c = motor.cuadre(m); if (!c.ok) throw new Error(`no cuadra el día ${m.dia}: ${c.errores.join('; ')}`); };
    const listas = m.plantel.map((_, e) => plantel.genesDe(m, e));
    const cuota = m.plantel.map(() => []), gente = m.plantel.map(() => []), total = [], genes = m.plantel.map((_, e) => Object.fromEntries(listas[e].map((g) => [g.clave, []])));
    const precio = { mes: 0, sumaSd: 0, n: 0, s1: 0, s2: 0, abs: 0 };                    // ln(P/V) de cada empresa a fin de mes: dispersión entre empresas y total
    const foto = (conGenes) => {
      const w = new Float64Array(E), c = new Int32Array(E), g = listas.map((l) => new Float64Array(l.length));
      let W = 0;
      for (let i = 0; i < NI; i++) if (m.vivo[i]) {
        const e = m.estr[i], x = mundo.patrimonio(m, i);
        w[e] += x; W += x; c[e]++;
        if (conGenes) for (let k = 0; k < listas[e].length; k++) g[e][k] += plantel.unidadGen(listas[e][k], m.genes[i * GEN_N + k]);
      }
      for (let e = 0; e < E; e++) {
        cuota[e].push(R(w[e] / W)); gente[e].push(c[e]);
        if (conGenes) listas[e].forEach((x, k) => genes[e][x.clave].push(c[e] ? R(g[e][k] / c[e]) : null));
      }
      total.push(R(W / 100, 6));
    };
    const precios = () => {
      const v = [];
      for (let a = 0; a < m.M; a++) if (m.viva[a] && m.econ.Vr[a] > 0 && m.precio[a] > 0) v.push(Math.log(m.precio[a] * m.emitidas[a] / m.econ.Vr[a]));
      if (v.length < 3) return;
      const mu = v.reduce((s, x) => s + x, 0) / v.length;
      precio.sumaSd += Math.sqrt(v.reduce((s, x) => s + (x - mu) * (x - mu), 0) / (v.length - 1)); precio.mes++;
      for (const x of v) { precio.n++; precio.s1 += x; precio.s2 += x * x; precio.abs += Math.abs(x - mu); }
    };
    for (let d = 0; d < dias; d++) {
      for (const v of t.intervenciones) if (v.dia === m.dia) motor.aplicarParametros(m, v.cambios);
      motor.avanzarDia(m, reg);
      const util = d + 1 - desde;                                                          // días útiles ya cerrados
      if (util >= 0 && util % DIAS_ANIO === 0) foto(util % (GENES_CADA * DIAS_ANIO) === 0);
      if (util > 0 && util % 21 === 0) precios();
      if (d % 21 === 20) await new Promise(setImmediate);        // para enterarse de que el padre ha muerto
      if (d % DIAS_ANIO === DIAS_ANIO - 1) cuadrar();
    }
    cuadrar();
    const e = entrada.entradaAnalisis(reg, { desde, empresas: true });
    const r = resumen.resumenSimulacion(e, { estrategias: t.estrategias, b0: t.b0 });
    const b = burbujas.analizarBurbujas(e, { b0: t.b0 }), lista = crashes.detectarCrashes(e.global), decadas = Math.ceil(t.anios / 10);
    const porDecada = Array.from({ length: decadas }, (_, k) => {
      const a = k * 10 * DIAS_ANIO, z = Math.min(e.global.length, (k + 1) * 10 * DIAS_ANIO);
      let s = 0, n = 0;
      for (let q = a; q < z; q++) if (b.B[q] === b.B[q]) { s += Math.max(0, b.B[q]); n++; }
      return { crashes: lista.filter((c) => c.pico >= a && c.pico < z).length, burbuja: R(n ? s / n : NaN), anios: R((z - a) / DIAS_ANIO) };
    });
    const mu = precio.s1 / precio.n, { carestia } = burbujas.seriesValor(e), semanal = [];
    for (let q = 0; q < carestia.length; q += 5) semanal.push(R(carestia[q]));
    const extra = {
      etiquetas: m.plantel, total, cuota: Object.fromEntries(m.plantel.map((x, k) => [x, cuota[k]])), gente: Object.fromEntries(m.plantel.map((x, k) => [x, gente[k]])),
      genes: Object.fromEntries(m.plantel.map((x, k) => [x, genes[k]])), genesCada: GENES_CADA, porDecada, carestiaSemanal: semanal,
      crashes: lista.map((c) => ({ pico: c.pico + desde, caida: R(c.caida) })),
      precio: { dispersion: R(precio.sumaSd / precio.mes), total: R(Math.sqrt(precio.s2 / precio.n - mu * mu)), desvioAbs: R(precio.abs / precio.n), meses: precio.mes },
      vivos: m.vivo.reduce((s, x, i) => s + (i < NI && x ? 1 : 0), 0),
    };
    const segundos = (Date.now() - inicio) / 1000;
    escribirAtomico(join(destino, t.archivo), JSON.stringify({ huella: t.huella, definicion: t.definicion, codigo: t.codigo, modelo: t.modelo, experimento: t.experimento, brazo: t.brazo, semilla: t.semilla,
      anios: t.anios, calentamiento: t.calentamiento, b0: t.b0, segundos, resumen: r, extra }));
    process.send({ ok: true, segundos }, () => process.exit(0));
  } catch (x) {
    process.send({ ok: false, error: x.stack || String(x) }, () => process.exit(1));
  }
});
