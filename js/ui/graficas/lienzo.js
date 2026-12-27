// Lo común a todas las gráficas: lienzo nítido (devicePixelRatio), tema leído de las variables CSS, dibujo solo en
// requestAnimationFrame y solo si está a la vista, rótulo flotante, PNG y tabla. Nada de esto se ejecuta al importar.

export const FUENTE = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

const vivas = new Set();          // todas las gráficas montadas, para redibujarlas si cambia el tema
let vigilandoTema = false;

function vigilarTema() {
  if (vigilandoTema || typeof window === 'undefined') return;
  vigilandoTema = true;
  const todas = () => { for (const g of vivas) g.pedirDibujo(); };
  window.matchMedia?.('(prefers-color-scheme: dark)').addEventListener?.('change', todas);
  new MutationObserver(todas).observe(document.documentElement, { attributes: true, attributeFilter: ['data-tema', 'class'] });
}

/** Redibuja todas las gráficas (por ejemplo, tras cambiar el tema a mano). */
export function redibujarTodas() { for (const g of vivas) g.pedirDibujo(); }

// ------------------------------------------------------------------ colores y tema

let ctxColor = null;
const cacheRgb = new Map();

/** Cualquier color CSS → [r, g, b]. */
export function rgb(color) {
  let c = cacheRgb.get(color);
  if (c) return c;
  ctxColor ??= document.createElement('canvas').getContext('2d');
  ctxColor.fillStyle = '#000';
  ctxColor.fillStyle = color;
  const v = ctxColor.fillStyle;
  c = v[0] === '#' ? [1, 3, 5].map(i => parseInt(v.slice(i, i + 2), 16)) : v.match(/[\d.]+/g).slice(0, 3).map(Number);
  if (cacheRgb.size > 500) cacheRgb.clear();
  cacheRgb.set(color, c);
  return c;
}

/** El color con opacidad `a`: «rgba(…)». */
export function conAlfa(color, a) {
  const [r, g, b] = rgb(color);
  return `rgba(${r},${g},${b},${a})`;
}

/** Mezcla de dos colores: f = 0 → a; f = 1 → b. */
export function mezclar(a, b, f) {
  const ca = rgb(a), cb = rgb(b);
  return `rgb(${ca.map((v, i) => Math.round(v + (cb[i] - v) * f)).join(',')})`;
}

/** Tinta legible encima de un relleno: blanco o casi negro según la luminancia. */
export function tintaSobre(color) {
  const [r, g, b] = rgb(color).map(v => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.32 ? '#0b0b0b' : '#ffffff';
}

/** Lee el tema (variables `--gr-*` y familias) del elemento. */
export function leerTema(el) {
  const cs = getComputedStyle(el);
  const v = (n, r) => cs.getPropertyValue(n).trim() || r;
  const t = {
    fondo: v('--gr-fondo', '#fcfcfb'), tinta: v('--tinta', '#0b0b0b'), tinta2: v('--tinta-2', '#52514e'),
    apagada: v('--tinta-apagada', '#898781'), rejilla: v('--gr-rejilla', '#e1e0d9'), eje: v('--gr-eje', '#c3c2b7'),
    sube: v('--sube', '#0d8f7a'), baja: v('--baja', '#e5484d'), neutro: v('--gr-neutro', '#f0efec'),
    frio: v('--gr-frio', '#2a78d6'), calido: v('--gr-calido', '#e34948'), cursor: v('--gr-cursor', '#52514e'),
    franja: {
      crash: v('--franja-crash', 'rgba(227,73,72,.12)'), burbuja: v('--franja-burbuja', 'rgba(237,161,0,.14)'),
      recesion: v('--franja-recesion', 'rgba(137,135,129,.14)'), otra: v('--franja-otra', 'rgba(42,120,214,.10)'),
    },
    serie: [],
  };
  for (let i = 1; i <= 8; i++) t.serie.push(v(`--serie-${i}`, '#2a78d6'));
  t.resolver = c => {
    if (!c) return t.serie[0];
    if (c.startsWith('--')) return v(c, t.serie[0]);
    const m = /^var\((--[\w-]+)\)$/.exec(c);
    return m ? v(m[1], t.serie[0]) : c;
  };
  return t;
}

// ------------------------------------------------------------------ lienzo

/** Ajusta el búfer del canvas a su tamaño CSS × DPR; deja el contexto en píxeles CSS. Devuelve { ctx, w, h, dpr }. */
export function prepararLienzo(canvas, w = canvas.clientWidth, h = canvas.clientHeight) {
  const dpr = window.devicePixelRatio || 1;
  const pw = Math.max(1, Math.round(w * dpr)), ph = Math.max(1, Math.round(h * dpr));
  if (canvas.width !== pw) canvas.width = pw;
  if (canvas.height !== ph) canvas.height = ph;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  return { ctx, w, h, dpr };
}

/** Elemento con clase y atributos. */
export function el(tag, clase, attrs = {}) {
  const e = document.createElement(tag);
  if (clase) e.className = clase;
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'texto') e.textContent = typeof v === 'string' ? v.replace(/(\d) (?=[%€])/g, '$1\u00a0') : v;
    else if (v !== undefined && v !== null && v !== false) e.setAttribute(k, v === true ? '' : v);
  }
  return e;
}

/**
 * Esqueleto común: figura con cabecera (título, leyenda, botones), zona del lienzo y tabla oculta.
 * Devuelve { raiz, cabeza, leyenda, botones, zona, tablaCaja, rotulo, vivo }.
 */
export function crearFigura(contenedor, { titulo, descripcion, alto, clase = '' } = {}) {
  const raiz = el('figure', `gr ${clase}`.trim(), { 'aria-label': titulo || 'Gráfica' });
  const cabeza = el('div', 'gr-cabeza');
  if (titulo) cabeza.append(el('div', 'gr-titulo', { texto: titulo }));
  const leyenda = el('ul', 'gr-leyenda', { 'aria-label': 'Leyenda' });
  const botones = el('div', 'gr-botones');
  cabeza.append(leyenda, botones);
  const zona = el('div', 'gr-zona', { tabindex: 0, role: 'img', 'aria-label': (titulo || 'Gráfica') +
    (descripcion ? '. ' + descripcion : '') + '. Flechas para recorrer; «Tabla» para ver los datos.' });
  if (alto) zona.style.height = typeof alto === 'number' ? alto + 'px' : alto;
  const rotulo = el('div', 'gr-rotulo', { role: 'presentation' });
  rotulo.hidden = true;
  const vivo = el('div', 'gr-vivo', { 'aria-live': 'polite' });
  zona.append(rotulo);
  const tablaCaja = el('div', 'gr-tabla');
  tablaCaja.hidden = true;
  raiz.append(cabeza, zona, vivo, tablaCaja);
  if (descripcion) raiz.append(el('figcaption', 'gr-pie', { texto: descripcion }));
  contenedor.append(raiz);
  return { raiz, cabeza, leyenda, botones, zona, tablaCaja, rotulo, vivo };
}

/** Botón pequeño de la cabecera. */
export function boton(caja, texto, titulo, accion) {
  const b = el('button', 'gr-boton', { type: 'button', title: titulo, texto });
  b.addEventListener('click', accion);
  caja.append(b);
  return b;
}

/** Pinta la leyenda: [{ id, nombre, color, forma: 'linea'|'cuadro'|'punto', oculta }]. alCambiar(id) la hace pulsable. */
export function pintarLeyenda(ul, items, alCambiar) {
  ul.replaceChildren();
  ul.hidden = items.length < 2;
  for (const it of items) {
    const li = el('li', 'gr-ley');
    const muestra = el('span', `gr-muestra gr-muestra-${it.forma || 'linea'}`, { 'aria-hidden': 'true' });
    muestra.style.setProperty('--c', it.color);
    const nombre = el('span', '', { texto: it.nombre });
    if (alCambiar) {
      const b = el('button', 'gr-ley-boton', { type: 'button', 'aria-pressed': String(!it.oculta),
        title: it.oculta ? 'Mostrar' : 'Ocultar' });
      b.append(muestra, nombre);
      b.addEventListener('click', () => alCambiar(it.id));
      li.append(b);
    } else li.append(muestra, nombre);
    if (it.oculta) li.classList.add('gr-ley-oculta');
    ul.append(li);
  }
}

/** Muestra el rótulo flotante con HTML seguro: filas [{ color?, nombre, valor }] y una cabecera. */
export function mostrarRotulo(rotulo, zona, px, py, cabecera, filas) {
  rotulo.replaceChildren();
  if (cabecera) rotulo.append(el('div', 'gr-rot-cab', { texto: cabecera }));
  for (const f of filas) {
    const fila = el('div', 'gr-rot-fila');
    if (f.color) { const m = el('span', 'gr-muestra gr-muestra-punto', { 'aria-hidden': 'true' }); m.style.setProperty('--c', f.color); fila.append(m); }
    fila.append(el('span', 'gr-rot-nombre', { texto: f.nombre }), el('span', 'gr-rot-valor', { texto: f.valor ?? '' }));
    rotulo.append(fila);
  }
  rotulo.hidden = false;
  const W = zona.clientWidth, H = zona.clientHeight, w = rotulo.offsetWidth, h = rotulo.offsetHeight;
  let x = px + 14, y = py + 14;
  if (x + w > W - 2) x = px - w - 14;
  if (x < 2) x = Math.max(2, Math.min(W - w - 2, px - w / 2));
  if (y + h > H - 2) y = Math.max(2, py - h - 14);
  rotulo.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
}

/**
 * Tabla accesible: cabeceras y filas de textos. Si hay más de `max` filas, se toma una de cada k y se dice.
 */
export function construirTabla(titulo, cabeceras, filas, max = 1000) {
  const tabla = el('table', 'gr-tabla-t');
  let paso = 1;
  if (filas.length > max) paso = Math.ceil(filas.length / max);
  tabla.append(el('caption', '', { texto: titulo + (paso > 1 ? ` (una fila de cada ${paso})` : '') }));
  const thead = el('thead'), tr = el('tr');
  for (const c of cabeceras) tr.append(el('th', '', { scope: 'col', texto: c }));
  thead.append(tr);
  const tbody = el('tbody');
  for (let i = 0; i < filas.length; i += paso) {
    const f = el('tr');
    filas[i].forEach((c, j) => f.append(el(j === 0 ? 'th' : 'td', '', j === 0 ? { scope: 'row', texto: c } : { texto: c })));
    tbody.append(f);
  }
  tabla.append(thead, tbody);
  return tabla;
}

/**
 * Compone un PNG con fondo, título y el contenido de los lienzos dados (apilados en la misma posición).
 * Devuelve una promesa con el Blob.
 */
export function componerPng(titulo, lienzos, leyenda = []) {
  const base = lienzos[0];
  const tema = leerTema(base);
  const dpr = base.width / Math.max(1, base.clientWidth);
  const w = base.clientWidth, cab = titulo ? 30 + (leyenda.length > 1 ? 20 : 0) : 0, h = base.clientHeight + cab;
  const c = document.createElement('canvas');
  c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
  const ctx = c.getContext('2d');
  ctx.scale(dpr, dpr);
  ctx.fillStyle = tema.fondo; ctx.fillRect(0, 0, w, h);
  if (titulo) {
    ctx.fillStyle = tema.tinta; ctx.font = `600 14px ${FUENTE}`; ctx.textBaseline = 'top';
    ctx.fillText(titulo, 12, 10);
    if (leyenda.length > 1) {
      ctx.font = `12px ${FUENTE}`;
      let x = 12;
      for (const it of leyenda) {
        ctx.fillStyle = it.color; ctx.fillRect(x, 34, 12, 8);
        ctx.fillStyle = tema.tinta2; ctx.fillText(it.nombre, x + 16, 31);
        x += 30 + ctx.measureText(it.nombre).width;
      }
    }
  }
  for (const l of lienzos) ctx.drawImage(l, 0, cab, w, base.clientHeight);
  return new Promise(res => c.toBlob(res, 'image/png'));
}

/** Descarga un Blob con un nombre. */
export function descargar(blob, nombre) {
  const a = el('a', '', { href: URL.createObjectURL(blob), download: nombre });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

/** Nombre de fichero a partir de un título. */
export function nombreFichero(titulo, ext = 'png') {
  const base = (titulo || 'grafica').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
  return `${base || 'grafica'}.${ext}`;
}

/**
 * Motor de dibujo de una gráfica: observa tamaño y visibilidad, y llama a `dibujar()` en el siguiente fotograma
 * solo si está a la vista. Devuelve { pedirDibujo, destruir }.
 */
export function programarDibujo(zona, dibujar) {
  let pendiente = false, visible = true, raf = 0;
  const yo = {
    pedirDibujo() {
      pendiente = true;
      if (visible && !raf) raf = requestAnimationFrame(() => { raf = 0; if (pendiente && visible) { pendiente = false; dibujar(); } });
    },
    destruir() { ro.disconnect(); io.disconnect(); cancelAnimationFrame(raf); vivas.delete(yo); },
  };
  const ro = new ResizeObserver(() => yo.pedirDibujo());
  ro.observe(zona);
  const io = new IntersectionObserver(es => {
    visible = es[es.length - 1].isIntersecting;
    if (visible && pendiente) yo.pedirDibujo();
  });
  io.observe(zona);
  vivas.add(yo);
  vigilarTema();
  return yo;
}
