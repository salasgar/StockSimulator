// La gráfica de «¿a qué coste del préstamo deja de compensar endeudarse?» (experimento 14): ventaja de endeudarse frente a lo que cuesta el préstamo.
//   node experimentos/14-apalancamiento/grafica-tipos.mjs        → escribe grafica-tipos.svg en esta carpeta
// Lee tipos-mas-bolsas/, tipos-escalera/ y pocos-endeudados/resultados.json. Cuatro paneles, la misma escala horizontal y cada uno su escala vertical.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const AQUI = dirname(fileURLToPath(import.meta.url)), leer = (f) => JSON.parse(readFileSync(join(AQUI, f, 'resultados.json'), 'utf8')).analisis;
const mas = leer('tipos-mas-bolsas'), esc = leer('tipos-escalera'), poc = leer('pocos-endeudados');
const coma = (x, d = 1) => x.toFixed(d).replace('.', ',').replace(/^-/, '−'), conSigno = (x, d) => (x > 0 ? '+' : '') + coma(x, d);
const esc_ = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

/** Un punto: coste en %, ventaja y su intervalo en puntos al año. */
const punto = (coste, v) => ({ x: coste * 100, y: v[0] * 100, lo: v[1] * 100, hi: v[2] * 100 });
const de = (r, ids) => ids.map((id) => punto(r.brazos[id].coste, r.brazos[id].ventaja)), anterior = (ids) => ids.map((id) => punto(mas.coste[id], mas.compensa[id].ventaja));
const AZUL = '#257de0', NARANJA = '#f47230', VERDE = '#00b894';
const SERIES = [
  { color: AZUL, nombre: 'Sube lo que el banco cobra encima del tipo oficial' },
  { color: NARANJA, nombre: 'Suben los tipos del banco central' },
  { color: VERDE, nombre: 'Tanda anterior, con otras 24 bolsas' },
];
/** Cada línea: sus puntos en orden y, si se calculó, dónde cruza el 0 (en %). */
const linea = (color, puntos, cruce) => ({ color, puntos, cruce: cruce && Number.isFinite(cruce[0]) ? { x: cruce[0] * 100, lo: cruce[1] * 100, hi: cruce[2] } : null });
const PANELES = [
  { nombre: 'Poco crédito, la mitad quiere deuda', tope: 'El banco presta, como mucho, el 3 % de la bolsa · 24 bolsas de 25 años', lineas: [
    linea(AZUL, de(esc, esc.escaleras.prestamo.brazos), esc.escaleras.prestamo.cruce),
    linea(NARANJA, de(esc, esc.escaleras.tipos.brazos), esc.escaleras.tipos.cruce),
    linea(VERDE, anterior(['m.FT.barato', 'm.FT.caro'])),
  ] },
  { nombre: 'Poco crédito, solo el 5 % quiere deuda', tope: 'El banco presta, como mucho, el 3 % de la bolsa · 16 bolsas de 200 años', lineas: [
    linea(AZUL, de(poc, poc.escaleras.prestamo.brazos), poc.escaleras.prestamo.cruce),
  ] },
  { nombre: 'Mucho crédito, hasta 2 veces lo que se tiene', tope: 'Hasta el 50 % de la bolsa, tras la preparación · 24 bolsas de 25 años', lineas: [
    linea(AZUL, de(esc, ['r.m0', 'r.m25'])),
    linea(NARANJA, de(esc, ['r.s-4m0', 'r.m0'])),
    linea(VERDE, anterior(['m.T2r.barato', 'm.T2r.caro'])),
  ] },
  { nombre: 'Mucho crédito, hasta 5 veces', tope: 'Hasta el 50 % de la bolsa, desde el primer día · hay burbuja en 25 de las 48 bolsas', lineas: [
    linea(VERDE, anterior(['m.T5.barato', 'm.T5.caro'])),
  ] },
];

const W = 1120, M = { top: 168, left: 62, right: 22 }, GAPX = 76, ph = 230, ROW = ph + 112, H = M.top + 2 * ROW - 30, pw = (W - M.left - M.right - GAPX) / 2;
const INK = '#191919', INK2 = '#666666', GRID = '#e7e7e7', BASE = '#a0a0a0', FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
const x0 = 0, x1 = 19;
const ticks = (a, b) => { const r = b - a, paso = [0.1, 0.2, 0.25, 0.5, 1, 2, 5].find((s) => r / s <= 6), l = []; for (let t = Math.ceil(a / paso) * paso; t <= b + 1e-9; t += paso) l.push(Number(t.toFixed(3))); return l; };
let svg = '';
const t = (x, y, s, o = {}) => `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" font-size="${o.size || 13}" fill="${o.fill || INK2}"${o.anchor ? ` text-anchor="${o.anchor}"` : ''}${o.weight ? ` font-weight="${o.weight}"` : ''}>${esc_(s)}</text>`;

svg += t(M.left, 34, 'Con poco crédito, endeudarse compensa hasta un préstamo del 7 al 11 %; con mucho, nunca', { size: 20, fill: INK, weight: 600 });
svg += t(M.left, 58, 'Ventaja de endeudarse (lo que gana al año quien quiere deuda menos lo que gana uno igual sin ella), según lo que cuesta el préstamo.', { size: 14 });
svg += t(M.left, 78, 'Cada panel tiene su propia escala vertical. Simulador, modelo 5, experimento 14.', { size: 14 });
SERIES.forEach((s, i) => {      // la leyenda, en una fila
  const lx = M.left + [0, 360, 610][i];
  svg += `<line x1="${lx}" x2="${lx + 22}" y1="104" y2="104" stroke="${s.color}" stroke-width="2"/><circle cx="${lx + 11}" cy="104" r="5" fill="${s.color}" stroke="#fff" stroke-width="2"/>`;
  svg += t(lx + 30, 108, s.nombre, { size: 12.5, fill: INK });
});

PANELES.forEach((p, k) => {
  const ox = M.left + (k % 2) * (pw + GAPX), oy = M.top + Math.floor(k / 2) * ROW, todos = p.lineas.flatMap((l) => l.puntos);
  const ys = todos.flatMap((q) => [q.lo, q.hi]).concat(0), ya = Math.min(...ys), yb = Math.max(...ys), pad = (yb - ya) * 0.1, y0 = ya - pad, y1 = yb + pad;
  const X = (v) => ox + (v - x0) / (x1 - x0) * pw, Y = (v) => oy + ph - (v - y0) / (y1 - y0) * ph;
  svg += t(ox, oy - 30, p.nombre, { size: 15, fill: INK, weight: 600 });
  svg += t(ox, oy - 12, p.tope, { size: 12.5 });
  const ty = ticks(y0, y1), dy = ty.some((v) => !Number.isInteger(v)) ? (ty.some((v) => !Number.isInteger(v * 10)) ? 2 : 1) : 0;
  for (const v of ty) { svg += `<line x1="${ox}" x2="${ox + pw}" y1="${Y(v)}" y2="${Y(v)}" stroke="${v === 0 ? BASE : GRID}" stroke-width="${v === 0 ? 1.5 : 1}"/>`; svg += t(ox - 6, Y(v) + 4, (v === 0 ? '0' : conSigno(v, dy)), { anchor: 'end', size: 12 }); }
  for (let v = 0; v <= 18; v += 2) svg += t(X(v), oy + ph + 18, `${v} %`, { anchor: 'middle', size: 12 });
  svg += `<line x1="${ox}" x2="${ox + pw}" y1="${oy + ph}" y2="${oy + ph}" stroke="${BASE}"/>`;
  svg += `<text transform="translate(${(ox - 48).toFixed(1)} ${(oy + ph / 2).toFixed(1)}) rotate(-90)" text-anchor="middle" font-size="12" fill="${INK2}">Ventaja, en puntos al año</text>`;
  for (const l of p.lineas) {
    const q = l.puntos.slice().sort((a, b) => a.x - b.x);
    svg += `<polyline points="${q.map((r) => `${X(r.x).toFixed(1)},${Y(r.y).toFixed(1)}`).join(' ')}" fill="none" stroke="${l.color}" stroke-width="2"/>`;
  }
  for (const l of p.lineas) for (const q of l.puntos) {
    svg += `<line x1="${X(q.x)}" x2="${X(q.x)}" y1="${Y(q.lo)}" y2="${Y(q.hi)}" stroke="${l.color}" stroke-width="2" stroke-linecap="round"/>`;
    svg += `<circle cx="${X(q.x)}" cy="${Y(q.y)}" r="5" fill="${l.color}" stroke="#fff" stroke-width="2"/>`;
  }
  const cruces = p.lineas.filter((l) => l.cruce);      // dónde cruza el 0, con su intervalo: el círculo sobre el 0 y el texto arriba a la derecha
  if (cruces.length) svg += t(ox + pw - 4, oy + 14, 'Deja de compensar (○) con el préstamo al', { size: 12.5, fill: INK, anchor: 'end' });
  cruces.forEach((l, i) => {
    const c = l.cruce, hi = Number.isFinite(c.hi) ? c.hi * 100 : null, yl = oy + 34 + 18 * i;
    svg += `<circle cx="${X(c.x)}" cy="${Y(0)}" r="4.5" fill="#fff" stroke="${l.color}" stroke-width="2.5"/>`;
    const txt = `${coma(c.x)} % (${coma(c.lo)} a ${hi === null ? 'más de ' + coma(Math.max(...l.puntos.map((r) => r.x))) : coma(hi)} %)`;
    svg += t(ox + pw - 4, yl, txt, { size: 12.5, fill: INK, weight: 600, anchor: 'end' });
    svg += `<line x1="${ox + pw - 4 - txt.length * 7.1 - 22}" x2="${ox + pw - 4 - txt.length * 7.1 - 6}" y1="${yl - 4}" y2="${yl - 4}" stroke="${l.color}" stroke-width="3"/>`;
  });
});
svg += t(M.left, H - 34, 'Lo que cuesta el préstamo para comprar acciones: el tipo oficial medio más lo que cobra el banco encima (de fábrica, 2,5 puntos).', { size: 12.5 });
svg += t(M.left, H - 14, 'Punto: media de las bolsas. Barra: intervalo del 95 %. Línea gris marcada: 0, igual que sin deuda. Tanda anterior: el banco central 2 puntos por debajo y por encima de su regla.', { size: 12.5 });

const fuera = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" font-family='${FONT}'>\n<rect width="${W}" height="${H}" fill="#ffffff"/>\n${svg}\n</svg>\n`;
writeFileSync(join(AQUI, 'grafica-tipos.svg'), fuera);
console.log(`grafica-tipos.svg: ${fuera.length} bytes, ${W}×${H}`);
