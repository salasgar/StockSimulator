// Un control añadido al revisar el experimento 12, escrito y comiteado antes de lanzarlo.   node experimentos/12-hacia-donde-van-los-genes/control-del-periodo.mjs [--procesos 2] [--solo-analizar si]
// Por qué: los genes testigo se siembran en toda su escala y su media empieza en 0,5. El periodo se siembra en el tramo de cada estrategia y su media empieza en 0,63.
// La mutación, sin ninguna selección, lleva cualquier gen hacia el centro de su escala; así que el periodo baja solo, y los testigos de siempre no lo notan.
// Qué hace: las mismas 24 simulaciones. Al acabar el rodaje, a cada inversor se le pone en los dos genes testigo el periodo de otro de su misma estrategia, elegido al azar. Así
// empiezan repartidos igual que el periodo, pero sin ir pegados a él. Desde ahí se heredan y mutan como siempre, y se redondean como el periodo (que es un número entero de días). Los que
// entran de fuera lo reciben sorteado en el tramo de su estrategia, como el periodo. Los testigos no afectan a nada: la simulación es la misma, y se comprueba con las salidas del lote.
// Se mide, en cada bolsa: el cambio del periodo menos el de sus testigos, en la escala de 0 a 1, media de las estrategias vivas al final, con el mismo peso (como en analizar.mjs).
// CRITERIO, por comisión: la selección lleva a REVISAR MENOS A MENUDO si esa resta es positiva con todo el intervalo del 95 % y en al menos 5 de las 6 bolsas; MÁS A MENUDO si es
// negativa con lo mismo; si no, NO SE SABE. Se dirá como resultado general solo si sale en al menos 3 de las 4 comisiones y ninguna sale al revés.
// RESULTADO: no se sabe, en las cuatro. Y lo que se dice arriba de que el periodo baja solo ha resultado falso: sin selección apenas se mueve.
import { fork } from 'node:child_process';
import os from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DIAS_ANIO, SALIDAS, argumentos, buscarExperimento, cargarExperimento, congelarMotor, escribirAtomico, importarDe, leerJson, libreria, trabajos } from '../../laboratorio/comun.mjs';
import { efecto, media, R } from '../07-por-que-hay-crashes/comun.mjs';

const AQUI = dirname(fileURLToPath(import.meta.url)), YO = fileURLToPath(import.meta.url), CADA = 5;
const FICHERO = (t) => t.archivo.replace('.json', '.control.json');

async function simular({ trabajo: t, motorDir, destino }) {
  const [motor, contratos, plantel, azar, genealogia] = await Promise.all(['motor.js', 'contratos.js', 'plantel.js', 'azar.js', 'evolucion/genealogia.js'].map((f) => importarDe(motorDir, f)));
  const { GEN, GEN_N, GENES_COMUNES } = contratos, { ORIGEN } = genealogia, m = motor.crearMundo(t.cambios, t.semilla), E = m.plantel.length;
  const gP = GENES_COMUNES[GEN.periodo], T = [GEN.testigo1, GEN.testigo2], r = new azar.Azar().sembrar(t.semilla, 12, 0x7e57);       // un azar propio: no gasta el del mundo
  const periodo = (i) => plantel.unidadGen(gP, m.genes[i * GEN_N + GEN.periodo]), redondo = (u) => plantel.unidadGen(gP, plantel.valorGen(gP, u));
  const poner = (i, k, u) => { m.genes[i * GEN_N + k] = plantel.valorGen(GENES_COMUNES[k], redondo(u)); };
  const serie = Object.fromEntries(['periodo', 'testigo1', 'testigo2'].map((g) => [g, m.plantel.map(() => [])]));
  const foto = () => {
    const n = new Int32Array(E), s = [0, 1, 2].map(() => new Float64Array(E));
    for (let i = 0; i < m.N; i++) if (m.vivo[i]) { const e = m.estr[i]; n[e]++; s[0][e] += periodo(i); T.forEach((k, j) => { s[j + 1][e] += plantel.unidadGen(GENES_COMUNES[k], m.genes[i * GEN_N + k]); }); }
    ['periodo', 'testigo1', 'testigo2'].forEach((g, j) => { for (let e = 0; e < E; e++) serie[g][e].push(n[e] ? R(s[j][e] / n[e]) : null); });
  };
  const dias = Math.round((t.calentamiento + t.anios) * DIAS_ANIO), desde = Math.round(t.calentamiento * DIAS_ANIO);
  let vistos = 0;
  for (let d = 0; d < dias; d++) {
    for (const v of t.intervenciones) if (v.dia === m.dia) motor.aplicarParametros(m, v.cambios);
    motor.avanzarDia(m);
    const util = d + 1 - desde, g = m.evol.gen;
    if (util === 0) {
      for (let e = 0; e < E; e++) for (const k of T) {
        const l = [], u = [];
        for (let i = 0; i < m.N; i++) if (m.vivo[i] && m.estr[i] === e) { l.push(i); u.push(periodo(i)); }
        for (let a = u.length - 1; a > 0; a--) { const b = r.entero(a + 1); [u[a], u[b]] = [u[b], u[a]]; }
        l.forEach((i, a) => poner(i, k, u[a]));
      }
    } else if (util > 0 && g.n > vistos) {
      for (let i = 0; i < m.N; i++) if (m.vivo[i] && m.idInv[i] >= vistos) {
        const o = g.origen[m.idInv[i]], tramo = plantel.estrategiaDe(m, m.estr[i]).periodo;
        for (const k of T) poner(i, k, o === ORIGEN.RESCATE || o === ORIGEN.GOTEO ? plantel.unidadGen(gP, plantel.valorGen(gP, r.uniforme(), tramo[0], tramo[1])) : plantel.unidadGen(GENES_COMUNES[k], m.genes[i * GEN_N + k]));
      }
    }
    vistos = g.n;
    if (util >= 0 && util % (CADA * DIAS_ANIO) === 0) foto();
    if (d % 21 === 20) await new Promise(setImmediate);
  }
  // la misma simulación: el periodo de cada estrategia, cada cinco años, como en la salida del lote
  const antes = leerJson(join(destino, t.archivo));
  if (!antes || antes.huella !== t.huella) throw new Error(`${t.archivo}: falta la salida del lote`);
  let peor = 0;
  m.plantel.forEach((x, e) => antes.extra.genes[x].periodo.forEach((v, k) => { const w = serie.periodo[e][k]; if ((v === null) !== (w === null)) peor = 1; else if (v !== null) peor = Math.max(peor, Math.abs(v - w)); }));
  if (peor > 2e-4) throw new Error(`${t.archivo}: no es la misma simulación (se aparta ${peor})`);
  escribirAtomico(join(destino, FICHERO(t)), JSON.stringify({ huella: t.huella, etiquetas: m.plantel, serie }));
}

async function principal() {
  const op = argumentos(process.argv.slice(2), ['procesos', 'solo-analizar']), def = cargarExperimento(buscarExperimento('12')), motor = congelarMotor(SALIDAS), lib = await libreria(motor);
  const destino = join(SALIDAS, def.carpeta), de = new Map(def.brazos.map((b) => [b.id, trabajos(def, b, motor, lib)])), hecho = (t) => { const x = leerJson(join(destino, FICHERO(t))); return x && x.huella === t.huella ? x : null; };
  const cola = op['solo-analizar'] ? [] : [...de.values()].flat().sort((a, b) => a.semilla - b.semilla).filter((t) => !hecho(t));
  let mal = 0, listos = 0;
  await Promise.all(Array.from({ length: Number(op.procesos ?? 2) }, async () => {
    for (let t; (t = cola.shift());) await new Promise((fin) => {
      const h = fork(YO, ['laboratorio/obrero.mjs'], { execArgv: [], stdio: ['ignore', 'inherit', 'inherit', 'ipc'] });       // el argumento es para que los demás lotes lo cuenten
      h.on('exit', (c) => { if (c) mal++; else listos++; console.log(`${t.archivo} ${c ? 'FALLO' : 'bien'} · ${listos} hechas`); fin(); });
      h.send({ trabajo: t, motorDir: motor.dir, destino });
    });
  }));
  if (mal) throw new Error(`${mal} simulaciones han fallado`);
  const inf = await importarDe(motor.dir, 'analisis/inferencia.js'), salida = { que: 'cambio del periodo frente a dos testigos que empiezan repartidos igual (escala de 0 a 1)', comisiones: {} };
  for (const [id, l] of de) {
    const bolsas = l.map((t) => {
      const x = hecho(t); if (!x) throw new Error(`falta ${FICHERO(t)}`);
      const filas = x.etiquetas.map((_, e) => { const c = (g) => { const v = x.serie[g][e], a = v.find((y) => y !== null), z = v[v.length - 1]; return a === undefined || z === null ? NaN : z - a; }; return [c('periodo'), (c('testigo1') + c('testigo2')) / 2]; }).filter((f) => f.every(Number.isFinite));
      return [media(filas.map((f) => f[0])), media(filas.map((f) => f[1]))];
    });
    const resta = efecto(inf, bolsas.map((b) => b[0] - b[1])), masAlto = resta.bajo > 0 && resta.aFavor >= 5, masBajo = resta.alto < 0 && resta.n - resta.aFavor >= 5;
    salida.comisiones[id] = { periodo: R(media(bolsas.map((b) => b[0]))), testigos: R(media(bolsas.map((b) => b[1]))), resta, veredicto: masAlto ? 'revisar menos a menudo' : masBajo ? 'revisar más a menudo' : 'no se sabe' };
  }
  const v = Object.values(salida.comisiones).map((x) => x.veredicto), cuenta = (q) => v.filter((x) => x === q).length, menos = cuenta('revisar menos a menudo'), mas = cuenta('revisar más a menudo');
  salida.general = menos >= 3 && !mas ? 'revisar menos a menudo' : mas >= 3 && !menos ? 'revisar más a menudo' : 'no se sabe';
  escribirAtomico(join(AQUI, 'control-del-periodo.json'), JSON.stringify(salida, null, 1) + '\n');
  console.log(JSON.stringify(salida, null, 1));
}

if (process.send) {
  process.on('disconnect', () => process.exit(1));
  try { os.setPriority(10); } catch { /* sin permiso: se sigue igual */ }
  process.once('message', (x) => simular(x).then(() => process.exit(0), (e) => { console.error(e.stack || String(e)); process.exit(1); }));
} else principal().catch((e) => { console.error(e.message); process.exitCode = 1; });
