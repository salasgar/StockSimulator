// El worker de verdad en Chrome: node tests/registro/navegador.mjs. Comprueba que da la misma huella que Node, que guarda y carga, y que el
// contrafactual va en un segundo worker. No entra en npm test (abre un navegador). Sale con 1 si algo falla.
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { crearMundo, avanzarDia, huella } from '../../js/motor/motor.js';

const RAIZ = fileURLToPath(new URL('../../', import.meta.url)), DIAS = 504;
const servidor = spawn('python3', [RAIZ + 'laboratorio/servir.py', '0'], { stdio: ['ignore', 'pipe', 'inherit'] });
let navegador = null;
try {
  const url = String((await once(servidor.stdout, 'data'))[0]).trim();
  navegador = await chromium.launch({ channel: 'chrome', headless: true });
  const pagina = await navegador.newPage(), errores = [];
  pagina.on('pageerror', (e) => errores.push(e.message)); pagina.on('console', (c) => { if (c.type() === 'error' && !/favicon/.test(c.location().url)) errores.push(`${c.text()} ${c.location().url}`); });
  await pagina.goto(url + 'js/version.js');       // cualquier página de este origen vale (con pagina.route, Playwright no deja abrir el segundo worker)
  const r = await pagina.evaluate(async (dias) => {
    const abrir = () => {
      const w = new Worker('/js/trabajador/trabajador.js', { type: 'module' }), esperan = new Map(), sueltos = [];
      let n = 0;
      w.onerror = (e) => { for (const x of esperan.values()) x[1](new Error(`worker: ${e.message} (${e.filename}:${e.lineno})`)); esperan.clear(); };
      w.onmessage = ({ data: x }) => { const e = esperan.get(x.id); if (e && x.tipo !== 'progreso') { esperan.delete(x.id); x.tipo === 'error' ? e[1](new Error(x.mensaje)) : e[0](x); } else sueltos.push(x.tipo); };
      return { sueltos, cerrar: () => w.terminate(), pedir: (tipo, datos = {}) => new Promise((...e) => { const id = ++n; esperan.set(id, e); w.postMessage({ tipo, id, ...datos }); setTimeout(() => e[1](new Error(`«${tipo}» no contesta`)), 60000); }) };
    };
    const a = abrir(), s = {};
    await a.pedir('crear', { parametros: {}, semilla: 7 });
    const t = performance.now();
    await a.pedir('paso', { dias });
    s.msPorAnio = (performance.now() - t) * 252 / dias;
    s.primera = await a.pedir('comprobar');
    const t2 = performance.now(), g = await a.pedir('guardar');
    s.guardar = { ms: performance.now() - t2, bytes: g.buffer.byteLength };
    const b = abrir(), c = await b.pedir('cargar', { buffer: g.buffer });
    s.diaCargado = c.dia;
    await a.pedir('paso', { dias: 63 }); await b.pedir('paso', { dias: 63 });
    s.segunda = [(await a.pedir('comprobar')).huella, (await b.pedir('comprobar')).huella];
    const t3 = performance.now(), q = await b.pedir('consultar', { consulta: { serie: 'velas', quien: 3, periodo: 'mes' } });
    s.velas = q.datos.x.length; s.msConsulta = performance.now() - t3;
    const cf = await a.pedir('contrafactual', { desdeDia: 400, cambios: { 'contrafactual.congelarTipo': true }, replicas: 2 });
    s.contra = { con: cf.con.length, largo: cf.con[0].length, p1: cf.p1 };
    s.progreso = a.sueltos.filter((x) => x === 'progreso').length;
    a.cerrar(); b.cerrar();
    return s;
  }, DIAS);
  const m = crearMundo({}, 7);
  for (let d = 0; d < DIAS; d++) avanzarDia(m);
  assert.equal(r.primera.huella, huella(m), 'Chrome y Node dan huellas distintas');
  assert.ok(r.primera.ok, r.primera.errores.join('; '));
  for (let d = 0; d < 63; d++) avanzarDia(m);
  assert.deepEqual(r.segunda, [huella(m), huella(m)], 'guardar y cargar en Chrome cambia algo');
  assert.equal(r.diaCargado, DIAS); assert.equal(r.velas, 27); assert.deepEqual([r.contra.con, r.contra.largo, r.progreso], [2, 127, 2]); assert.deepEqual(errores, []);
  console.log(`Chrome = Node: ${r.primera.huella}. ${r.msPorAnio.toFixed(0)} ms/año en el worker; guardar, ${r.guardar.ms.toFixed(0)} ms y ${(r.guardar.bytes / 1e6).toFixed(1)} MB; una consulta de velas, ${r.msConsulta.toFixed(1)} ms.`);
  console.log('Instantáneas:', JSON.stringify(r.primera.instantaneas));
} catch (e) { console.error(e); process.exitCode = 1; } finally { if (navegador) await navegador.close(); servidor.kill(); }
