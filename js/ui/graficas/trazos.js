// Trazado de cada tipo de serie en un panel. Cada función recibe:
//   ctx, s (serie normalizada), v (vista: { aX, desde, hasta, area, anchoPunto }), aY (valor → píxel), tv (transforma
//   el valor: identidad, o variación desde la base en la escala «porcentaje»), tema.
// Especificaciones (skill dataviz): líneas de 2 px con uniones redondas; áreas como velo del 10 %; barras de 24 px
// como mucho con el extremo de dato redondeado 4 px; separación de 1-2 px del color del fondo entre rellenos que se tocan.
import { reducirMinMax, tramoVisible } from './escalas.js';
import { conAlfa } from './lienzo.js';

/** Recorre los puntos [i0, i1] (reducidos si hay muchos) y construye un path que se corta en los NaN. */
function camino(ctx, xs, ys, i0, i1, v, aY, tv, mover = true) {
  const n = i1 - i0 + 1;
  const idx = n > 2 * v.area.w ? reducirMinMax(xs, ys, i0, i1, x => v.aX(x)) : null;
  let abajo = !mover, cuenta = 0, ux = 0, uy = 0, primero = null, ultimo = null;
  const total = idx ? idx.length : n;
  for (let k = 0; k < total; k++) {
    const i = idx ? idx[k] : i0 + k;
    const py = aY(tv(ys[i]));
    if (!(py === py)) {
      if (abajo && cuenta === 1) ctx.lineTo(ux + 0.01, uy);   // punto suelto: el cabo redondo lo hace visible
      abajo = false; cuenta = 0;
      continue;
    }
    const px = v.aX(xs[i]);
    if (abajo) ctx.lineTo(px, py); else { ctx.moveTo(px, py); abajo = true; }
    cuenta++; ux = px; uy = py;
    primero ??= [px, py]; ultimo = [px, py];
  }
  if (abajo && cuenta === 1) ctx.lineTo(ux + 0.01, uy);
  return { primero, ultimo };
}

export function linea(ctx, s, v, aY, tv) {
  const [i0, i1] = tramoVisible(s.x, v.desde, v.hasta);
  if (i1 < i0) return;
  ctx.save();
  ctx.lineWidth = s.grosor ?? 2;
  ctx.lineJoin = ctx.lineCap = 'round';
  ctx.strokeStyle = s.color;
  if (s.discontinua) ctx.setLineDash([6, 4]);
  ctx.beginPath();
  camino(ctx, s.x, s.y, i0, i1, v, aY, tv);
  ctx.stroke();
  ctx.restore();
}

/** Área desde la base (0, o el borde inferior en log) hasta la serie: velo del 10 % y línea de 2 px. */
export function area(ctx, s, v, aY, tv, tema, baseY) {
  const [i0, i1] = tramoVisible(s.x, v.desde, v.hasta);
  if (i1 < i0) return;
  // Relleno por tramos sin NaN.
  ctx.save();
  ctx.fillStyle = conAlfa(s.color, 0.12);
  let i = i0;
  while (i <= i1) {
    while (i <= i1 && !(aY(tv(s.y[i])) === aY(tv(s.y[i])))) i++;
    let j = i;
    while (j + 1 <= i1 && aY(tv(s.y[j + 1])) === aY(tv(s.y[j + 1]))) j++;
    if (i <= i1) {
      ctx.beginPath();
      const { primero, ultimo } = camino(ctx, s.x, s.y, i, j, v, aY, tv);
      if (primero) {
        ctx.lineTo(ultimo[0], baseY); ctx.lineTo(primero[0], baseY); ctx.closePath(); ctx.fill();
      }
    }
    i = j + 1;
  }
  ctx.restore();
  linea(ctx, s, v, aY, tv);
}

/** Capa de una apilada: entre s.y0 (abajo) y s.y1 (arriba), ya acumuladas. Separación de 1 px del color del fondo. */
export function apilada(ctx, s, v, aY, tv, tema) {
  const [i0, i1] = tramoVisible(s.x, v.desde, v.hasta);
  if (i1 < i0) return;
  if (s.barras) {   // la misma pila, en columnas (datos por años, no una serie continua)
    const sep = v.anchoPunto(s), ancho = Math.min(24, Math.max(1, sep - Math.max(1, Math.min(2, sep * 0.2))));
    ctx.save();
    ctx.fillStyle = s.color;
    for (let i = i0; i <= i1; i++) {
      const a = aY(s.y1[i]), b = aY(s.y0[i]);
      if (!(a === a) || !(b === b) || b - a < 0.5) continue;
      ctx.fillRect(v.aX(s.x[i]) - ancho / 2, a, ancho, b - a - (b - a > 3 ? 1 : 0));
    }
    ctx.restore();
    return;
  }
  const paso = Math.max(1, Math.floor((i1 - i0 + 1) / Math.max(1, v.area.w)));
  const pts = [];
  for (let i = i0; i <= i1; i += paso) pts.push(i);
  if (pts[pts.length - 1] !== i1) pts.push(i1);
  ctx.save();
  ctx.fillStyle = s.color;
  ctx.beginPath();
  let abierto = false;
  for (const i of pts) {
    const py = aY(s.y1[i]);
    if (!(py === py)) continue;
    const px = v.aX(s.x[i]);
    if (abierto) ctx.lineTo(px, py); else { ctx.moveTo(px, py); abierto = true; }
  }
  for (let k = pts.length - 1; k >= 0; k--) {
    const i = pts[k], py = aY(s.y0[i]);
    if (py === py) ctx.lineTo(v.aX(s.x[i]), py);
  }
  ctx.closePath();
  ctx.fill();
  // Separación: el borde de arriba, en el color del fondo.
  ctx.strokeStyle = tema.fondo;
  ctx.lineWidth = 1;
  ctx.beginPath();
  abierto = false;
  for (const i of pts) {
    const py = aY(s.y1[i]);
    if (!(py === py)) continue;
    const px = v.aX(s.x[i]);
    if (abierto) ctx.lineTo(px, py); else { ctx.moveTo(px, py); abierto = true; }
  }
  ctx.stroke();
  ctx.restore();
}

/** Banda entre s.inf y s.sup (por ejemplo, percentiles 10-90), con velo del 18 %; y su mediana si trae s.y. */
export function banda(ctx, s, v, aY, tv) {
  const [i0, i1] = tramoVisible(s.x, v.desde, v.hasta);
  if (i1 < i0) return;
  const paso = Math.max(1, Math.floor((i1 - i0 + 1) / Math.max(1, v.area.w)));
  ctx.save();
  ctx.fillStyle = conAlfa(s.color, 0.18);
  let i = i0;
  while (i <= i1) {
    const ok = k => aY(tv(s.inf[k])) === aY(tv(s.inf[k])) && aY(tv(s.sup[k])) === aY(tv(s.sup[k]));
    while (i <= i1 && !ok(i)) i++;
    let j = i;
    while (j + 1 <= i1 && ok(j + 1)) j++;
    if (i <= i1) {
      ctx.beginPath();
      const idx = [];
      for (let k = i; k <= j; k += paso) idx.push(k);
      if (idx[idx.length - 1] !== j) idx.push(j);
      idx.forEach((k, n) => { const px = v.aX(s.x[k]), py = aY(tv(s.sup[k])); n ? ctx.lineTo(px, py) : ctx.moveTo(px, py); });
      for (let n = idx.length - 1; n >= 0; n--) ctx.lineTo(v.aX(s.x[idx[n]]), aY(tv(s.inf[idx[n]])));
      ctx.closePath();
      ctx.fill();
    }
    i = j + 1;
  }
  ctx.restore();
  if (s.y) linea(ctx, s, v, aY, tv);
}

/** Rectángulo con las esquinas del extremo de dato redondeadas (arriba si crece, abajo si decrece). */
function barra(ctx, x, y0, ancho, y1, radio) {
  const arriba = y1 < y0;
  const alto = Math.abs(y1 - y0);
  const r = Math.min(radio, ancho / 2, alto);
  const yt = Math.min(y0, y1);
  if (r < 1) { ctx.rect(x, yt, ancho, alto); return; }
  ctx.roundRect(x, yt, ancho, alto, arriba ? [r, r, 0, 0] : [0, 0, r, r]);
}

/** Barras desde 0 (o el borde inferior). s.signo: positivas en «sube» y negativas en «baja». */
export function barras(ctx, s, v, aY, tv, tema, baseY) {
  const [i0, i1] = tramoVisible(s.x, v.desde, v.hasta);
  if (i1 < i0) return;
  const sep = v.anchoPunto(s);
  ctx.save();
  const col = val => (s.signo ? (val >= 0 ? tema.sube : tema.baja) : s.color);
  if (sep < 3) {
    // Densas: una columna de 1 px por píxel con el valor de mayor magnitud.
    let colActual = NaN, mejor = 0;
    const pintar = () => {
      if (colActual !== colActual) return;
      const py = aY(tv(mejor));
      if (py === py) { ctx.fillStyle = col(mejor); ctx.fillRect(colActual, Math.min(py, baseY), 1, Math.abs(baseY - py) || 1); }
    };
    for (let i = i0; i <= i1; i++) {
      const y = s.y[i];
      if (!(y === y)) continue;
      const c = Math.floor(v.aX(s.x[i]));
      if (c !== colActual) { pintar(); colActual = c; mejor = y; } else if (Math.abs(y) > Math.abs(mejor)) mejor = y;
    }
    pintar();
  } else {
    const ancho = Math.min(24, Math.max(1, sep - Math.max(1, Math.min(2, sep * 0.2))));
    for (let i = i0; i <= i1; i++) {
      const y = s.y[i];
      const py = aY(tv(y));
      if (!(py === py)) continue;
      ctx.fillStyle = col(y);
      ctx.beginPath();
      barra(ctx, v.aX(s.x[i]) - ancho / 2, baseY, ancho, py, ancho >= 6 ? 4 : 0);
      ctx.fill();
    }
  }
  ctx.restore();
}

/**
 * Velas: s.a (apertura), s.max, s.min, s.c (cierre). Sube = hueca con borde «sube»; baja = rellena «baja»: se
 * distinguen sin color. Muy juntas, solo la mecha (máximo-mínimo) por columna.
 */
export function velas(ctx, s, v, aY, tv, tema) {
  const [i0, i1] = tramoVisible(s.x, v.desde, v.hasta);
  if (i1 < i0) return;
  const sep = v.anchoPunto(s);
  ctx.save();
  ctx.lineWidth = 1;
  if (sep < 4) {
    let col = NaN, lo = 0, hi = 0, sube = true;
    const pintar = () => {
      if (col !== col) return;
      ctx.strokeStyle = sube ? tema.sube : tema.baja;
      ctx.beginPath(); ctx.moveTo(col + 0.5, aY(tv(hi))); ctx.lineTo(col + 0.5, aY(tv(lo)) + 0.5); ctx.stroke();
    };
    for (let i = i0; i <= i1; i++) {
      if (!(s.c[i] === s.c[i])) continue;
      const c = Math.floor(v.aX(s.x[i]));
      if (c !== col) { pintar(); col = c; lo = s.min[i]; hi = s.max[i]; sube = s.c[i] >= s.a[i]; }
      else { lo = Math.min(lo, s.min[i]); hi = Math.max(hi, s.max[i]); sube = s.c[i] >= s.a[i]; }
    }
    pintar();
    ctx.restore();
    return;
  }
  const ancho = Math.min(24, Math.max(3, Math.floor(sep * 0.7)));
  for (let i = i0; i <= i1; i++) {
    const a = s.a[i], c = s.c[i];
    if (!(a === a && c === c)) continue;
    const px = Math.round(v.aX(s.x[i])) + 0.5;
    const ya = aY(tv(a)), yc = aY(tv(c)), yh = aY(tv(s.max[i])), yl = aY(tv(s.min[i]));
    const sube = c >= a;
    const color = sube ? tema.sube : tema.baja;
    const top = Math.min(ya, yc), bot = Math.max(ya, yc);
    ctx.strokeStyle = color;
    ctx.beginPath();
    ctx.moveTo(px, yh); ctx.lineTo(px, top);
    ctx.moveTo(px, bot); ctx.lineTo(px, yl);
    ctx.stroke();
    const x0 = Math.round(px - ancho / 2) + 0.5, h = Math.max(1, bot - top);
    if (sube) {
      ctx.fillStyle = tema.fondo;
      ctx.fillRect(x0, top, ancho - 1, h);
      ctx.strokeRect(x0, top, ancho - 1, h);
    } else {
      ctx.fillStyle = color;
      ctx.fillRect(x0 - 0.5, top, ancho, h);
    }
  }
  ctx.restore();
}

export const TRAZOS = { linea, area, apilada, banda, barras, velas };
