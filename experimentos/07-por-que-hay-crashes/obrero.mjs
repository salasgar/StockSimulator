// Una simulación de los experimentos 07 y 08. Hace lo mismo que laboratorio/obrero.mjs (misma huella, mismo resumen) y guarda además, en `extra`,
// lo que el resumen no trae: la descomposición de cada crash (qué parte viene de fuera) y unas series semanales para medir burbujas con cualquier referencia.
import os from 'node:os';
import { join } from 'node:path';
import { DIAS_ANIO, escribirAtomico, importarDe } from '../../laboratorio/comun.mjs';

process.on('disconnect', () => process.exit(1));
try { os.setPriority(10); } catch { /* sin permiso: se sigue igual */ }

/**
 * Mantiene en `parte` lo que tiene una estrategia del dinero de todos los inversores, con la misma gente y sin mover un céntimo por el mercado: una vez al mes, inversores suyos y de los
 * demás, sacados por sorteo, se cambian la cartera entera (acciones, efectivo y precios de compra). Es lo mismo que si gente con dinero se contagiara y otra, ya escarmentada, lo dejara.
 * `fijos`: cambios al azar de más, para el control. No participa quien debe dinero. → { antes: su parte antes de los cambios, cambios }.
 */
function mantenerParte(m, { estrategia, parte, fijos = 0 }, { mover, patrimonio, K, OTROS, azar }) {
  const e = m.plantel.indexOf(estrategia), A = m.A, g = [[], []], c = m.mercado.curso;
  let W = 0, suyo = 0, cambios = 0;
  for (let i = 0; i < m.N; i++) if (m.vivo[i]) {
    const w = m.patr[i] = patrimonio(m, i), k = m.estr[i] === e ? 1 : 0;
    W += w; if (k) suyo += w;
    if (m.saldo[K + i] >= 0 && !m.embargado[i]) g[k].push(i);
  }
  const antes = suyo / W;
  const baraja = (v) => { for (let k = v.length - 1; k > 0; k--) { const q = azar.entero(k + 1); [v[k], v[q]] = [v[q], v[k]]; } };
  const fila = (v, i, j, n) => { for (let k = 0; k < n; k++) { const x = v[i * n + k]; v[i * n + k] = v[j * n + k]; v[j * n + k] = x; } };
  const cambiar = (i, j) => {                        // i es de los suyos; j, de los demás
    const x = m.saldo[K + j] - m.saldo[K + i];
    suyo += m.patr[j] - m.patr[i]; cambios++;
    if (x > 0) mover(m, K + j, K + i, x, OTROS); else mover(m, K + i, K + j, -x, OTROS);
    fila(m.pos, K + i, K + j, A); fila(m.coste, i, j, A); fila(m.maxCompra, i, j, A);
    for (const v of [m.patr, m.lineaMargen, m.diasRojo, m.evol.rTrim, m.evol.rAnio, m.evol.wAyer]) fila(v, i, j, 1);
    for (let k = 0; k < c.n; k++) if (c.i[k] === i || c.i[k] === j) c.resto[k] = 0;      // sus encargos eran para la otra cartera
  };
  baraja(g[0]); baraja(g[1]);
  for (let k = 0; k < Math.min(fijos, g[0].length, g[1].length); k++) cambiar(g[1][k], g[0][k]);
  const sube = suyo < parte * W;
  for (let vuelta = 0; vuelta < 6; vuelta++) {
    baraja(g[0]); baraja(g[1]);
    for (let k = 0; k < Math.min(g[0].length, g[1].length) && suyo < parte * W === sube; k++) { const i = g[1][k], j = g[0][k]; if (m.patr[j] > m.patr[i] === sube) cambiar(i, j); }
  }
  return { antes, despues: suyo / W, cambios };
}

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
    const [libro, mundo, contratos, sorteo] = t.dinero ? await Promise.all(['libro.js', 'mundo.js', 'contratos.js', 'azar.js'].map((f) => importarDe(motorDir, f))) : [];
    const con = t.dinero && { mover: libro.mover, patrimonio: mundo.patrimonio, K: contratos.K, OTROS: contratos.CONCEPTO.OTROS, azar: new sorteo.Azar().sembrar(t.semilla, 0x0e08) };
    let cambios = 0, parteMedia = 0, despues = 0, meses = 0;
    for (let d = 0; d < dias; d++) {
      motor.avanzarDia(m, reg);
      if (con && d % 21 === 20) {
        const x = mantenerParte(m, t.dinero, con);
        if (d >= t.calentamiento * DIAS_ANIO) { cambios += x.cambios; parteMedia += x.antes; despues += x.despues; meses++; }
      }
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
      anios: t.anios, calentamiento: t.calentamiento, b0: t.b0, segundos, resumen: r, extra: { crashes: lista, semanal, ...(con ? { dinero: { antes: R(parteMedia / meses), despues: R(despues / meses), cambiosAlMes: R(cambios / meses, 1) } } : {}) } }));
    process.send({ ok: true, segundos }, () => process.exit(0));
  } catch (x) {
    process.send({ ok: false, error: x.stack || String(x) }, () => process.exit(1));
  }
});
