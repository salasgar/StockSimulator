// La gráfica de «¿depende de los tipos?» (experimento 14): ventaja de endeudarse frente a lo que cuesta el préstamo, un panel por situación.
//   node experimentos/14-apalancamiento/grafica-tipos.mjs        → escribe grafica-tipos.svg en esta carpeta
// Lee tipos-mas-bolsas/resultados.json y, si existe, tipos-escalera/resultados.json (sus puntos se añaden a los paneles).
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const AQUI = dirname(fileURLToPath(import.meta.url)), leer = (f) => (existsSync(join(AQUI, f)) ? JSON.parse(readFileSync(join(AQUI, f), 'utf8')).analisis : null);
const mas = leer('tipos-mas-bolsas/resultados.json'), esc = leer('tipos-escalera/resultados.json');
const coma = (x, d = 1) => x.toFixed(d).replace('.', ',').replace(/^-/, '−'), conSigno = (x, d) => (x > 0 ? '+' : '') + coma(x, d);
const esc_ = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

/** Un punto: coste en %, ventaja y su intervalo en puntos al año. */
const punto = (coste, v, extra = {}) => ({ x: coste * 100, y: v[0] * 100, lo: v[1] * 100, hi: v[2] * 100, ...extra });
const PANELES = [
  { nombre: 'Poco crédito, todos pueden endeudarse', tope: 'El banco presta, como mucho, el 3 % de la bolsa', color: '#257de0', ids: ['m.FT.barato', 'm.FT.caro'], dep: 'FT' },
  { nombre: 'Mucho crédito, hasta 2 veces lo que se tiene', tope: 'El banco presta, como mucho, el 50 % de la bolsa', color: '#f47230', ids: ['m.T2r.barato', 'm.T2r.caro'], dep: 'T2r' },
  { nombre: 'Mucho crédito, hasta 5 veces (hay burbujas)', tope: 'El banco presta, como mucho, el 50 % de la bolsa', color: '#00b894', ids: ['m.T5.barato', 'm.T5.caro'], dep: 'T5' },
].map((p) => ({ ...p, puntos: p.ids.map((id) => punto(mas.coste[id], mas.compensa[id].ventaja, { serie: 'repeticion' })) }));
if (esc) {      // la escalera, si ya está: el préstamo con la economía igual (d.*) y todos los tipos (t.*), en el panel de poco crédito; r.* en el de mucho crédito
  for (const id of Object.keys(esc.brazos)) { const b = esc.brazos[id], p = punto(b.coste, b.ventaja, { serie: id[0] }); (id.startsWith('r.') ? PANELES[1] : PANELES[0]).puntos.push(p); }
}

const W = 1120, H = 488, M = { top: 158, left: 58, right: 18, bottom: 96 }, GAP = 64, pw = (W - M.left - M.right - 2 * GAP) / 3, ph = H - M.top - M.bottom;
const INK = '#191919', INK2 = '#666666', GRID = '#e7e7e7', BASE = '#a0a0a0', FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
const xs = PANELES.flatMap((p) => p.puntos.map((q) => q.x)), x0 = Math.floor(Math.min(...xs) - 0.4), x1 = Math.ceil(Math.max(...xs, 7) + 0.3);
const ticks = (a, b) => { const r = b - a, paso = [0.1, 0.2, 0.25, 0.5, 1, 2, 5].find((s) => r / s <= 6), l = []; for (let t = Math.ceil(a / paso) * paso; t <= b + 1e-9; t += paso) l.push(Number(t.toFixed(3))); return l; };
let svg = '';
const t = (x, y, s, o = {}) => `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" font-size="${o.size || 13}" fill="${o.fill || INK2}"${o.anchor ? ` text-anchor="${o.anchor}"` : ''}${o.weight ? ` font-weight="${o.weight}"` : ''}>${esc_(s)}</text>`;

svg += t(M.left, 34, 'Con el préstamo más barato, endeudarse rinde algo más; solo con poco crédito llega a compensar', { size: 20, fill: INK, weight: 600 });
svg += t(M.left, 58, 'Ventaja de endeudarse (lo que gana al año quien quiere deuda menos lo que gana uno igual sin ella), según lo que cuesta el préstamo.', { size: 14 });
svg += t(M.left, 78, 'Cada panel tiene su propia escala vertical. Simulador, modelo 5, experimento 14: 24 bolsas de 25 años por punto.', { size: 14 });

PANELES.forEach((p, k) => {
  const ox = M.left + k * (pw + GAP), oy = M.top, ys = p.puntos.flatMap((q) => [q.lo, q.hi]).concat(0), ya = Math.min(...ys), yb = Math.max(...ys), pad = (yb - ya) * 0.12, y0 = ya - pad, y1 = yb + pad;
  const X = (v) => ox + (v - x0) / (x1 - x0) * pw, Y = (v) => oy + ph - (v - y0) / (y1 - y0) * ph;
  const d = mas.depende[p.dep], dif = d.baratoMenosCaro.map((v) => v * 100);
  svg += t(ox, oy - 48, p.nombre, { size: 15, fill: INK, weight: 600 });
  svg += t(ox, oy - 30, p.tope, { size: 12.5, fill: INK });
  const dd = Math.abs(dif[2] - dif[1]) > 2 ? 1 : 2;
  svg += t(ox, oy - 12, `Del préstamo caro al barato: ${conSigno(dif[0], dd)} puntos (${coma(dif[1], dd)} a ${coma(dif[2], dd)})`, { size: 12.5 });
  const ty = ticks(y0, y1), dy = ty.some((v) => !Number.isInteger(v)) ? 1 : 0;
  for (const v of ty) { svg += `<line x1="${ox}" x2="${ox + pw}" y1="${Y(v)}" y2="${Y(v)}" stroke="${v === 0 ? BASE : GRID}" stroke-width="${v === 0 ? 1.5 : 1}"/>`; svg += t(ox - 6, Y(v) + 4, (v === 0 ? '0' : conSigno(v, dy)), { anchor: 'end', size: 12 }); }
  for (const v of ticks(x0, x1)) if (Number.isInteger(v)) svg += t(X(v), oy + ph + 18, `${v} %`, { anchor: 'middle', size: 12 });
  svg += `<line x1="${ox}" x2="${ox + pw}" y1="${oy + ph}" y2="${oy + ph}" stroke="${BASE}"/>`;
  svg += `<text transform="translate(${(ox - 46).toFixed(1)} ${(oy + ph / 2).toFixed(1)}) rotate(-90)" text-anchor="middle" font-size="12" fill="${INK2}">Ventaja, en puntos al año</text>`;
  const rep = p.puntos.filter((q) => q.serie === 'repeticion').sort((a, b) => a.x - b.x);
  svg += `<line x1="${X(rep[0].x)}" y1="${Y(rep[0].y)}" x2="${X(rep[1].x)}" y2="${Y(rep[1].y)}" stroke="${p.color}" stroke-width="2"/>`;
  if (p.dep === 'FT' && !esc) {      // la recta alargada hasta el 0: no estaba prevista
    const [a, b] = rep, xc = b.x + (b.x - a.x) * b.y / (a.y - b.y);
    svg += `<line x1="${X(b.x)}" y1="${Y(b.y)}" x2="${X(xc)}" y2="${Y(0)}" stroke="${p.color}" stroke-width="2" stroke-dasharray="4 4"/>`;
    svg += `<circle cx="${X(xc)}" cy="${Y(0)}" r="3.5" fill="#fff" stroke="${p.color}" stroke-width="2"/>`;
    svg += t(X(xc) + 9, Y(0) - 36, `≈ ${coma(xc)} %`, { size: 12.5, fill: INK, weight: 600 }) + t(X(xc) + 9, Y(0) - 22, 'recta alargada', { size: 11.5 }) + t(X(xc) + 9, Y(0) - 8, '(no previsto)', { size: 11.5 });
  }
  for (const q of p.puntos) {
    const c = q.serie === 'repeticion' ? p.color : q.serie === 't' ? '#6a4ce2' : '#008a17';
    svg += `<line x1="${X(q.x)}" x2="${X(q.x)}" y1="${Y(q.lo)}" y2="${Y(q.hi)}" stroke="${c}" stroke-width="2" stroke-linecap="round"/>`;
    svg += `<circle cx="${X(q.x)}" cy="${Y(q.y)}" r="5" fill="${c}" stroke="#fff" stroke-width="2"/>`;
  }
  for (const [i, q] of rep.entries()) {
    svg += t(X(q.x) + 10, Y(q.y) + (i === 0 ? -8 : 4), conSigno(q.y, Math.abs(q.y) < 1 ? 2 : 1), { size: 13, fill: INK, weight: 600 });
    svg += t(X(q.x), oy + ph + 36, i === 0 ? 'dinero barato' : 'dinero caro', { anchor: 'middle', size: 11.5 });
  }
});
svg += t(M.left + (W - M.left - M.right) / 2, H - 38, 'Lo que cuesta el préstamo para comprar acciones: tipo oficial medio + 2,5 puntos', { anchor: 'middle', size: 13 });
svg += t(M.left, H - 12, 'Punto: media de las 24 bolsas. Barra: intervalo del 95 %. Línea gris marcada: 0, igual que sin deuda. Dinero barato y caro: el banco central 2 puntos por debajo y por encima de su regla.', { size: 11.5 });

const fuera = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" font-family='${FONT}'>\n<rect width="${W}" height="${H}" fill="#ffffff"/>\n${svg}\n</svg>\n`;
writeFileSync(join(AQUI, 'grafica-tipos.svg'), fuera);
console.log(`grafica-tipos.svg: ${fuera.length} bytes${esc ? ', con la escalera' : ''}`);
