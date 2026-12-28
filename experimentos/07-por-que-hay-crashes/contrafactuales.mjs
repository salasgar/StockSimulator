// Segunda parte del experimento 07: ¿habría habido ESE crash sin…? Se vuelve a 63 sesiones antes del máximo y se repite el futuro muchas veces.
//   node experimentos/07-por-que-hay-crashes/contrafactuales.mjs [--crashes 12] [--procesos 3] [--semillas 301-305]      (reanudable)
// «Noticias nuevas»: todo el azar se sortea de nuevo (20 réplicas). «Las mismas noticias»: solo se sortean de nuevo las decisiones de los inversores (10 réplicas).
import { fork } from 'node:child_process';
import os from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { congelarMotor, escribirAtomico, importarDe, leerJson, otrasSimulaciones, SALIDAS } from '../../laboratorio/comun.mjs';
import { cerrojo, vigilarProceso } from '../../laboratorio/lote.mjs';

const ANTES = 63, DESPUES = 126, NUEVAS = 20, MISMAS = 10, YO = fileURLToPath(import.meta.url);
const SIN = {
  todo: {}, 'sin crédito': { 'contrafactual.congelarCredito': true }, 'sin moda ni FOMO': { 'contrafactual.pararFomo': true }, 'sin stops': { 'contrafactual.anularStops': true },
  'sin cambios de tipos': { 'contrafactual.congelarTipo': true }, 'sin quiebras': { 'contrafactual.sinQuiebras': true },
};
SIN['sin ninguno de los cinco'] = Object.assign({}, ...Object.values(SIN));
SIN['sin noticias sobre la prima'] = { 'economia.prima': 0, 'economia.rachas': 0 };

if (process.send) process.once('message', obrero); else await principal();

async function obrero({ dir, t, destino }) {
  process.on('disconnect', () => process.exit(1));
  try {
    try { os.setPriority(10); } catch { /* ya va con menos prioridad */ }
    const motor = await importarDe(dir, 'motor.js'), { Azar } = await importarDe(dir, 'azar.js'), { FLUJO } = await importarDe(dir, 'contratos.js'), { detectarCrashes } = await importarDe(dir, 'analisis/crashes.js');
    /** El azar de cada inversor, con otra semilla y sin tocar el de la economía ni el de las empresas. */
    class Otro extends Azar { constructor(r) { super(); this.r = r; } sembrar(a, b = 0, c = 0, d = 0, e = 0) { return super.sembrar(a, this.r ? b + 7919 * this.r : b, c, d, e); } }
    const otrasDecisiones = (m, r) => {
      m.tmp.azarInv = new Otro(r);
      for (const f of [FLUJO.MERCADO, FLUJO.EVOLUCION, FLUJO.MODA]) { const s = m.azar.subarray(f * 4, f * 4 + 4); new Azar(s).sembrar(s[0], s[1], s[2] ^ r, m.dia, 0x0c0f); }
    };
    const futuro = (m) => {
      const v = new Float64Array(ANTES + DESPUES + 1);
      v[0] = m.mercado.indGlobal;
      for (let d = 1; d < v.length; d++) { motor.avanzarDia(m); v[d] = m.mercado.indGlobal; }
      let peor = 0;
      for (let d = 1; d < v.length; d++) { let max = 0; for (let q = Math.max(0, d - 42); q < d; q++) if (v[q] > max) max = v[q]; peor = Math.min(peor, v[d] / max - 1); }
      return { crash: detectarCrashes(v).length > 0, peor };
    };
    const base = motor.crearMundo(t.cambios, t.semilla);
    while (base.dia < t.dia) motor.avanzarDia(base);
    const igual = futuro(motor.clonar(base)), r = {};
    if (t.clase === 'crash' && !igual.crash) throw new Error(`no se repite el crash de la semilla ${t.semilla}, día ${t.pico}`);
    for (const [clase, n] of [['nuevas', NUEVAS], ['mismas', t.clase === 'crash' ? MISMAS : 0]]) for (const [nombre, cambios] of Object.entries(SIN)) {
      if (!n || (t.clase !== 'crash' && !['todo', 'sin ninguno de los cinco'].includes(nombre))) continue;
      let si = 0, peor = 0;
      for (let k = 1; k <= n; k++) {
        const m = motor.clonar(base);
        if (clase === 'nuevas') motor.resortear(m, k); else otrasDecisiones(m, k);
        motor.aplicarParametros(m, cambios);
        const x = futuro(m);
        si += x.crash; peor += x.peor / n;
        await new Promise(setImmediate);
      }
      (r[clase] ||= {})[nombre] = { p: si / n, peor };
    }
    escribirAtomico(join(destino, t.archivo), JSON.stringify({ ...t, r }));
    process.send({ ok: true }, () => process.exit(0));
  } catch (e) { process.send({ ok: false, error: e.stack }, () => process.exit(1)); }
}

async function principal() {
  const { leer, efecto, opciones, media, R } = await import('./comun.mjs');
  const op = opciones(process.argv.slice(2)), d = await leer(op.experimento || '07', { ...op, parcial: true }), motor = congelarMotor(op.salidas || SALIDAS), { Azar } = await importarDe(motor.dir, 'azar.js');
  const destino = join(d.destino, 'contrafactuales'), soltar = cerrojo(destino), hijos = new Map(), cuantos = Number(op.crashes ?? 12);
  vigilarProceso(() => { for (const h of hijos.values()) h.kill(); soltar(); });
  const l = d.celda.get('todo').flatMap((x) => x.extra.crashes.map((c) => ({ semilla: x.semilla, pico: c.pico, caida: c.caida, reparto: c }))).filter((c) => c.pico - ANTES >= 1260), paso = l.length / Math.min(cuantos, l.length);
  const muestra = Array.from({ length: Math.min(cuantos, l.length) }, (_, k) => l[Math.floor((k + 0.5) * paso)]), tareas = [];
  const ultimo = (d.def.calentamiento + d.def.anios) * 252 - ANTES - DESPUES;
  muestra.forEach((c, k) => {
    const azar = new Azar().sembrar(c.semilla, k, 0x0e07), suyos = d.celda.get('todo').find((x) => x.semilla === c.semilla).extra.crashes;
    let dia = -1;
    for (let q = 0; q < 1000 && dia < 0; q++) { const x = 1260 + azar.entero(ultimo - 1260); if (suyos.every((y) => x + ANTES + DESPUES < y.pico - 252 + ANTES + DESPUES || x > y.suelo + 252)) dia = x; }
    tareas.push({ clase: 'crash', cambios: d.def.base, ...c, dia: c.pico - ANTES, codigo: motor.codigo, archivo: `crash-${c.semilla}-${c.pico}.json` });
    if (dia >= 0) tareas.push({ clase: 'cualquiera', cambios: d.def.base, semilla: c.semilla, dia, codigo: motor.codigo, archivo: `dia-${c.semilla}-${dia}.json` });
  });
  const cola = tareas.filter((t) => leerJson(join(destino, t.archivo))?.codigo !== motor.codigo), activos = new Set(), inicio = Date.now();
  console.log(`${l.length} crashes en el control; ${muestra.length} en la muestra; ${cola.length} trabajos por hacer`);
  let hechos = 0, fallos = 0, k = 0;
  while (k < cola.length || activos.size) {
    while (k < cola.length && !fallos && activos.size < Number(op.procesos ?? 3) && hijos.size + otrasSimulaciones(new Set(hijos.keys())) < 5) {
      const t = cola[k++], p = new Promise((ok) => {
        const h = fork(YO, ['laboratorio/obrero.mjs'], { execArgv: [], stdio: ['ignore', 'inherit', 'inherit', 'ipc'] });
        let r = null;
        hijos.set(h.pid, h); h.on('message', (x) => { r = x; });
        h.on('exit', () => { hijos.delete(h.pid); activos.delete(p); if (r?.ok) hechos++; else { fallos++; console.log(`FALLO ${t.archivo}: ${r?.error}`); } console.log(`[${hechos}/${cola.length}] ${t.archivo} · quedan ~${Math.ceil((Date.now() - inicio) / Math.max(1, hechos) * (cola.length - hechos) / 60000)} min`); ok(); });
        h.send({ dir: motor.dir, t, destino });
      });
      activos.add(p);
    }
    if (fallos && !activos.size) break;
    let reloj;
    await Promise.race([...activos, new Promise((s) => { reloj = setTimeout(s, 3000); })]);
    clearTimeout(reloj);
  }
  soltar();
  if (fallos) { process.exitCode = 1; return; }
  // La unidad es el crash: los intervalos remuestrean crashes.
  const c = tareas.filter((t) => t.clase === 'crash').map((t) => leerJson(join(destino, t.archivo))), q = tareas.filter((t) => t.clase !== 'crash').map((t) => leerJson(join(destino, t.archivo)));
  const limpio = (e) => { const { valores, ...x } = e; return x; }, r = { muestra: c.length, diasCualesquiera: q.length, unDiaCualquiera: limpio(efecto(d.inf, q.map((x) => x.r.nuevas.todo.p))), unDiaCualquieraSinLosCinco: limpio(efecto(d.inf, q.map((x) => x.r.nuevas['sin ninguno de los cinco'].p))) };
  for (const clase of ['nuevas', 'mismas']) {
    const g = r[`${clase}Noticias`] = { probabilidad: limpio(efecto(d.inf, c.map((x) => x.r[clase].todo.p))), quitando: {} }, p1 = media(c.map((x) => x.r[clase].todo.p));
    for (const n of Object.keys(SIN).slice(1)) g.quitando[n] = { probabilidad: R(media(c.map((x) => x.r[clase][n].p))), baja: limpio(efecto(d.inf, c.map((x) => x.r[clase].todo.p - x.r[clase][n].p))),
      atribuible: R(1 - media(c.map((x) => x.r[clase][n].p)) / p1, 3), caidaMenor: limpio(efecto(d.inf, c.map((x) => x.r[clase][n].peor - x.r[clase].todo.peor))) };
  }
  r.crashes = c.map((x) => ({ semilla: x.semilla, dia: x.pico, caida: x.caida, nuevas: x.r.nuevas.todo.p, mismas: x.r.mismas.todo.p, sinLosCinco: x.r.mismas['sin ninguno de los cinco'].p, sinPrima: x.r.mismas['sin noticias sobre la prima'].p }));
  escribirAtomico(join(destino, 'resumen.json'), JSON.stringify(r));
  console.log(JSON.stringify(r, null, 1));
}
