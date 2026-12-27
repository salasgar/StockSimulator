// Humo de la aplicación en Chrome sin ventana: 1280 y 390 px, claro y oscuro. Sirve el repositorio dentro de una subcarpeta
// (como GitHub Pages) salvo que se dé --url. Falla con cualquier error o aviso de consola, petición fallida, lienzo vacío o
// desplazamiento horizontal. Recorre todas las vistas del índice.
//   node tests/navegador/humo.mjs [--salida carpeta] [--url https://…/StockSimulator/]
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, symlinkSync, readFileSync, statSync, unlinkSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const opcion = (n) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : null; };
const SALIDA = resolve(opcion('--salida') || join(RAIZ, 'tests/navegador/capturas'));
mkdirSync(SALIDA, { recursive: true });
const tmp = mkdtempSync(join(tmpdir(), 'humo-'));

const fallos = [];
const ok = (cond, texto) => { console.log(`${cond ? 'bien ' : 'FALLA'} · ${texto}`); if (!cond) fallos.push(texto); };

let servidor = null, url = opcion('--url');
if (!url) {
  symlinkSync(RAIZ, join(tmp, 'StockSimulator'));
  servidor = spawn('python3', ['-c', 'import sys,functools,runpy\nm=runpy.run_path(sys.argv[1])\ns=m["Servidor"](("127.0.0.1",0),functools.partial(m["SinCache"],directory=sys.argv[2]))\nprint(s.server_address[1],flush=True)\ns.serve_forever()',
    join(RAIZ, 'laboratorio/servir.py'), tmp], { stdio: ['ignore', 'pipe', 'inherit'] });
  const puerto = await new Promise((res, rej) => { servidor.stdout.once('data', (d) => res(String(d).trim())); servidor.once('error', rej); setTimeout(() => rej(new Error('el servidor no arranca')), 10000); });
  url = `http://127.0.0.1:${puerto}/StockSimulator/`;
}

const navegador = await chromium.launch({ channel: 'chrome', headless: true });
try {
  for (const [ancho, alto, escala] of [[1280, 900, 1], [390, 844, 2]]) {
    for (const tema of ['light', 'dark']) {
      const nombre = `${ancho}-${tema === 'light' ? 'claro' : 'oscuro'}`, movil = ancho < 600;
      const ctx = await navegador.newContext({ viewport: { width: ancho, height: alto }, deviceScaleFactor: escala, colorScheme: tema, hasTouch: movil, acceptDownloads: true });
      const p = await ctx.newPage(), errores = [];
      p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errores.push(m.text()); });
      p.on('pageerror', (e) => errores.push(String(e)));
      p.on('requestfailed', (r) => errores.push('petición fallida: ' + r.url()));
      p.on('response', (r) => { if (r.status() >= 400) errores.push(`${r.status()} ${r.url()}`); });

      const FECHA = '.cab-datos .dato-valor';
      const listo = () => p.waitForFunction(() => document.documentElement.dataset.listo, null, { timeout: 60000 });
      const dia = () => p.locator(FECHA).first().textContent();
      const parada = () => p.waitForFunction(() => document.querySelector('#marcha').getAttribute('aria-label') === 'Reproducir', null, { timeout: 90000 });
      const llega = (patron) => p.waitForFunction((r) => new RegExp(r).test(document.querySelector('.cab-datos .dato-valor').textContent), patron, { timeout: 90000 });
      const cambia = (antes) => p.waitForFunction((x) => document.querySelector('.cab-datos .dato-valor').textContent !== x, antes, { timeout: 30000 });
      const foto = async (n) => { await p.waitForTimeout(400); await p.screenshot({ path: join(SALIDA, `${nombre}-${n}.png`) }); };
      const sinDesborde = async (donde) => { const d = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth); ok(d <= 0, `${nombre}: ${donde} sin desplazamiento horizontal (${d} px)`); };
      const vacios = () => p.evaluate(() => [...document.querySelectorAll('main .gr canvas.gr-base')].filter((c) => {
        const r = c.getBoundingClientRect();
        if (r.bottom < 0 || r.top > innerHeight || !c.width) return false;
        const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, vistos = new Set();
        for (let k = 0; k < d.length && vistos.size < 4; k += 4 * 89) vistos.add((d[k] << 16) | (d[k + 1] << 8) | d[k + 2]);
        return vistos.size < 3;
      }).length);

      // Primera visita: arranca sola y enseña la bienvenida.
      await p.goto(url);
      await listo();
      await p.waitForSelector('#bienvenida');
      await llega('año ([7-9]|\\d\\d)');
      ok(await p.locator('.cab-progreso').isVisible(), `${nombre}: arranca sola y enseña el avance (${await dia()})`);
      await foto('1-primera-visita');
      await p.locator('#marcha').click();
      await parada();
      await p.locator('#bienvenida button', { hasText: 'Cerrar' }).click();
      const d0 = await dia();
      await p.locator('#paso-mes').click();
      await cambia(d0);
      await parada();
      ok(true, `${nombre}: pausa y un mes (${d0} → ${await dia()})`);
      await sinDesborde('la primera pantalla');

      // Todas las vistas.
      const vistas = await p.evaluate(() => [...document.querySelectorAll('#navegacion [data-vista]')].map((b) => b.dataset.vista));
      ok(vistas.includes('mercado'), `${nombre}: vistas ${vistas.join(', ')}`);
      for (const v of vistas) {
        if (!(await p.locator(`#navegacion [data-vista="${v}"]`).isVisible())) await p.locator('.nav-mas').click();
        await p.locator(`#navegacion [data-vista="${v}"]`).click();
        await p.waitForTimeout(700);
        ok(await p.evaluate(() => document.getElementById('principal').childElementCount) > 0 && await vacios() === 0, `${nombre}: la vista ${v} pinta`);
        await sinDesborde(`la vista ${v}`);
        await foto(`vista-${v}`);
      }

      // Reglas: el rescate viene encendido; una regla en caliente y una que pide reiniciar.
      await p.locator('#abrir-panel').click();
      await p.locator('#panel-buscar').fill('rescate de la población');
      ok(await p.locator('#p-evolucion-rescate').isChecked(), `${nombre}: el rescate de la población viene encendido`);
      await foto('2-reglas-rescate');
      await p.locator('#panel-buscar').fill('comision');
      await p.locator('[data-clave="mercado.comision"] input.campo').fill('0,002');
      await p.locator('[data-clave="mercado.comision"] input.campo').press('Tab');
      await p.waitForFunction(() => location.hash.includes('int=') && location.hash.includes('mercado.comision'));
      ok(await p.locator('.cab-titulo .etiqueta-aviso').isVisible(), `${nombre}: cambio en caliente anotado en la dirección y marcado`);
      await p.locator('#panel-buscar').fill('empresas');
      await p.locator('[data-clave="mundo.empresas"] input.campo').fill('12');
      await p.locator('[data-clave="mundo.empresas"] input.campo').press('Tab');
      await foto('2-reglas');
      await p.locator('#panel-reiniciar').click();
      await llega('^30 de diciembre del año 5$');
      ok(await p.locator('#banda-rodaje').count() === 1, `${nombre}: los 5 años de rodaje no se enseñan y se avisa`);
      ok(await p.evaluate(() => location.hash.includes('mundo.empresas:12')), `${nombre}: reiniciar con otras reglas`);
      await p.locator('#paso-anio').click();
      await llega('^30 de diciembre del año 6$');
      await parada();

      // Parar en un año.
      if (movil) await p.locator('[aria-controls="mandos-extra"]').click();
      else ok(!(await p.locator('[aria-controls="mandos-extra"]').isVisible()), `${nombre}: sin botón «Más» en escritorio`);
      await p.locator('#velocidad').selectOption('0');
      await p.locator('#mandos-extra input[type="number"]').evaluate((e) => { e.value = 8; });
      await p.locator('#parar').selectOption('dia');
      ok(await p.locator('#marcha').getAttribute('aria-label') === 'Reproducir', `${nombre}: elegir dónde parar no pone la simulación en marcha`);
      await p.locator('#marcha').click();
      await llega('año 8');
      await parada();
      ok(true, `${nombre}: para en el año pedido (${await dia()})`);
      if (movil) { await foto('3-mandos-abiertos'); await p.locator('[aria-controls="mandos-extra"]').click(); }

      // «Atrás» después de cambiar una regla en marcha: cambia de pantalla y no vuelve a empezar.
      const abrir = async (v) => { if (!(await p.locator(`#navegacion [data-vista="${v}"]`).isVisible())) await p.locator('.nav-mas').click(); await p.locator(`#navegacion [data-vista="${v}"]`).click(); await p.waitForTimeout(300); };
      await abrir('estrategias');
      await p.locator('#abrir-panel').click();
      await p.locator('#panel-buscar').fill('comision');
      await p.locator('[data-clave="mercado.comision"] input.campo').fill('0,003');
      await p.locator('[data-clave="mercado.comision"] input.campo').press('Tab');
      await p.waitForFunction(() => location.hash.includes('mercado.comision:0.003'));
      await p.locator('.dialogo button[aria-label="Cerrar"]').click();
      await abrir('banca');
      const antesDeAtras = await dia();
      for (const v of ['estrategias', '']) {
        await p.goBack();
        await p.waitForTimeout(600);
        ok(await dia() === antesDeAtras && (!v || await p.locator(`#navegacion [data-vista="${v}"]`).getAttribute('aria-current') === 'page') && await p.evaluate(() => location.hash.includes('mercado.comision:0.003')), `${nombre}: «Atrás» tras cambiar una regla no reinicia la simulación`);
      }

      // Un inversor arruinado: no tiene cartera ni genes, y su ficha tiene que salir igual.
      await abrir('inversor');
      await p.locator('button', { hasText: 'El último arruinado' }).click();
      await p.waitForFunction(() => [...document.querySelectorAll('main h2, main h3')].some((t) => t.textContent.includes('Familia')) || document.querySelector('.aviso-flotante')?.textContent.includes('arruinado nadie'), null, { timeout: 15000 });
      ok(await p.evaluate(() => [...document.querySelectorAll('main h2, main h3')].some((t) => t.textContent.includes('Familia'))), `${nombre}: la ficha de un inversor arruinado sale entera`);
      await foto('6-arruinado');

      // Guardar y cargar, exportar.
      const guardado = await dia();
      await p.locator('#abrir-archivos').click();
      await foto('4-archivos');
      const [bolsa] = await Promise.all([p.waitForEvent('download'), p.locator('#guardar-archivo').click()]);
      const ruta = join(tmp, `${nombre}.bolsa`);
      await bolsa.saveAs(ruta);
      ok(statSync(ruta).size > 10000, `${nombre}: ${bolsa.suggestedFilename()} (${statSync(ruta).size} bytes)`);
      const [csv] = await Promise.all([p.waitForEvent('download'), p.locator('[data-exportar="indices"]').click()]);
      await csv.saveAs(join(tmp, `${nombre}.csv`));
      ok(/;/.test(readFileSync(join(tmp, `${nombre}.csv`), 'utf8').split('\n')[1]), `${nombre}: CSV de índices`);
      await p.locator('#guardar-aqui').click();
      await p.waitForSelector('.aviso-flotante:has-text("Guardada en este navegador")');
      await p.locator('.dialogo button[aria-label="Cerrar"]').click();
      await p.locator('#paso-mes').click();
      await cambia(guardado);
      await parada();
      await p.locator('#abrir-archivos').click();
      await p.locator('#cargar-fichero').setInputFiles(ruta);
      await llega(`^${guardado}$`);
      ok(true, `${nombre}: cargar el archivo vuelve a ${guardado}`);
      ok(await p.evaluate(() => location.hash.includes('mundo.empresas:12') && location.hash.includes('mercado.comision:0.003')) && await p.locator('.cab-titulo .etiqueta-aviso').isVisible(), `${nombre}: el archivo cargado conserva sus reglas en el enlace`);
      await p.locator('#paso-mes').click();
      await cambia(guardado);
      await parada();
      await p.locator('#abrir-archivos').click();
      await p.locator('#continuar').click();
      await llega(`^${guardado}$`);
      ok(true, `${nombre}: «continuar donde lo dejé»`);

      // Tema, teclado y enlace compartido.
      const fondo = () => p.evaluate(() => getComputedStyle(document.body).backgroundColor);
      await p.locator('#tema').click(); const claro = await fondo();
      await p.locator('#tema').click(); const oscuro = await fondo();
      await p.locator('#tema').click();
      ok(claro === 'rgb(246, 246, 243)' && oscuro === 'rgb(13, 13, 13)', `${nombre}: el conmutador de tema manda sobre el del sistema`);
      await p.evaluate(() => document.activeElement.blur());
      await p.keyboard.press('Space');
      await p.waitForFunction(() => document.querySelector('#marcha').getAttribute('aria-label') === 'Pausar');
      await p.keyboard.press('Space');
      await parada();
      ok(true, `${nombre}: la barra espaciadora reproduce y pausa`);
      await p.goto('about:blank');
      await p.goto(`${url}#semilla=11&p=mundo.inversores:200&dia=300&rodaje=1&vista=mercado`);
      await listo();
      await llega('año 2');
      await parada();
      ok(await p.locator('#semilla').inputValue() === '11', `${nombre}: el enlace abre la misma pantalla (${await dia()})`);
      await foto('5-enlace');

      ok(errores.length === 0, `${nombre}: consola sin errores ${errores.length ? JSON.stringify(errores.slice(0, 4)) : ''}`);
      await ctx.close();
    }
  }
} finally {
  await navegador.close();
  servidor?.kill();
  if (servidor) unlinkSync(join(tmp, 'StockSimulator'));        // primero el enlace: nunca se borra a través de él
  rmSync(tmp, { recursive: true, force: true });
}
console.log(fallos.length ? `\n${fallos.length} fallos` : `\nTodo bien. Capturas en ${SALIDA}`);
process.exit(fallos.length ? 1 : 0);
