// Armazón de las gráficas que no son series temporales (dispersión, calor, mapa, histograma, árbol): figura con
// leyenda y botones, un lienzo, rótulo al pasar, PNG y tabla. Cada tipo aporta `dibujar(ctx, w, h, tema)`, que
// devuelve { leer(px, py) → { cab, filas } | null, pulsar?(px, py) → objeto | null }.
import {
  FUENTE, el, crearFigura, boton, pintarLeyenda, mostrarRotulo, construirTabla, componerPng, descargar,
  nombreFichero, prepararLienzo, leerTema, programarDibujo,
} from './lienzo.js';
import { proyeccionY, formatear } from './escalas.js';

export function crearSimple(contenedor, op) {
  const fig = crearFigura(contenedor, { titulo: op.titulo, descripcion: op.descripcion, alto: op.alto, clase: op.clase });
  const lienzo = el('canvas', 'gr-base');
  fig.zona.prepend(lienzo);
  let hecho = null, tablaVisible = false, bTabla = null, leyenda = [];

  const yo = programarDibujo(fig.zona, () => {
    const w = fig.zona.clientWidth, h = fig.zona.clientHeight;
    if (w < 40 || h < 40) return;
    const tema = leerTema(fig.zona);
    const { ctx } = prepararLienzo(lienzo, w, h);
    ctx.fillStyle = tema.fondo; ctx.fillRect(0, 0, w, h);
    hecho = op.dibujar(ctx, w, h, tema) ?? null;
    if (tablaVisible) mostrarTabla(true);
  });

  const leer = e => {
    const r = fig.zona.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top;
    const l = hecho?.leer?.(px, py);
    if (!l) { fig.rotulo.hidden = true; return null; }
    mostrarRotulo(fig.rotulo, fig.zona, px, py, l.cab, l.filas ?? []);
    return { px, py };
  };
  fig.zona.addEventListener('pointermove', leer);
  fig.zona.addEventListener('pointerleave', () => { fig.rotulo.hidden = true; });
  fig.zona.addEventListener('pointerup', e => {
    const p = leer(e);
    if (p && op.alPulsar) { const o = hecho?.pulsar?.(p.px, p.py); if (o) op.alPulsar(o); }
  });

  function mostrarTabla(si = !tablaVisible) {
    tablaVisible = si;
    fig.tablaCaja.hidden = !si;
    if (si) { const t = op.tabla?.() ?? { cabeceras: [], filas: [] }; fig.tablaCaja.replaceChildren(construirTabla(op.titulo ?? 'Datos', t.cabeceras, t.filas)); }
    else fig.tablaCaja.replaceChildren();
    bTabla?.setAttribute('aria-pressed', String(si));
  }

  const api = {
    raiz: fig.raiz,
    zona: fig.zona,
    pedirDibujo: () => yo.pedirDibujo(),
    leyenda(items, alCambiar) { leyenda = items; pintarLeyenda(fig.leyenda, items, alCambiar); },
    png: () => componerPng(op.titulo, [lienzo], leyenda),
    async descargarPng(nombre) { descargar(await api.png(), nombre ?? nombreFichero(op.titulo)); },
    mostrarTabla,
    tabla: () => { const t = op.tabla?.() ?? { cabeceras: [], filas: [] }; return construirTabla(op.titulo ?? 'Datos', t.cabeceras, t.filas); },
    destruir() { yo.destruir(); fig.raiz.remove(); },
  };
  if (op.botones !== false) {
    boton(fig.botones, 'PNG', 'Descargar la gráfica como imagen', () => api.descargarPng());
    bTabla = boton(fig.botones, 'Tabla', 'Ver los datos como tabla', () => mostrarTabla());
    bTabla.setAttribute('aria-pressed', 'false');
  }
  return api;
}

/**
 * Ejes cartesianos con rejilla tenue, etiquetas y nombres. escX/escY: de escalaLineal o escalaLog.
 * Devuelve { aX, aY } (valor → píxel).
 */
export function dibujarEjes(ctx, tema, area, escX, escY, { formatoX = 'numero', formatoY = 'numero', nombreX, nombreY } = {}) {
  const px = proyeccionY(escX, 0, area.w);   // mismo cálculo; se invierte para el eje horizontal
  const aX = v => area.x + area.w - (px.aPx(v) - 0);
  const aY = proyeccionY(escY, area.y, area.h).aPx;
  ctx.lineWidth = 1;
  ctx.font = `11px ${FUENTE}`;
  ctx.fillStyle = tema.apagada;
  ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
  for (const m of escY.marcas) {
    const y = Math.round(aY(m)) + 0.5;
    ctx.strokeStyle = m === 0 ? tema.eje : tema.rejilla;
    ctx.beginPath(); ctx.moveTo(area.x, y); ctx.lineTo(area.x + area.w, y); ctx.stroke();
    ctx.fillText(formatear(m, formatoY, escY.paso), area.x - 6, y);
  }
  ctx.textAlign = 'center'; ctx.textBaseline = 'top';
  let fin = -Infinity;
  for (const m of escX.marcas) {
    const x = Math.round(aX(m)) + 0.5;
    ctx.strokeStyle = m === 0 ? tema.eje : tema.rejilla;
    ctx.beginPath(); ctx.moveTo(x, area.y); ctx.lineTo(x, area.y + area.h); ctx.stroke();
    const t = formatear(m, formatoX, escX.paso), w = ctx.measureText(t).width;
    const xt = Math.max(w / 2 + 2, Math.min(ctx.canvas.clientWidth - w / 2 - 2, x));
    if (xt - w / 2 > fin + 6) { ctx.fillText(t, xt, area.y + area.h + 6); fin = xt + w / 2; }
  }
  ctx.strokeStyle = tema.eje;
  ctx.beginPath(); ctx.moveTo(area.x, area.y + area.h + 0.5); ctx.lineTo(area.x + area.w, area.y + area.h + 0.5); ctx.stroke();
  ctx.fillStyle = tema.tinta2;
  if (nombreX) { ctx.textBaseline = 'bottom'; ctx.fillText(nombreX, area.x + area.w / 2, area.y + area.h + 38); }
  if (nombreY) {
    ctx.save(); ctx.translate(12, area.y + area.h / 2); ctx.rotate(-Math.PI / 2);
    ctx.textBaseline = 'middle'; ctx.fillText(nombreY, 0, 0); ctx.restore();
  }
  return { aX, aY };
}

/** Ancho que ocupan las etiquetas de un eje Y. */
export function anchoEtiquetas(ctx, esc, formato) {
  ctx.font = `11px ${FUENTE}`;
  return Math.max(0, ...esc.marcas.map(m => ctx.measureText(formatear(m, formato, esc.paso)).width));
}
