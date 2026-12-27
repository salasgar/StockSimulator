// El laboratorio con un mundo de juguete: cortar y reanudar, no mezclar versiones del motor, mismas semillas y el calibrador.
// El motor se copia a una carpeta temporal (LAB_MOTOR): así no afecta que otra sesión lo esté editando y se puede «cambiar de versión».
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { appendFileSync, cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { RAIZ, otrasSimulaciones, semillas } from '../../laboratorio/comun.mjs';
import { hipercubo, puntuar } from '../../laboratorio/calibrar.mjs';
import { TOPE_PROCESOS } from '../../laboratorio/lote.mjs';

const LAB = join(dirname(fileURLToPath(import.meta.url)), '../../laboratorio');
let tmp, env, ocupado;
const juguete = {
  id: 'juguete', titulo: 'Juguete', pregunta: '¿Se reanuda?', principal: 'volIndice', medidas: ['recuento.crashes', 'estrategias.mono.ventaja'],
  base: { 'mundo.inversores': 60, 'mundo.casillas': 150, 'mundo.empresas': 8, 'mundo.casillasEmpresas': 10 },
  poblacion: { mono: 1, momentum: 1 }, semillas: [1, 2, 3, 4], anios: 2, calentamiento: 0,
  brazos: [{ id: 'control', cambios: {} }, { id: 'sin-moda', cambios: { 'moda.F': 0 } }],
};
const experimento = (nombre, def = juguete) => {
  mkdirSync(join(tmp, nombre), { recursive: true });
  writeFileSync(join(tmp, nombre, 'experimento.json'), JSON.stringify(def));
  return join(tmp, nombre, 'experimento.json');
};
const argsDe = (ruta, extra) => [join(LAB, 'lote.mjs'), '--experimento', ruta, '--salidas', `${dirname(ruta)}/salidas`, ...extra];
const lote = (ruta, ...extra) => {
  const r = spawnSync(process.execPath, argsDe(ruta, extra), { env, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  return r.stdout;
};
const salidasDe = (ruta) => join(dirname(ruta), 'salidas', dirname(ruta).split('/').pop());
const fechas = (ruta) => Object.fromEntries(readdirSync(salidasDe(ruta)).filter((f) => f.endsWith('.json')).map((f) => [f, statSync(join(salidasDe(ruta), f)).mtimeMs]));
const resultados = (ruta) => readFileSync(join(dirname(ruta), 'resultados.json'), 'utf8');

before(() => {
  tmp = mkdtempSync(join(tmpdir(), 'bol-lab-'));
  cpSync(join(RAIZ, 'js/motor'), join(tmp, 'motor'), { recursive: true });
  env = { ...process.env, LAB_MOTOR: join(tmp, 'motor') };
  delete env.NODE_TEST_CONTEXT;
  // Si el ordenador ya está simulando, estas pruebas no se suman (tope de procesos).
  ocupado = otrasSimulaciones() >= TOPE_PROCESOS - 1 && 'hay otras simulaciones en marcha';
});
after(() => rmSync(tmp, { recursive: true, force: true }));

test('semillas, hipercubo latino y puntuación', () => {
  assert.deepEqual(semillas('1-3,7'), [1, 2, 3, 7]);
  assert.deepEqual(semillas(3), [1, 2, 3]);
  let s = 1;
  const l = hipercubo(10, 3, () => (s = (s * 16807) % 2147483647) / 2147483647);
  for (let k = 0; k < 3; k++) assert.equal(new Set(l.map((p) => Math.floor(p[k] * 10))).size, 10);
  const ref = JSON.parse(readFileSync(join(RAIZ, 'datos/referencia-real.json'), 'utf8'));
  const reales = {};
  for (const h of ref.hechos.concat(ref.aparte)) for (const x of [h, ...(h.tambien || [])]) reales[x.clave] = (x.real[0] + x.real[1]) / 2;
  const bien = puntuar(reales, ref);
  assert.equal(bien.puntuacion, 0); assert.equal(bien.cumplen, bien.de); assert.deepEqual(bien.hechos.map((h) => h.n), [1, 2, 3, 4, 5, 6, 7, 8, 9, 14, 15, 18]);
  assert.ok(puntuar({ ...reales, curtosis: 90 }, ref).puntuacion > 0);
  assert.equal(puntuar({ ...reales, rentReal: 9 }, ref).puntuacion, 0, 'los de comprobación no puntúan');
});

test('cortar y reanudar no repite nada y da el mismo resultados.json', { skip: false }, async (t) => {
  if (ocupado) return t.skip(ocupado);
  const entero = experimento('entero'), cortado = experimento('cortado');
  lote(entero);
  lote(cortado, '--max-sims', '3');
  assert.equal(Object.keys(fechas(cortado)).length, 3);
  assert.ok(!existsSync(join(dirname(cortado), 'resultados.json')));
  // y un corte de verdad: se mata el lote en cuanto aparece otra simulación
  const h = spawn(process.execPath, argsDe(cortado, ['--procesos', '1']), { env, stdio: 'ignore' });
  while (h.exitCode === null && Object.keys(fechas(cortado)).length < 4) await new Promise((s) => setTimeout(s, 20));
  h.kill('SIGKILL');
  await new Promise((s) => setTimeout(s, 500));
  const antes = fechas(cortado);
  assert.match(lote(cortado), new RegExp(`${Object.keys(antes).length} ya hechas`));
  const despues = fechas(cortado);
  for (const [f, m] of Object.entries(antes)) assert.equal(despues[f], m, `${f} se ha repetido`);
  assert.equal(Object.keys(despues).length, 8);
  // el nombre de la carpeta no entra en los resultados
  assert.equal(resultados(cortado), resultados(entero));
  const r = JSON.parse(resultados(entero));
  assert.deepEqual(r.faltan, []); assert.deepEqual(r.desconocidas, []);
  assert.deepEqual(r.brazos.map((b) => b.semillas), [[1, 2, 3, 4], [1, 2, 3, 4]]);
  const d = r.diferencias[0];
  assert.equal(d.n, 4);
  const [a, b] = r.brazos.map((x) => x.medidas.volIndice.valores);
  assert.ok(Math.abs(d.medidas.volIndice.media - a.reduce((s, x, i) => s + (b[i] - x) / 4, 0)) < 1e-3, 'diferencia emparejada');
  assert.match(lote(entero), /8 ya hechas, 0 por hacer/);

  // otra versión del motor: se repite todo y agregar no acepta mezclas
  appendFileSync(join(tmp, 'motor', 'mates.js'), '\n// cambio\n');
  lote(cortado, '--max-sims', '1');
  const mezcla = spawnSync(process.execPath, [join(LAB, 'agregar.mjs'), '--experimento', cortado, '--salidas', `${dirname(cortado)}/salidas`], { env, encoding: 'utf8' });
  assert.equal(mezcla.status, 1); assert.match(mezcla.stderr, /versiones distintas/);
  assert.match(lote(cortado), /1 ya hechas, 7 por hacer/);
});

test('b0 común, cerrojo y calibrador sin estrategias', (t) => {
  if (ocupado) return t.skip(ocupado);
  const ruta = experimento('b0', { ...juguete, semillas: [1], b0: 'control' });
  lote(ruta);
  const r = JSON.parse(resultados(ruta));
  const leer = (f) => JSON.parse(readFileSync(join(salidasDe(ruta), f), 'utf8'));
  assert.equal(leer('sin-moda-s1.json').b0, leer('_ref-control-s1.json').resumen.burbujas.b0);
  assert.equal(leer('control-s1.json').b0, leer('sin-moda-s1.json').b0);
  assert.ok(Math.abs(r.b0 - leer('control-s1.json').b0) < 1e-3);

  writeFileSync(join(salidasDe(ruta), 'cerrojo'), String(process.pid));
  const x = spawnSync(process.execPath, argsDe(ruta, []), { env, encoding: 'utf8' });
  assert.equal(x.status, 1); assert.match(x.stderr, /en marcha/);

  const salidas = join(tmp, 'cal');
  const c = spawnSync(process.execPath, [join(LAB, 'calibrar.mjs'), '--nombre', 't', '--salidas', salidas, '--base', JSON.stringify(juguete.base),
    '--parametros', 'exposicion.base:0.6:1', '--puntos', '2', '--semillas', '1', '--anios', '2', '--calentamiento', '0'], { env, encoding: 'utf8' });
  assert.equal(c.status, 0, c.stdout + c.stderr);
  const l = JSON.parse(readFileSync(join(salidas, 'calibrar-t', 'clasificacion.json'), 'utf8'));
  assert.equal(l.puntosCompletos, 3);
  assert.doesNotMatch(readFileSync(join(salidas, 'calibrar-t', 'p001-s1.json'), 'utf8'), /estrategias|momentum/);
});
