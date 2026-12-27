// Humo de la biblioteca de gráficas: abre demo-graficas.html en Chrome (sin ventana) a 1280 y 390 px, en claro y en
// oscuro; falla si hay errores de consola o lienzos vacíos; prueba teclado, rueda, grupo, tabla, PNG y tema; mide el
// dibujo de 50 000 puntos y guarda capturas para mirarlas.
//   node tests/navegador/graficas.humo.mjs [--salida carpeta]      (por defecto tests/navegador/capturas/, fuera de git)
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const i = process.argv.indexOf('--salida');
const SALIDA = resolve(i > 0 ? process.argv[i + 1] : join(RAIZ, 'tests/navegador/capturas'));
mkdirSync(SALIDA, { recursive: true });

const fallos = [];
const ok = (cond, texto) => { console.log(`${cond ? 'bien ' : 'FALLA'} · ${texto}`); if (!cond) fallos.push(texto); };

const servidor = spawn('python3', [join(RAIZ, 'laboratorio/servir.py'), '0'], { stdio: ['ignore', 'pipe', 'inherit'] });
const url = await new Promise((res, rej) => {
  servidor.stdout.once('data', d => res(String(d).trim()));
  servidor.once('error', rej);
  setTimeout(() => rej(new Error('el servidor no arranca')), 10000);
});

const navegador = await chromium.launch({ channel: 'chrome', headless: true });
try {
  for (const [ancho, alto, escala] of [[1280, 900, 1], [390, 844, 2]]) {
    for (const tema of ['light', 'dark']) {
      const nombre = `${ancho}-${tema === 'light' ? 'claro' : 'oscuro'}`;
      const ctx = await navegador.newContext({ viewport: { width: ancho, height: alto }, deviceScaleFactor: escala, colorScheme: tema });
      const pagina = await ctx.newPage();
      const errores = [];
      pagina.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errores.push(m.text()); });
      pagina.on('pageerror', e => errores.push(String(e)));
      await pagina.goto(url + 'demo-graficas.html');
      await pagina.waitForFunction(() => window.demo?.listo, null, { timeout: 15000 });
      // Recorrer la página para que todas las gráficas entren a la vista y se dibujen.
      await pagina.evaluate(async () => {
        for (let y = 0; y < document.body.scrollHeight; y += 400) { window.scrollTo(0, y); await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); }
        window.scrollTo(0, 0); await new Promise(r => setTimeout(r, 100));
      });
      const vacios = await pagina.evaluate(() => [...document.querySelectorAll('.gr canvas.gr-base, canvas.gr-mini')].filter(c => {
        const g = c.getContext('2d'), d = g.getImageData(0, 0, c.width, c.height).data, vistos = new Set();
        for (let k = 0, salto = d.length > 400000 ? 4 * 97 : 4; k < d.length && vistos.size < 4; k += salto) vistos.add((d[k] << 16) | (d[k + 1] << 8) | d[k + 2]);
        return vistos.size < 3;
      }).map(c => c.closest('[id]')?.id ?? c.className));
      ok(vacios.length === 0, `${nombre}: ningún lienzo vacío ${vacios.length ? '(' + vacios.join(', ') + ')' : ''}`);
      const desbordes = await pagina.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      ok(desbordes <= 0, `${nombre}: sin desplazamiento horizontal (${desbordes} px)`);
      await pagina.screenshot({ path: join(SALIDA, `demo-${nombre}.png`), fullPage: true });
      if (ancho < 600) {
        for (const id of ['g-indice', 'g-velas', 'g-apilada', 'g-mapa', 'g-dispersion', 'g-calor', 'g-histograma', 'g-arbol', 't-mini']) {
          await pagina.locator('#' + id).screenshot({ path: join(SALIDA, `${nombre}-${id}.png`) });
        }
      }

      if (ancho === 1280 && tema === 'light') {
        const zona = pagina.locator('#g-indice .gr-zona');
        await zona.focus();
        await pagina.keyboard.press('ArrowLeft');
        await pagina.waitForTimeout(50);
        const rotulo = await pagina.locator('#g-indice .gr-rotulo').textContent();
        ok(/año/.test(rotulo ?? '') && /Índice/.test(rotulo ?? ''), `teclado: el rótulo dice la fecha y el índice («${(rotulo ?? '').slice(0, 60)}…»)`);
        const antes = await pagina.evaluate(() => window.demo.gIndice.rango());
        const caja = await zona.boundingBox();
        await pagina.mouse.move(caja.x + caja.width / 2, caja.y + caja.height / 3);
        for (let k = 0; k < 5; k++) await pagina.mouse.wheel(0, -200);
        await pagina.waitForTimeout(150);
        const despues = await pagina.evaluate(() => window.demo.gIndice.rango());
        ok(despues[1] - despues[0] < antes[1] - antes[0], `rueda: acerca (${Math.round(antes[1] - antes[0])} → ${Math.round(despues[1] - despues[0])} sesiones)`);
        const velas = await pagina.evaluate(() => window.demo.gVelas.rango());
        ok(Math.abs(velas[0] - despues[0]) < 6 && Math.abs(velas[1] - despues[1]) < 6, 'grupo: las velas siguen el zoom del índice');
        await pagina.mouse.move(caja.x + caja.width * 0.6, caja.y + caja.height / 3);
        await pagina.mouse.down(); await pagina.mouse.move(caja.x + caja.width * 0.3, caja.y + caja.height / 3, { steps: 5 }); await pagina.mouse.up();
        const arrastrado = await pagina.evaluate(() => window.demo.gIndice.rango());
        ok(arrastrado[0] > despues[0], 'arrastre: desplaza hacia delante');
        await pagina.mouse.move(caja.x + caja.width * 0.5, caja.y + caja.height / 4);
        await pagina.waitForTimeout(80);
        await pagina.locator('#g-indice').screenshot({ path: join(SALIDA, 'indice-zoom-cursor.png') });
        await pagina.locator('#g-indice .gr-boton', { hasText: 'Tabla' }).click();
        const filas = await pagina.locator('#g-indice .gr-tabla tbody tr').count();
        ok(filas > 10, `tabla: ${filas} filas`);
        const png = await pagina.evaluate(async () => (await window.demo.gIndice.png()).size);
        ok(png > 5000, `PNG: ${png} bytes`);
        await pagina.locator('#mandos-indice button[data-escala="porcentaje"]').click();
        await pagina.locator('#mandos-apilada button[data-modo="100"]').click();
        await pagina.waitForTimeout(100);
        await pagina.locator('#g-apilada').screenshot({ path: join(SALIDA, 'apilada-100.png') });
        await pagina.locator('#g-indice').screenshot({ path: join(SALIDA, 'indice-porcentaje.png') });
        const r = await pagina.evaluate(() => window.demo.medirRendimiento());
        console.log(`       50 400 puntos: mediana ${r.mediana.toFixed(1)} ms, p90 ${r.p90.toFixed(1)} ms, máx ${r.max.toFixed(1)} ms por dibujo`);
        ok(r.p90 < 16, `rendimiento: el 90 % de los dibujos de 50 000 puntos cabe en un fotograma (${r.p90.toFixed(1)} ms)`);
        await pagina.locator('#tema').click();
        await pagina.waitForTimeout(150);
        const fondo = await pagina.evaluate(() => getComputedStyle(document.querySelector('.gr')).backgroundColor);
        ok(fondo === 'rgb(26, 26, 25)', `conmutador de tema: oscuro (${fondo})`);
        await pagina.locator('#g-velas').screenshot({ path: join(SALIDA, 'velas-tras-cambiar-a-oscuro.png') });
      }
      ok(errores.length === 0, `${nombre}: consola sin errores ${errores.length ? JSON.stringify(errores.slice(0, 3)) : ''}`);
      await ctx.close();
    }
  }
} finally {
  await navegador.close();
  servidor.kill();
}
console.log(fallos.length ? `\n${fallos.length} fallos` : `\nTodo bien. Capturas en ${SALIDA}`);
process.exit(fallos.length ? 1 : 0);
